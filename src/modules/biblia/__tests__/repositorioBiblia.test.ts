// El texto bíblico es el primer contenido del proyecto que **no** pasa por el
// motor de sincronización ni por el cifrado. Estas pruebas fijan esa
// diferencia y la forma de las consultas.
import type { ClienteRest } from '@shared/services/supabase/rest';

import { vieneDeFuera } from '../models/biblia';
import { crearRepositorioBiblia } from '../repositories/repositorioBiblia';
import { listarTraducciones } from '../use-cases/lecturaBiblia';

function crearRest(respuestas: { estado: number; filas: unknown[] }[]) {
  const rutas: string[] = [];
  const rest = {
    peticion: jest.fn(async (parametros: Record<string, unknown>) => {
      rutas.push(parametros.ruta as string);
      return { ...(respuestas.shift() ?? { estado: 200, filas: [] }), codigo: null };
    }),
    comoError: jest.fn(() => new Error('fallo del servidor')),
  } as unknown as ClienteRest;
  return { rest, rutas };
}

describe('traducciones', () => {
  it('solo pide las activas', async () => {
    // Una traducción sin licencia válida se desactiva; no debe aparecer.
    const { rest, rutas } = crearRest([{ estado: 200, filas: [] }]);

    await crearRepositorioBiblia({ rest }).traducciones();

    expect(rutas[0]).toContain('is_active=eq.true');
    expect(rutas[0]).toContain('updated_at');
    expect(rutas[0]).toContain('publisher');
  });

  it('traduce las filas al modelo del módulo', async () => {
    const { rest } = crearRest([
      {
        estado: 200,
        filas: [
          {
            id: 't1',
            code: 'rv1909',
            name: 'Reina-Valera 1909',
            language_code: 'es',
            publisher: 'Quien la publica',
            offline_available: true,
            updated_at: '2026-07-01T10:00:00+00:00',
          },
        ],
      },
    ]);

    const traducciones = await crearRepositorioBiblia({ rest }).traducciones();

    expect(traducciones).toEqual([
      {
        id: 't1',
        codigo: 'rv1909',
        nombre: 'Reina-Valera 1909',
        idioma: 'es',
        editor: 'Quien la publica',
        informacion: null,
        disponibleSinConexion: true,
        revision: '2026-07-01T10:00:00+00:00',
      },
    ]);
  });

  it('propaga el fallo del servidor', async () => {
    const { rest } = crearRest([{ estado: 500, filas: [] }]);

    await expect(crearRepositorioBiblia({ rest }).traducciones()).rejects.toThrow();
  });
});

describe('libros', () => {
  it('los pide en el orden canónico, no alfabético', async () => {
    const { rest, rutas } = crearRest([{ estado: 200, filas: [] }]);

    await crearRepositorioBiblia({ rest }).libros('t1');

    expect(rutas[0]).toContain('order=book_order.asc');
  });

  it('un testamento desconocido no rompe la lectura', async () => {
    const { rest } = crearRest([
      {
        estado: 200,
        filas: [
          {
            book_code: 'JHN',
            book_name: 'Juan',
            testament: 'lo-que-sea',
            book_order: 43,
            chapter_count: 21,
          },
        ],
      },
    ]);

    const libros = await crearRepositorioBiblia({ rest }).libros('t1');

    expect(libros[0]?.testamento).toBe('antiguo');
  });
});

describe('capítulo', () => {
  it('pide los versículos del capítulo, en orden', async () => {
    const { rest, rutas } = crearRest([{ estado: 200, filas: [] }]);

    await crearRepositorioBiblia({ rest }).capitulo({
      traduccionId: 't1',
      libro: 'JHN',
      capitulo: 3,
    });

    expect(rutas[0]).toContain('book_code=eq.JHN');
    expect(rutas[0]).toContain('chapter_number=eq.3');
    expect(rutas[0]).toContain('order=verse_number.asc');
  });

  it('devuelve el texto tal cual: es público y no se descifra', async () => {
    const { rest } = crearRest([
      {
        estado: 200,
        filas: [
          { book_code: 'JHN', chapter_number: 3, verse_number: 16, verse_text: 'Texto de prueba.' },
        ],
      },
    ]);

    const versiculos = await crearRepositorioBiblia({ rest }).capitulo({
      traduccionId: 't1',
      libro: 'JHN',
      capitulo: 3,
    });

    expect(versiculos).toEqual([
      { libro: 'JHN', capitulo: 3, numero: 16, texto: 'Texto de prueba.' },
    ]);
  });

  it('escapa el código del libro en la consulta', async () => {
    const { rest, rutas } = crearRest([{ estado: 200, filas: [] }]);

    await crearRepositorioBiblia({ rest }).capitulo({
      traduccionId: 't1',
      libro: '1 SAM',
      capitulo: 1,
    });

    expect(rutas[0]).toContain('book_code=eq.1%20SAM');
  });
});

describe('un libro entero', () => {
  const fila = (capitulo: number, versiculo: number) => ({
    book_code: 'PSA',
    chapter_number: capitulo,
    verse_number: versiculo,
    verse_text: `${capitulo}:${versiculo}`,
  });
  /** `cuantos` versículos, a cien por capítulo. */
  const filas = (cuantos: number) =>
    Array.from({ length: cuantos }, (_, i) => fila(Math.floor(i / 100) + 1, (i % 100) + 1));
  /** Un servidor que da como mucho `tope` de una vez, diga lo que diga quien pide. */
  function servir(todas: readonly unknown[], tope: number) {
    const { rest, rutas } = crearRest([]);
    jest.mocked(rest.peticion).mockImplementation(async ({ ruta }) => {
      rutas.push(ruta);
      const desde = Number(/offset=(\d+)/.exec(ruta)?.[1]);
      const pedidas = Number(/limit=(\d+)/.exec(ruta)?.[1]);
      const trozo = todas.slice(desde, desde + Math.min(pedidas, tope));
      return { estado: 200, codigo: null, filas: trozo as never[] };
    });
    return { rest, rutas };
  }
  const pedir = (rest: ClienteRest, capitulos: number) =>
    crearRepositorioBiblia({ rest }).libro({ traduccionId: 't1', libro: 'PSA', capitulos });

  it('si cabe en una página, se pide una vez', async () => {
    const { rest, rutas } = servir(filas(250), 1000);

    expect(await pedir(rest, 3)).toHaveLength(250);
    expect(rutas).toHaveLength(1);
    expect(rutas[0]).toContain('book_code=eq.PSA');
    // Sin un orden fijo, dos páginas podrían repetir unos y saltarse otros.
    expect(rutas[0]).toContain('order=chapter_number.asc,verse_number.asc');
  });

  it('si no, página a página, sin repetir ni saltarse ninguno', async () => {
    const { rest, rutas } = servir(filas(2461), 1000);

    const versiculos = await pedir(rest, 25);

    expect(versiculos.map(({ texto }) => texto)).toEqual(
      filas(2461).map(({ verse_text: texto }) => texto),
    );
    expect(rutas).toHaveLength(3);
  });

  it('una última página justa no lo deja a medias', async () => {
    const { rest } = servir(filas(2000), 1000);

    expect(await pedir(rest, 20)).toHaveLength(2000);
  });

  it('una página que se llena a mitad del último capítulo no es la última', async () => {
    const unSoloCapitulo = Array.from({ length: 1050 }, (_, i) => fila(1, i + 1));
    const { rest } = servir(unSoloCapitulo, 1000);

    expect(await pedir(rest, 1)).toHaveLength(1050);
  });

  it('si el servidor da menos de lo pedido, se sigue hasta el último capítulo', async () => {
    const { rest } = servir(filas(1250), 500);

    expect(await pedir(rest, 13)).toHaveLength(1250);
  });

  it('si le falta un capítulo al final, no se queda pidiendo para siempre', async () => {
    const { rest, rutas } = servir(filas(250), 1000);

    expect(await pedir(rest, 9)).toHaveLength(250);
    expect(rutas).toHaveLength(2);
  });

  it('si siempre llega lo mismo, se para', async () => {
    const { rest } = crearRest([]);
    const peticion = jest
      .mocked(rest.peticion)
      .mockResolvedValue({ estado: 200, codigo: null, filas: [fila(1, 1)] as never[] });

    await expect(pedir(rest, 3)).rejects.toMatchObject({ claveMensaje: 'errores.servidor' });
    expect(peticion.mock.calls.length).toBeLessThan(6);
  });

  it('propaga el fallo del servidor', async () => {
    const { rest } = crearRest([{ estado: 500, filas: [] }]);

    await expect(pedir(rest, 1)).rejects.toThrow();
  });
});

describe('una traducción', () => {
  it('se pregunta por ella sola, y solo si sigue publicada', async () => {
    const { rest, rutas } = crearRest([{ estado: 200, filas: [] }]);

    expect(await crearRepositorioBiblia({ rest }).traduccion('t1')).toBeNull();
    expect(rutas[0]).toContain('id=eq.t1');
    expect(rutas[0]).toContain('is_active=eq.true');
  });
});

describe('buscar palabras', () => {
  it('van en el cuerpo y nunca en la dirección, que se queda en los registros', async () => {
    const { rest, rutas } = crearRest([
      {
        estado: 200,
        filas: [
          { book_code: 'LBR', chapter_number: 2, verse_number: 3, verse_text: 'Texto de prueba.' },
        ],
      },
    ]);

    const hallados = await crearRepositorioBiblia({ rest }).buscar({
      traduccionId: 't1',
      palabras: ['texto', 'prueba'],
      limite: 100,
    });

    expect(hallados).toEqual([{ libro: 'LBR', capitulo: 2, numero: 3, texto: 'Texto de prueba.' }]);
    expect(rutas).toEqual(['/rpc/buscar_versiculos']);
    expect(jest.mocked(rest.peticion).mock.calls[0]?.[0]).toMatchObject({
      metodo: 'POST',
      cuerpo: { p_traduccion: 't1', p_palabras: ['texto', 'prueba'], p_limite: 100 },
    });
  });

  it('propaga el fallo del servidor', async () => {
    const { rest } = crearRest([{ estado: 500, filas: [] }]);
    await expect(
      crearRepositorioBiblia({ rest }).buscar({ traduccionId: 't1', palabras: ['a'], limite: 1 }),
    ).rejects.toThrow('fallo del servidor');
  });
});

describe('las que sirve API.Bible', () => {
  const FUERA = '1111111111111111-01';
  const fila = (id: string, code: string) => ({
    id,
    code,
    name: id,
    language_code: 'es',
    publisher: '© Editorial',
    license_reference: 'Con permiso.',
    offline_available: false,
    updated_at: '2026-01-01T00:00:00Z',
  });
  const con = (contesta: { estado: number; datos: unknown }, filas: unknown[]) => {
    const { rest, rutas } = crearRest([{ estado: 200, filas }]);
    const funcion = jest.fn(async () => contesta);
    Object.assign(rest, { funcion });
    return { repositorio: crearRepositorioBiblia({ rest }), funcion, rutas };
  };
  const RUT_2 = { libro: 'RUT', capitulo: 2 };

  it.each([
    [FUERA, true],
    ['rv1909', false],
    ['1111111111111111', false],
    [`x${FUERA}`, false],
  ])('se conocen por su código: %s', (codigo, esperado) => {
    expect(vieneDeFuera({ codigo })).toBe(esperado);
  });

  it('traen con ellas de quién son y con qué permiso', async () => {
    const { repositorio } = con({ estado: 200, datos: {} }, [fila('a1', FUERA)]);
    expect(await repositorio.traducciones()).toEqual([
      expect.objectContaining({ editor: '© Editorial', informacion: 'Con permiso.' }),
    ]);
  });

  it('su texto se pide a la función, y no a la base de datos', async () => {
    const { repositorio, funcion, rutas } = con(
      { estado: 200, datos: { versiculos: [{ numero: 1, texto: 'Uno.' }] } },
      [fila('a2', FUERA)],
    );
    await repositorio.traducciones();
    expect(await repositorio.capitulo({ traduccionId: 'a2', ...RUT_2 })).toEqual([
      { ...RUT_2, numero: 1, texto: 'Uno.' },
    ]);
    expect(funcion).toHaveBeenCalledWith('biblia', {
      pide: 'capitulo',
      traduccion: 'a2',
      ...RUT_2,
    });
    expect(rutas).toHaveLength(1);
  });

  it('sin haber visto la lista, lo mira antes', async () => {
    // Al abrir un versículo guardado se va derecho a su capítulo.
    const { repositorio, funcion } = con({ estado: 200, datos: { versiculos: [] } }, [
      fila('a3', FUERA),
    ]);
    await repositorio.capitulo({ traduccionId: 'a3', ...RUT_2 });
    await repositorio.capitulo({ traduccionId: 'a3', ...RUT_2 });
    expect(funcion).toHaveBeenCalledTimes(2);

    const nuestra = con({ estado: 200, datos: {} }, [fila('a4', 'rv1909')]);
    await nuestra.repositorio.capitulo({ traduccionId: 'a4', ...RUT_2 });
    expect(nuestra.funcion).not.toHaveBeenCalled();
    expect(nuestra.rutas[1]).toContain('/bible_verses');
  });

  it('las palabras que se buscan van a la función, y vuelve de dónde es cada versículo', async () => {
    const { repositorio, funcion } = con(
      { estado: 200, datos: { versiculos: [{ ...RUT_2, numero: 3, texto: 'Tres.' }] } },
      [fila('a5', FUERA)],
    );
    expect(
      await repositorio.buscar({ traduccionId: 'a5', palabras: ['tres'], limite: 100 }),
    ).toEqual([{ ...RUT_2, numero: 3, texto: 'Tres.' }]);
    expect(funcion).toHaveBeenCalledWith('biblia', {
      pide: 'buscar',
      traduccion: 'a5',
      palabras: ['tres'],
    });
  });

  it.each([
    // Volver a pedirlo gastaría otra consulta para nada.
    [429, 'sin_cupo', 'biblia.noContesta', false],
    [404, 'sin_licencia', 'biblia.noContesta', false],
    [404, undefined, 'biblia.noContesta', false],
    [401, 'sin_sesion', 'errores.autenticacion', false],
    [502, 'api_bible_no_contesta', 'biblia.noContesta', true],
  ])('si contesta %d (%s)', async (estado, error, claveMensaje, puedeReintentarse) => {
    const { repositorio } = con({ estado, datos: { error } }, [fila('a6', FUERA)]);
    await expect(repositorio.capitulo({ traduccionId: 'a6', ...RUT_2 })).rejects.toMatchObject({
      claveMensaje,
      puedeReintentarse,
    });
  });

  it('un capítulo que esa traducción no trae está vacío, y no es un fallo', async () => {
    const { repositorio } = con({ estado: 404, datos: { error: 'no_esta' } }, [fila('a7', FUERA)]);
    expect(await repositorio.capitulo({ traduccionId: 'a7', ...RUT_2 })).toEqual([]);
  });

  describe('al listar', () => {
    const lista = (hay: number[], ponerAlDia: () => Promise<boolean>) => {
      const quedan = [...hay];
      return {
        traducciones: jest.fn(async () =>
          Array.from({ length: quedan.shift() ?? 0 }, () => ({}) as never),
        ),
        ponerAlDia: jest.fn(ponerAlDia),
      };
    };

    it('con alguna, no se espera por nadie', async () => {
      const repositorio = lista([1], async () => true);
      expect(await listarTraducciones(repositorio)).toHaveLength(1);
      expect(repositorio.ponerAlDia).not.toHaveBeenCalled();
    });

    it('sin ninguna, se traen las de fuera', async () => {
      expect(await listarTraducciones(lista([0, 2], async () => true))).toHaveLength(2);
    });

    it('sin ninguna y sin nadie que las sirva, no hay ninguna, y no es un fallo', async () => {
      const rota = lista([0, 2], () => Promise.reject(new Error('no está puesta')));
      expect(await listarTraducciones(rota)).toEqual([]);
    });
  });
});

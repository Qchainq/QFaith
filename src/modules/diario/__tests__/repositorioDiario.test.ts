// El repositorio es la frontera entre el texto que ve la persona y el sobre
// que es lo único que sale del dispositivo. Se prueba con el núcleo
// criptográfico y el motor de verdad: un doble aquí no demostraría nada,
// porque lo que importa es justo que el cifrado ocurra.
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import type { AlmacenLocal } from '@shared/database/tipos';
import {
  crearClaveContenido,
  derivarClaves,
  generarClaveMaestra,
} from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido } from '@shared/services/crypto/tipos';
import { crearMotorSincronizacion } from '@shared/services/sync/motorSincronizacion';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';

import { TAMANO_PAGINA } from '@shared/database/paginacion';

import { esquemaContenidoPrivado, type EntradaEnLista } from '../models/entradaDiario';
import { crearRepositorioDiario, TIPO_ENTIDAD } from '../repositories/repositorioDiario';

const USUARIO = 'usuario-1';

function montar(clavePropia?: ClaveContenido) {
  const almacen: AlmacenLocal = crearAlmacenEnMemoria();
  const servidor = crearServidorEnMemoria();
  const motor = crearMotorSincronizacion({
    almacen,
    remoto: servidor,
    usuarioId: USUARIO,
    dispositivoId: 'dispositivo-1',
  });

  const claveMaestra = generarClaveMaestra();
  const derivadas = derivarClaves(claveMaestra);
  const clave = clavePropia ?? crearClaveContenido('diario');

  const repositorio = crearRepositorioDiario({
    motor,
    almacen,
    usuarioId: USUARIO,
    claveDiario: () => clave,
    claveHash: () => derivadas.claveHash,
  });

  return { repositorio, almacen, motor, servidor, clave };
}

const tituloDe = (entrada: EntradaEnLista): string | undefined =>
  entrada.cerrada === true ? undefined : entrada.titulo;

const BORRADOR = {
  titulo: 'Gratitud de hoy',
  cuerpo: 'Agradezco la paciencia de mi familia.',
  // Etiquetas deliberadamente distintas de cualquier metadato en claro: el
  // tipo `gratitude` contiene «gratitud» y una aserción de subcadena sobre
  // ella pasaría o fallaría por casualidad.
  etiquetas: ['agradecimiento-hondo', 'mi-familia'],
  tipo: 'gratitude' as const,
  fecha: '2026-08-02',
};

describe('guardar', () => {
  it('devuelve la entrada legible y la deja en local', async () => {
    const { repositorio, almacen } = montar();

    const guardada = await repositorio.guardar(BORRADOR);

    expect(guardada.titulo).toBe(BORRADOR.titulo);
    expect(guardada.etiquetas).toEqual(['agradecimiento-hondo', 'mi-familia']);
    expect(await almacen.obtener(TIPO_ENTIDAD, guardada.id)).not.toBeNull();
  });

  it('el texto no aparece en ninguna parte del registro guardado', async () => {
    const { repositorio, almacen } = montar();

    const guardada = await repositorio.guardar(BORRADOR);
    const registro = await almacen.obtener(TIPO_ENTIDAD, guardada.id);

    const crudo = JSON.stringify(registro);
    expect(crudo).not.toContain('paciencia');
    expect(crudo).not.toContain('Gratitud de hoy');
    // Las etiquetas también van dentro: dicen tanto como el texto.
    expect(crudo).not.toContain('agradecimiento-hondo');
    expect(crudo).not.toContain('mi-familia');
  });

  it('solo salen como metadatos los cuatro campos que el servidor puede leer', async () => {
    const { repositorio, almacen } = montar();

    const guardada = await repositorio.guardar(BORRADOR);
    const registro = await almacen.obtener(TIPO_ENTIDAD, guardada.id);

    expect(Object.keys(registro?.metadatos ?? {}).sort()).toEqual([
      'entry_date',
      'entry_type',
      'is_ark_protected',
      'is_favorite',
    ]);
  });

  it('el servidor tampoco ve el texto tras sincronizar', async () => {
    const { repositorio, motor, servidor } = montar();
    await repositorio.guardar(BORRADOR);

    await motor.sincronizar();

    const crudo = JSON.stringify(servidor.filas());
    expect(servidor.filas()).toHaveLength(1);
    expect(crudo).not.toContain('paciencia');
    expect(crudo).not.toContain('agradecimiento-hondo');
    // El tipo sí viaja en claro, y debe: es lo que permite filtrar sin
    // descifrar. Comprobarlo evita confundir un metadato con una fuga.
    expect(crudo).toContain('gratitude');
  });

  it('editar conserva el identificador y actualiza el contenido', async () => {
    const { repositorio } = montar();
    const original = await repositorio.guardar(BORRADOR);

    const editada = await repositorio.guardar({
      ...BORRADOR,
      id: original.id,
      cuerpo: 'Texto corregido.',
    });

    expect(editada.id).toBe(original.id);
    expect(editada.cuerpo).toBe('Texto corregido.');
    expect((await repositorio.listar()).entradas).toHaveLength(1);
  });
});

describe('el sermón del que habla', () => {
  const SERMON = { sermonId: 'sermon-1', titulo: 'Sobre el perdón' };

  it('va dentro del sobre: a qué iglesia va alguien no lo sabe el servidor', async () => {
    const { repositorio, almacen } = montar();
    const { id } = await repositorio.guardar({ ...BORRADOR, sermon: SERMON });

    const crudo = JSON.stringify(await almacen.obtener(TIPO_ENTIDAD, id));
    expect(crudo).not.toContain('sermon-1');
    expect(crudo).not.toContain('perdón');
    expect((await repositorio.obtener(id))?.sermon).toEqual(SERMON);
  });

  it('guardar sin mencionarlo lo deja, y con `null` se quita', async () => {
    const { repositorio } = montar();
    const { id } = await repositorio.guardar({ ...BORRADOR, sermon: { notaId: 'nota-1' } });

    expect((await repositorio.guardar({ ...BORRADOR, id })).sermon).toEqual({ notaId: 'nota-1' });
    expect((await repositorio.guardar({ ...BORRADOR, id, sermon: null })).sermon).toBeNull();
    expect((await repositorio.obtener(id))?.sermon).toBeNull();
  });

  it.each([
    ['no lo trae', undefined],
    ['no se entiende', { otraCosa: 1 }],
  ])('si lo guardado %s, la entrada se abre sin él', (_caso, sermon) => {
    const escrito = { titulo: 'Hoy', cuerpo: 'Texto', etiquetas: [] };
    expect(esquemaContenidoPrivado.parse({ ...escrito, sermon })).toEqual({
      ...escrito,
      sermon: null,
    });
  });
});

describe('de qué es una reflexión', () => {
  const REFLEXION = {
    de: 'pasaje' as const,
    pasaje: { libro: 'PSA', capitulo: 91, versiculoInicio: 1, versiculoFin: 1 },
  };

  it('va dentro del sobre, y corregir la entrada no lo quita', async () => {
    const { repositorio, almacen } = montar();
    const { id } = await repositorio.guardar({ ...BORRADOR, reflexion: REFLEXION });
    const crudo = JSON.stringify(await almacen.obtener(TIPO_ENTIDAD, id));
    expect(crudo).not.toContain('reflexion');
    expect(crudo).not.toContain('versiculoInicio');
    expect((await repositorio.guardar({ ...BORRADOR, id })).reflexion).toEqual(REFLEXION);
  });

  it('una entrada cualquiera no lo lleva, y si no se entiende se abre sin ello', () => {
    const escrito = { titulo: 'Hoy', cuerpo: 'Texto', etiquetas: [], sermon: null };
    expect(esquemaContenidoPrivado.parse(escrito)).toEqual(escrito);
    expect(
      esquemaContenidoPrivado.parse({ ...escrito, reflexion: { de: 'pasaje' } }).reflexion,
    ).toBeUndefined();
  });
});

describe('listar', () => {
  it('ordena de más reciente a más antigua por la fecha del diario', async () => {
    const { repositorio } = montar();
    await repositorio.guardar({ ...BORRADOR, fecha: '2026-07-01', titulo: 'Antigua' });
    await repositorio.guardar({ ...BORRADOR, fecha: '2026-08-02', titulo: 'Reciente' });

    const { entradas } = await repositorio.listar();

    expect(entradas.map(tituloDe)).toEqual(['Reciente', 'Antigua']);
  });

  it('cuenta las entradas que este dispositivo no puede abrir en vez de esconderlas', async () => {
    // Una clave rotada o un registro dañado dejan entradas ilegibles. Que
    // desaparezcan en silencio es peor que avisar de que están ahí.
    const { repositorio, almacen, motor } = montar();
    await repositorio.guardar(BORRADOR);

    const otro = crearRepositorioDiario({
      motor,
      almacen,
      usuarioId: USUARIO,
      claveDiario: () => crearClaveContenido('diario'),
      claveHash: () => derivarClaves(generarClaveMaestra()).claveHash,
    });

    const lectura = await otro.listar();

    expect(lectura.entradas).toHaveLength(0);
    expect(lectura.ilegibles).toBe(1);
  });

  it('de lo que está en el Arca entrega el día y nada de lo que dice', async () => {
    const { repositorio } = montar();
    const { id } = await repositorio.guardar({ ...BORRADOR, protegidaConArca: true });

    const lectura = await repositorio.listar();

    expect(lectura.entradas).toEqual([{ id, fecha: BORRADOR.fecha, cerrada: true }]);
    // Pidiéndola por su nombre sí: es lo que hace quien ya se ha identificado.
    expect((await repositorio.obtener(id))?.cuerpo).toBe(BORRADOR.cuerpo);
  });

  it('y si no se puede abrir también se cuenta, en vez de fingir que está bien', async () => {
    const { repositorio, almacen, motor } = montar();
    await repositorio.guardar({ ...BORRADOR, protegidaConArca: true });
    const otro = crearRepositorioDiario({
      motor,
      almacen,
      usuarioId: USUARIO,
      claveDiario: () => crearClaveContenido('diario'),
      claveHash: () => derivarClaves(generarClaveMaestra()).claveHash,
    });

    expect(await otro.listar()).toMatchObject({ entradas: [], ilegibles: 1 });
  });

  it('no devuelve las entradas eliminadas', async () => {
    const { repositorio } = montar();
    const entrada = await repositorio.guardar(BORRADOR);

    await repositorio.eliminar(entrada.id);

    expect((await repositorio.listar()).entradas).toHaveLength(0);
  });
});

describe('paginar', () => {
  /** Cinco entradas, de la más antigua a la más reciente por fecha. */
  async function conCinco() {
    const montado = montar();
    for (let dia = 1; dia <= 5; dia += 1) {
      await montado.repositorio.guardar({
        ...BORRADOR,
        fecha: `2026-08-0${dia}`,
        titulo: `Día ${dia}`,
      });
    }
    return montado;
  }

  it('devuelve la página pedida y dice cuántas hay en total', async () => {
    const { repositorio } = await conCinco();

    const lectura = await repositorio.listar({ limite: 2 });

    expect(lectura.entradas.map(tituloDe)).toEqual(['Día 5', 'Día 4']);
    expect(lectura.total).toBe(5);
    expect(lectura.siguiente).toBe(2);
  });

  it('el orden es el mismo que sin paginar, repartido entre páginas', async () => {
    // Lo que de verdad puede romperse al paginar: que cada página se ordene
    // por su cuenta y el conjunto quede desordenado sin que se note en
    // ninguna de las dos.
    const { repositorio } = await conCinco();

    const titulos: (string | undefined)[] = [];
    let desde: number | null = 0;
    // Con freno. Si `siguiente` nunca llegara a `null` esto sería un bucle
    // infinito, y como cada vuelta espera una promesa ya resuelta, el
    // temporizador de Jest no llega a saltar: la prueba no falla, se cuelga.
    for (let vuelta = 0; vuelta < 100 && desde !== null; vuelta += 1) {
      const lectura = await repositorio.listar({ limite: 2, desde });
      titulos.push(...lectura.entradas.map(tituloDe));
      desde = lectura.siguiente;
    }

    expect(desde).toBeNull();
    expect(titulos).toEqual(['Día 5', 'Día 4', 'Día 3', 'Día 2', 'Día 1']);
  });

  it('la última página cierra la lista', async () => {
    const { repositorio } = await conCinco();

    const ultima = await repositorio.listar({ limite: 2, desde: 4 });

    expect(ultima.entradas).toHaveLength(1);
    expect(ultima.siguiente).toBeNull();
  });

  it('solo descifra lo que devuelve', async () => {
    // La razón de existir de la paginación. Con la clave contada por llamada
    // se ve el número exacto de descifrados: si vuelve a ser cinco, el ahorro
    // no está ocurriendo aunque la página salga bien.
    const almacen = crearAlmacenEnMemoria();
    const motor = crearMotorSincronizacion({
      almacen,
      remoto: crearServidorEnMemoria(),
      usuarioId: USUARIO,
      dispositivoId: 'dispositivo-1',
    });
    const clave = crearClaveContenido('diario');
    const derivadas = derivarClaves(generarClaveMaestra());
    let vecesQueSePidioLaClave = 0;

    const repositorio = crearRepositorioDiario({
      motor,
      almacen,
      usuarioId: USUARIO,
      claveDiario: () => {
        vecesQueSePidioLaClave += 1;
        return clave;
      },
      claveHash: () => derivadas.claveHash,
    });

    for (let dia = 1; dia <= 5; dia += 1) {
      await repositorio.guardar({ ...BORRADOR, fecha: `2026-08-0${dia}` });
    }

    vecesQueSePidioLaClave = 0;
    await repositorio.listar({ limite: 2 });

    expect(vecesQueSePidioLaClave).toBe(2);
  });

  it('sin opciones trae una página, no el diario entero', async () => {
    // Si el valor por defecto fuera «todo», el ahorro dependería de que cada
    // pantalla se acordara de pedirlo, y alguna no se acordaría.
    const { repositorio } = montar();
    for (let numero = 0; numero < TAMANO_PAGINA + 5; numero += 1) {
      await repositorio.guardar({ ...BORRADOR, titulo: `Entrada ${numero}` });
    }

    const lectura = await repositorio.listar();

    expect(lectura.entradas).toHaveLength(TAMANO_PAGINA);
    expect(lectura.total).toBe(TAMANO_PAGINA + 5);
  });

  it('una entrada sin fecha en claro se ordena por la de creación, no al final', async () => {
    // Puede llegar de una versión anterior que no escribía `entry_date`, o de
    // un metadato dañado. Sin la fecha de respaldo se ordenaría por cadena
    // vacía y caería al fondo del diario, que para quien tiene años escritos
    // es lo mismo que desaparecer.
    const { repositorio, almacen } = await conCinco();
    const registros = await almacen.listar(TIPO_ENTIDAD);
    const delMedio = registros.find((registro) => registro.metadatos.entry_date === '2026-08-03');
    if (delMedio === undefined) throw new Error('sin registro del día 3');

    const { entry_date: _sin, ...resto } = delMedio.metadatos;
    await almacen.guardar({
      ...delMedio,
      metadatos: resto,
      // Su fecha de creación lo deja donde estaba: en medio.
      creadoEn: '2026-08-03T10:00:00.000Z',
    });

    const { entradas } = await repositorio.listar();

    expect(entradas.map(tituloDe)).toEqual(['Día 5', 'Día 4', 'Día 3', 'Día 2', 'Día 1']);
  });

  it('los ilegibles no descuadran el índice de la página siguiente', async () => {
    // Si `siguiente` se calculara sumando las entradas devueltas, una página
    // con un registro ilegible se saltaría una entrada legible al pasar a la
    // siguiente: se perdería de la vista sin que nadie lo notara.
    const { repositorio, almacen } = await conCinco();
    // Se rompe **el que va primero en la página**, buscado por su fecha y no
    // por su posición en el almacén. El almacén ordena por `actualizadoEn`, y
    // las cinco entradas se crean en el mismo milisegundo: el empate hacía
    // que `registros[0]` fuera una cualquiera, y la prueba fallaba una de
    // cada tres veces sin que cambiara nada del código.
    const registros = await almacen.listar(TIPO_ENTIDAD);
    const primero = registros.find((registro) => registro.metadatos.entry_date === '2026-08-05');
    if (primero === undefined) throw new Error('no está la entrada más reciente');
    await almacen.guardar({
      ...primero,
      sobre: { ...primero.sobre, encryptedPayload: 'sobre-roto' },
    });

    const primera = await repositorio.listar({ limite: 2 });

    expect(primera.ilegibles).toBe(1);
    expect(primera.entradas).toHaveLength(1);
    // Dos registros consumidos, aunque solo una entrada haya salido.
    expect(primera.siguiente).toBe(2);
  });
});

describe('vínculo criptográfico', () => {
  it('un sobre movido a otra entrada no se puede abrir', async () => {
    // El identificador forma parte de los datos autenticados: sin esto,
    // alguien con acceso a la base podría reordenar el diario de otro.
    const { repositorio, almacen, clave } = montar();
    const primera = await repositorio.guardar(BORRADOR);
    const segunda = await repositorio.guardar({ ...BORRADOR, titulo: 'Otra' });

    const registroPrimera = await almacen.obtener(TIPO_ENTIDAD, primera.id);
    const registroSegunda = await almacen.obtener(TIPO_ENTIDAD, segunda.id);
    if (registroPrimera === null || registroSegunda === null) throw new Error('sin registro');

    // Se planta el sobre de la primera en la fila de la segunda.
    await almacen.guardar({ ...registroSegunda, sobre: registroPrimera.sobre });

    const lectura = await repositorio.listar();
    expect(lectura.ilegibles).toBe(1);
    expect(clave.dominio).toBe('diario');
  });
});

describe('borrado', () => {
  it('es lógico: el registro sigue existiendo con su fecha de baja', async () => {
    const { repositorio, almacen } = montar();
    const entrada = await repositorio.guardar(BORRADOR);

    await repositorio.eliminar(entrada.id);

    const registro = await almacen.obtener(TIPO_ENTIDAD, entrada.id);
    expect(registro).not.toBeNull();
    expect(registro?.eliminadoEn).not.toBeNull();
  });
});

describe('ver solo una parte', () => {
  const conEtiquetas = (titulo: string, fecha: string, etiquetas: string[], arca = false) => ({
    ...BORRADOR,
    titulo,
    fecha,
    etiquetas,
    protegidaConArca: arca,
  });

  it('la de un día, por páginas y contando solo las suyas', async () => {
    const { repositorio } = montar();
    for (const titulo of ['Una', 'Dos', 'Tres']) {
      await repositorio.guardar({ ...BORRADOR, titulo, fecha: '2026-08-04' });
    }
    await repositorio.guardar({ ...BORRADOR, titulo: 'De otro', fecha: '2026-08-05' });

    const primera = await repositorio.listar({ dia: '2026-08-04', limite: 2 });
    const segunda = await repositorio.listar({ dia: '2026-08-04', limite: 2, desde: 2 });

    expect([primera.total, primera.siguiente, segunda.siguiente]).toEqual([3, 2, null]);
    expect([...primera.entradas, ...segunda.entradas].map(tituloDe).sort()).toEqual([
      'Dos',
      'Tres',
      'Una',
    ]);
  });

  it('las que se piden, y ninguna si no se pide ninguna', async () => {
    const { repositorio } = montar();
    const { id } = await repositorio.guardar({ ...BORRADOR, titulo: 'Esta' });
    await repositorio.guardar({ ...BORRADOR, titulo: 'Esta no' });

    const { entradas } = await repositorio.listar({ ids: new Set([id]) });
    expect(entradas.map(tituloDe)).toEqual(['Esta']);
    expect((await repositorio.listar({ ids: new Set() })).total).toBe(0);
  });

  it('los días escritos salen una vez, en orden y sin abrir nada', async () => {
    const { repositorio, almacen, motor } = montar();
    const { id } = await repositorio.guardar(conEtiquetas('Una', '2026-08-04', []));
    await repositorio.guardar(conEtiquetas('Dos', '2026-08-04', []));
    await repositorio.guardar(conEtiquetas('Tres', '2025-01-31', [], true));
    const borrada = await repositorio.guardar(conEtiquetas('Cuatro', '2024-01-01', []));
    await repositorio.eliminar(borrada.id);
    const cerrado = crearRepositorioDiario({
      motor,
      almacen,
      usuarioId: USUARIO,
      claveDiario: () => {
        throw new Error('no hace falta');
      },
      claveHash: () => new Uint8Array(32),
    });

    expect(await cerrado.diasEscritos()).toEqual(['2025-01-31', '2026-08-04']);
    expect(id).toBeTruthy();
  });

  it('las etiquetas se leen de lo reciente a lo antiguo, sin abrir lo del Arca', async () => {
    const { repositorio, almacen, motor, clave } = montar();
    const antigua = await repositorio.guardar(conEtiquetas('Una', '2026-08-01', ['fe']));
    const reciente = await repositorio.guardar(conEtiquetas('Dos', '2026-08-04', ['duda', 'fe']));
    await repositorio.guardar(conEtiquetas('Tres', '2026-08-03', ['secreto'], true));
    const pedirClave = jest.fn(() => clave);
    const contado = crearRepositorioDiario({
      motor,
      almacen,
      usuarioId: USUARIO,
      claveDiario: pedirClave,
      claveHash: () => new Uint8Array(32),
    });

    const leidas = await contado.etiquetas();
    expect([...leidas.porEntrada].map(([id, { etiquetas }]) => [id, etiquetas])).toEqual([
      [reciente.id, ['duda', 'fe']],
      [antigua.id, ['fe']],
    ]);
    expect(leidas.ilegibles).toBe(0);
    expect(pedirClave).toHaveBeenCalledTimes(2);

    // La segunda vez solo se abre lo que ha cambiado.
    await repositorio.guardar({
      ...conEtiquetas('Una', '2026-08-01', ['gozo']),
      id: antigua.id,
    });
    pedirClave.mockClear();
    const otraVez = await contado.etiquetas(leidas);
    expect(otraVez.porEntrada.get(antigua.id)?.etiquetas).toEqual(['gozo']);
    expect(otraVez.porEntrada.get(reciente.id)?.etiquetas).toEqual(['duda', 'fe']);
    expect(pedirClave).toHaveBeenCalledTimes(1);

    // Y lo que no se puede abrir se cuenta.
    const conOtraClave = crearRepositorioDiario({
      motor,
      almacen,
      usuarioId: USUARIO,
      claveDiario: () => crearClaveContenido('diario'),
      claveHash: () => new Uint8Array(32),
    });
    expect(await conOtraClave.etiquetas()).toEqual({ porEntrada: new Map(), ilegibles: 2 });
  });
});

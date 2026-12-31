// Organizar la iglesia, sin pantallas: quién puede qué, y qué se manda de lo que se escribe.
import type {
  Encargo,
  EventoDeIglesia,
  FichaDeIglesia,
  GrupoDeIglesia,
  PersonaDeIglesia,
} from '@shared/services/supabase/repositorioOrganizarIglesia';

import {
  encargosQuePuedeDar,
  llevaElGrupo,
  puedeCerrarLaIglesia,
  puedeSacar,
  tieneAlgoQueOrganizar,
  type FormularioEvento,
  type QuienOrganiza,
} from '../models/organizar';
import { codigoPara, crearIglesia } from '../use-cases/crearIglesia';
import { cambiarElCodigo, datosQueSeGuardan, formularioDeDatos } from '../use-cases/datosDeIglesia';
import {
  comoEstaLaLista,
  eventoQueSeGuarda,
  formularioDeEvento,
  haySiguientes,
  repartirEventos,
  yaPaso,
} from '../use-cases/eventos';
import { formularioDeGrupo, grupoQueSeGuarda } from '../use-cases/grupos';
import { juntarConLoDeAhora } from '../use-cases/juntarConLoDeAhora';
import { nombreValido } from '../use-cases/loQueSeEscribe';
import { buscarPersonas, conSuNombre, ordenarPersonas } from '../use-cases/personas';

const conClave = (claveMensaje: string) => expect.objectContaining({ claveMensaje });

describe('quién puede qué', () => {
  const soy = (encargo: Encargo, llevaGrupos: readonly string[] = []): QuienOrganiza => ({
    usuarioId: 'yo',
    encargo,
    llevaGrupos,
  });
  const es = (encargo: Encargo, usuarioId = 'otra') => ({ usuarioId, encargo });

  it('quien administra da cualquier encargo, y un pastor solo mentor y líder', () => {
    expect(encargosQuePuedeDar(soy('administrator'), es('pastor'))).toEqual([
      'administrator',
      'pastor',
      'leader',
      'mentor',
      'member',
    ]);
    expect(encargosQuePuedeDar(soy('pastor'), es('member'))).toEqual([
      'leader',
      'mentor',
      'member',
    ]);
    expect(encargosQuePuedeDar(soy('pastor'), es('administrator'))).toEqual([]);
    expect(encargosQuePuedeDar(soy('pastor'), es('pastor'))).toEqual([]);
    expect(encargosQuePuedeDar(soy('leader'), es('member'))).toEqual([]);
  });

  it('nadie saca a quien administra, ni un pastor a otro', () => {
    expect(puedeSacar(soy('administrator'), es('pastor'))).toBe(true);
    expect(puedeSacar(soy('administrator'), es('administrator'))).toBe(false);
    expect(puedeSacar(soy('pastor'), es('leader'))).toBe(true);
    expect(puedeSacar(soy('pastor'), es('pastor'))).toBe(false);
    expect(puedeSacar(soy('leader'), es('member'))).toBe(false);
    // Irse uno mismo es otra cosa.
    expect(puedeSacar(soy('administrator'), es('administrator', 'yo'))).toBe(false);
  });

  it('quien solo lleva un grupo organiza el suyo', () => {
    expect(tieneAlgoQueOrganizar(soy('member'))).toBe(false);
    expect(tieneAlgoQueOrganizar(soy('mentor'))).toBe(false);
    expect(tieneAlgoQueOrganizar(soy('member', ['g1']))).toBe(true);
    expect(llevaElGrupo(soy('member', ['g1']), 'g1')).toBe(true);
    expect(llevaElGrupo(soy('member', ['g1']), 'g2')).toBe(false);
    expect(llevaElGrupo(soy('leader'), 'g2')).toBe(true);
    expect(puedeCerrarLaIglesia(soy('pastor'))).toBe(false);
  });
});

describe('crear la iglesia', () => {
  it.each([
    ['Iglesia Bíblica La Paz', 'iglesia-biblica-la-paz'],
    ['  ¡Vida Nueva! (Centro)  ', 'vida-nueva-centro'],
    ['Peñíscola', 'peniscola'],
    // Sin letras de aquí no hay de dónde sacarlo.
    ['教会', 'iglesia'],
    [
      'Comunidad Cristiana Internacional de la Esperanza y la Gracia',
      'comunidad-cristiana-internacional-de-la',
    ],
  ])('de «%s» sale un código que se puede dictar', (nombre, codigo) => {
    expect(codigoPara(nombre)).toBe(codigo);
  });

  const ESCRITO = { nombre: ' El Olivo ', ciudad: '', miNombre: 'Marta', codigo: '' };
  const AQUI = { zona: 'Europe/Madrid', pais: 'ES' };

  it('se avisa del código antes de pedirlo, y si está cogido se prueba con el que proponen', async () => {
    const probados: string[] = [];
    const pedidos: string[] = [];
    const creada = await crearIglesia(
      {
        crear: async ({ codigo, nombre, ciudad }) => {
          expect(probados.at(-1)).toBe(codigo);
          expect({ nombre, ciudad }).toEqual({ nombre: 'El Olivo', ciudad: null });
          pedidos.push(codigo);
          return codigo === 'el-olivo'
            ? { cogido: true, propuesta: 'el-olivo-2' }
            : { cogido: false, id: 'i9', codigo };
        },
      },
      ESCRITO,
      AQUI,
      (codigo) => probados.push(codigo),
    );
    expect(creada).toEqual({ id: 'i9', nombre: 'El Olivo', codigo: 'el-olivo-2' });
    expect(pedidos).toEqual(['el-olivo', 'el-olivo-2']);
  });

  it('se repite con el código de la vez anterior, para no hacer dos', async () => {
    const crear = jest.fn(async ({ codigo }: { readonly codigo: string }) => ({
      cogido: false as const,
      id: 'i9',
      codigo,
    }));
    await crearIglesia({ crear }, { ...ESCRITO, codigo: 'el-olivo-7' }, AQUI, () => undefined);
    expect(crear).toHaveBeenCalledWith(expect.objectContaining({ codigo: 'el-olivo-7' }));
  });

  it('si ninguno está libre se dice, en vez de probar sin fin', async () => {
    const crear = jest.fn(async () => ({ cogido: true as const, propuesta: 'otro' }));
    await expect(crearIglesia({ crear }, ESCRITO, AQUI, () => undefined)).rejects.toEqual(
      conClave('iglesia.organizar.errores.codigoCogido'),
    );
    expect(crear).toHaveBeenCalledTimes(5);
  });
});

describe('los datos y el código', () => {
  const FICHA: FichaDeIglesia = {
    id: 'i1',
    codigo: 'el-olivo',
    nombre: 'El Olivo',
    ciudad: 'Madrid',
    pais: 'ES',
    descripcion: null,
    zona: 'Europe/Madrid',
    direccion: null,
    correo: null,
    web: null,
  };

  it('lo que no se toca se manda como estaba', () => {
    const { id: _, codigo: __, ...datos } = FICHA;
    expect(datosQueSeGuardan(formularioDeDatos(FICHA), FICHA)).toEqual(datos);
  });

  it('una página escrita de memoria vale, y lo que no es un correo se dice', () => {
    const escrito = formularioDeDatos(FICHA);
    expect(datosQueSeGuardan({ ...escrito, web: 'olivo.example' }, FICHA).web).toBe(
      'https://olivo.example',
    );
    expect(() => datosQueSeGuardan({ ...escrito, correo: 'olivo' }, FICHA)).toThrow(
      conClave('iglesia.organizar.errores.correoMal'),
    );
    expect(() => datosQueSeGuardan({ ...escrito, nombre: ' ' }, FICHA)).toThrow(
      conClave('iglesia.organizar.errores.faltaNombre'),
    );
  });

  it('un código que no se entiende no llega a pedirse', async () => {
    const cambiarCodigo = jest.fn(async (_: string, codigo: string) => ({
      cogido: false as const,
      codigo,
    }));
    await expect(cambiarElCodigo({ cambiarCodigo }, 'i1', '¿?')).rejects.toEqual(
      conClave('iglesia.organizar.errores.codigoMal'),
    );
    expect(cambiarCodigo).not.toHaveBeenCalled();
    expect(await cambiarElCodigo({ cambiarCodigo }, 'i1', ' El-Olivo ')).toEqual({ cogido: false });
    expect(cambiarCodigo).toHaveBeenLastCalledWith('i1', 'el-olivo');
    // Como se dice en voz alta.
    await cambiarElCodigo({ cambiarCodigo }, 'i1', 'Olivo de Belén');
    expect(cambiarCodigo).toHaveBeenLastCalledWith('i1', 'olivo-de-belen');
  });
});

describe('un grupo', () => {
  const GRUPO: GrupoDeIglesia = {
    id: 'g1',
    iglesiaId: 'i1',
    nombre: 'Jóvenes',
    clase: 'grupo',
    descripcion: null,
    horario: { dias: [5], hora: '20:00', lugar: 'Salón 2' },
    quienLoLleva: 'ana',
  };

  it('se guarda como se leyó', () => {
    expect(grupoQueSeGuarda(formularioDeGrupo('g1', GRUPO), 'i1')).toEqual(GRUPO);
  });

  it('con el nombre basta, y una hora que no se entiende se dice', () => {
    const vacio = formularioDeGrupo('g2', undefined);
    expect(grupoQueSeGuarda({ ...vacio, nombre: 'Coro' }, 'i1')).toMatchObject({
      nombre: 'Coro',
      quienLoLleva: null,
      horario: { dias: [], hora: null, lugar: null },
    });
    expect(() => grupoQueSeGuarda({ ...vacio, nombre: 'Coro', hora: 'tarde' }, 'i1')).toThrow(
      conClave('iglesia.organizar.errores.horaMal'),
    );
  });
});

describe('un evento', () => {
  const EVENTO: EventoDeIglesia = {
    id: 'e1',
    iglesiaId: 'i1',
    grupoId: null,
    serieId: null,
    titulo: 'Vigilia',
    descripcion: null,
    lugar: null,
    // En Bogotá, el jueves 3 a las siete de la tarde.
    comienzaEn: '2026-09-04T00:00:00.000Z',
    terminaEn: null,
    aforo: null,
    requiereInscripcion: false,
    cancelado: false,
  };
  const guardar = (evento: EventoDeIglesia, cambio: Partial<FormularioEvento> = {}) =>
    eventoQueSeGuarda({ ...formularioDeEvento('e1', evento), ...cambio });

  it.each([
    ['sin hora de acabar', null],
    ['el mismo día', '2026-09-04T02:00:00.000Z'],
    ['pasada la medianoche', '2026-09-04T06:00:00.000Z'],
    ['varios días después', '2026-09-06T17:00:00.000Z'],
  ])('se guarda como se leyó: acaba %s', (_, terminaEn) => {
    expect(guardar({ ...EVENTO, terminaEn })).toMatchObject({
      comienzaEn: EVENTO.comienzaEn,
      terminaEn,
    });
  });

  it('el día y la hora son los de este teléfono', () => {
    expect(formularioDeEvento('e1', EVENTO)).toMatchObject({ fecha: '2026-09-03', hora: '19:00' });
  });

  it('sin título, sin día o sin hora se dice cuál falta', () => {
    expect(() => guardar(EVENTO, { titulo: ' ' })).toThrow(
      conClave('iglesia.organizar.errores.faltaTitulo'),
    );
    expect(() => guardar(EVENTO, { fecha: '' })).toThrow(
      conClave('iglesia.organizar.errores.faltaDia'),
    );
    expect(() => guardar(EVENTO, { hora: '' })).toThrow(
      conClave('iglesia.organizar.errores.faltaHora'),
    );
    expect(() => guardar(EVENTO, { hora: '27:00' })).toThrow(
      conClave('iglesia.organizar.errores.horaMal'),
    );
  });

  it('las plazas cuentan solo si hay que apuntarse', () => {
    expect(guardar(EVENTO, { hayQueApuntarse: false, plazas: 20 }).aforo).toBeNull();
    expect(guardar(EVENTO, { hayQueApuntarse: true, plazas: 20 })).toMatchObject({
      aforo: 20,
      requiereInscripcion: true,
    });
  });

  it('la lista se abre el día del evento, y a la semana se queda como está', () => {
    const a = (cuando: string) => comoEstaLaLista(EVENTO, new Date(cuando));
    expect(a('2026-09-03T04:59:00.000Z')).toBe('antes');
    expect(a('2026-09-03T14:00:00.000Z')).toBe('abierta');
    expect(a('2026-09-10T23:59:00.000Z')).toBe('abierta');
    expect(a('2026-09-11T00:00:00.000Z')).toBe('cerrada');
    expect(comoEstaLaLista({ ...EVENTO, cancelado: true }, new Date('2026-09-03T14:00:00Z'))).toBe(
      'cerrada',
    );
  });

  it('el de hoy sin hora de acabar no ha pasado hasta que acabe el día', () => {
    expect(yaPaso(EVENTO, new Date('2026-09-04T03:00:00.000Z'))).toBe(false);
    expect(yaPaso(EVENTO, new Date('2026-09-04T05:00:00.000Z'))).toBe(true);
    expect(
      yaPaso(
        { ...EVENTO, terminaEn: '2026-09-04T02:00:00.000Z' },
        new Date('2026-09-04T02:00:00.000Z'),
      ),
    ).toBe(true);
  });

  it('se reparten en los que vienen y los que pasaron, el más cercano primero', () => {
    const otro = (id: string, comienzaEn: string) => ({ ...EVENTO, id, comienzaEn });
    const { porVenir, pasados } = repartirEventos(
      [
        otro('hace un mes', '2026-08-01T00:00:00.000Z'),
        otro('ayer', '2026-09-02T00:00:00.000Z'),
        otro('mañana', '2026-09-05T00:00:00.000Z'),
        otro('en un mes', '2026-10-01T00:00:00.000Z'),
      ],
      new Date('2026-09-03T14:00:00.000Z'),
    );
    expect(porVenir.map(({ id }) => id)).toEqual(['mañana', 'en un mes']);
    expect(pasados.map(({ id }) => id)).toEqual(['ayer', 'hace un mes']);
  });

  it('se pregunta por los siguientes solo si quedan, y sin contar los cancelados', () => {
    const uno = { ...EVENTO, serieId: 's' };
    const luego = { ...uno, id: 'e2', comienzaEn: '2026-09-11T00:00:00.000Z' };
    expect(haySiguientes(uno, [uno, luego])).toBe(true);
    expect(haySiguientes(luego, [uno, luego])).toBe(false);
    expect(haySiguientes(uno, [uno, { ...luego, cancelado: true }])).toBe(false);
    expect(haySiguientes(EVENTO, [EVENTO, luego])).toBe(false);
  });
});

describe('las personas', () => {
  const una = (nombre: string | null, encargo: Encargo = 'member'): PersonaDeIglesia => ({
    membresiaId: `m-${nombre}`,
    usuarioId: `u-${nombre}`,
    nombre,
    encargo,
    desde: null,
  });

  it('quien tiene un encargo va primero, y quien no ha puesto nombre, al final', () => {
    expect(
      ordenarPersonas([
        una(null),
        una('Zoe'),
        una('Ana', 'visitor'),
        una('Pablo', 'leader'),
        una('Elisa', 'administrator'),
      ]).map(({ nombre }) => nombre),
    ).toEqual(['Elisa', 'Pablo', 'Ana', 'Zoe', null]);
  });

  it('se buscan sin tildes y por cualquiera de sus nombres', () => {
    const todas = [una('María José Gómez'), una('José Luis'), una(null)];
    const con = (escrito: string) => buscarPersonas(todas, escrito).map(({ nombre }) => nombre);
    expect(con('jose')).toEqual(['María José Gómez', 'José Luis']);
    expect(con('gomez maria')).toEqual(['María José Gómez']);
    expect(con('  ')).toHaveLength(3);
  });

  it('en un grupo van con el nombre de la iglesia, y quien lo lleva, primero', () => {
    const en = (usuarioId: string, loLleva = false) => ({
      membresiaId: `g-${usuarioId}`,
      usuarioId,
      loLleva,
      espera: false,
    });
    expect(
      conSuNombre(
        [en('u-Zoe'), en('u-ya-no-esta'), en('u-Pablo', true)],
        [una('Zoe'), una('Pablo')],
      ).map(({ nombre }) => nombre),
    ).toEqual(['Pablo', 'Zoe', null]);
  });
});

describe('lo que ve toda la iglesia no puede herir a nadie', () => {
  const FEO = 'Vaya mierda';
  const grupo = { ...formularioDeGrupo('g1', undefined), nombre: 'Coro' };
  const evento = {
    ...formularioDeEvento('e1', undefined),
    titulo: 'Vigilia',
    fecha: '2026-09-03',
    hora: '19:00',
  };

  it.each([
    ['el nombre de un grupo', () => grupoQueSeGuarda({ ...grupo, nombre: FEO }, 'i1')],
    ['de qué va un grupo', () => grupoQueSeGuarda({ ...grupo, descripcion: FEO }, 'i1')],
    ['el título de un evento', () => eventoQueSeGuarda({ ...evento, titulo: FEO })],
    ['lo que se cuenta de un evento', () => eventoQueSeGuarda({ ...evento, descripcion: FEO })],
    ['cómo se llama alguien', () => nombreValido(FEO)],
  ])('%s', (_, guardar) => {
    expect(guardar).toThrow(conClave('errores.loQueHiere.alPublicar'));
  });

  it('ni el código, que se dice en voz alta', async () => {
    const cambiarCodigo = jest.fn();
    await expect(cambiarElCodigo({ cambiarCodigo }, 'i1', 'mierda')).rejects.toEqual(
      conClave('errores.loQueHiere.alPublicar'),
    );
    expect(cambiarCodigo).not.toHaveBeenCalled();
  });
});

describe('dos personas a la vez', () => {
  const formulario = (choca: boolean) => ({
    valores: { nombre: 'lo mío' },
    ponerAlDia: (actual: { nombre: string }) => ({ partida: actual, valores: actual, choca }),
  });

  it('lo que solo ha cambiado la otra se guarda con lo de aquí', async () => {
    const juntos = await juntarConLoDeAhora(formulario(false), async () => ({ nombre: 'juntos' }));
    expect(juntos).toEqual({ nombre: 'juntos' });
  });

  it('si las dos han cambiado lo mismo se dice, y no se guarda', async () => {
    await expect(
      juntarConLoDeAhora(formulario(true), async () => ({ nombre: 'lo suyo' })),
    ).rejects.toEqual(conClave('borradores.cambiado'));
  });

  it('en lo nuevo, o si ya no está, no hay con qué juntarlo', async () => {
    expect(await juntarConLoDeAhora(formulario(true), undefined)).toEqual({ nombre: 'lo mío' });
    expect(await juntarConLoDeAhora(formulario(true), async () => null)).toEqual({
      nombre: 'lo mío',
    });
  });
});

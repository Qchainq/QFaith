// Organizar la iglesia: qué se le pide al servidor y cómo se entiende lo que contesta.
//
// Quién puede hacer cada cosa lo prueba la base de datos (`supabase/tests/28_*.sql`).
import { readFileSync } from 'node:fs';

import { ErrorApp } from '@shared/errores/erroresApp';
import es from '@shared/i18n/locales/es.json';

import {
  CLASES_DE_GRUPO,
  DIAS_CON_LISTA,
  ENCARGOS,
  ESTADOS_DE_SERMON,
  LARGOS,
  MAXIMO_DE_IGLESIAS,
  MAXIMO_DE_PASAJES,
  MAXIMO_DE_PLAZAS,
  MAXIMO_DE_SEMANAS,
  SOBRE_QUE_SE_AVISA,
  crearRepositorioOrganizarIglesia,
  falloDeOrganizar,
  type RepositorioOrganizarIglesia,
} from '../repositorioOrganizarIglesia';
import { crearClienteRest } from '../rest';

const sql = (archivo: string): string => readFileSync(`supabase/migrations/${archivo}.sql`, 'utf8');
const MIGRACION = sql('0039_organizar_la_iglesia');
const A_PRUEBA = sql('0042_iglesia_a_prueba');

function montar(...respuestas: { readonly estado?: number; readonly cuerpo: unknown }[]) {
  const pedidas: { readonly metodo: string; readonly ruta: string; readonly cuerpo: unknown }[] =
    [];
  const transporte = (async (url: string | URL | Request, init?: RequestInit) => {
    pedidas.push({
      metodo: init?.method ?? 'GET',
      ruta: String(url).replace('https://ejemplo.supabase.co/rest/v1', ''),
      cuerpo: typeof init?.body === 'string' ? JSON.parse(init.body) : null,
    });
    const { estado = 200, cuerpo } = respuestas.shift() ?? { cuerpo: null };
    return { status: estado, text: async () => JSON.stringify(cuerpo) } as Response;
  }) as typeof fetch;
  const repositorio = crearRepositorioOrganizarIglesia(
    crearClienteRest({
      transporte,
      proveerToken: async () => 'token-de-prueba',
      url: 'https://ejemplo.supabase.co',
      claveAnonima: 'anonima',
    }),
  );
  return { repositorio, pedidas };
}

const DATOS = {
  nombre: 'Iglesia de prueba',
  ciudad: 'Quito',
  pais: 'EC',
  descripcion: null,
  zona: 'America/Guayaquil',
  direccion: null,
  correo: 'hola@ejemplo.invalid',
  web: 'https://ejemplo.invalid',
};
const EVENTO = {
  titulo: 'Estudio',
  descripcion: null,
  lugar: 'Salón',
  comienzaEn: '2027-01-05T19:30:00.000Z',
  terminaEn: null,
  aforo: 12,
  requiereInscripcion: true,
};
const SERMON = {
  id: 's1',
  iglesiaId: 'i1',
  titulo: 'El buen samaritano',
  quienPredico: null,
  fecha: '2026-12-27',
  pasajes: ['Lucas 10:25-37'],
  resumen: null,
  video: null,
  audio: null,
};

describe('lo que se pide coincide con lo que hay en la migración', () => {
  /** Todas las que escriben, con algo corriente. */
  const TODAS: Record<string, (r: RepositorioOrganizarIglesia) => Promise<unknown>> = {
    crear_iglesia: (r) => r.crear({ ...DATOS, codigo: 'la-paz', miNombre: 'Ana' }),
    cambiar_iglesia: (r) => r.cambiar('i1', DATOS),
    cambiar_codigo: (r) => r.cambiarCodigo('i1', 'la-paz'),
    cerrar_iglesia: (r) => r.cerrar('i1'),
    dar_encargo: (r) => r.darEncargo('m1', 'leader'),
    sacar_de_la_iglesia: (r) => r.sacar('m1'),
    crear_grupo: (r) =>
      r.crearGrupo({
        id: 'g1',
        iglesiaId: 'i1',
        nombre: 'Jóvenes',
        clase: 'grupo',
        descripcion: null,
        horario: null,
        quienLoLleva: null,
      }),
    cambiar_grupo: (r) =>
      r.cambiarGrupo({
        grupoId: 'g1',
        nombre: 'Jóvenes',
        clase: 'grupo',
        descripcion: null,
        horario: null,
      }),
    cerrar_grupo: (r) => r.cerrarGrupo('g1'),
    poner_quien_lo_lleva: (r) => r.ponerQuienLoLleva('g1', 'u1'),
    sacar_del_grupo: (r) => r.sacarDelGrupo('mg1'),
    crear_evento: (r) =>
      r.crearEvento({ ...EVENTO, id: 'e1', iglesiaId: 'i1', grupoId: null, semanas: 4 }),
    cambiar_evento: (r) => r.cambiarEvento({ ...EVENTO, eventoId: 'e1', yLosSiguientes: true }),
    cancelar_evento: (r) => r.cancelarEvento('e1', false),
    quien_viene: (r) => r.quienViene('e1'),
    marcar_asistencia: (r) => r.marcarAsistencia({ eventoId: 'e1', usuarioId: 'u1', vino: true }),
    cuantos_vienen: (r) => r.cuantosVienen('i1'),
    guardar_sermon: (r) => r.guardarSermon(SERMON, true),
    retirar_sermon: (r) => r.retirarSermon('s1'),
    avisar_de_la_iglesia: (r) => r.avisarDeAbuso({ sobre: 'sermon', id: 's1', motivo: 'fraud' }),
  };

  // PostgREST busca la función por sus parámetros: con uno de más, o mal escrito, no existe.
  it.each(Object.entries(TODAS))('%s lleva sus parámetros', async (funcion, hacer) => {
    const { repositorio, pedidas } = montar({ cuerpo: [{ suggestion: 'otro' }] });
    await hacer(repositorio).catch(() => undefined);

    const firma = new RegExp(`create function public\\.${funcion}\\(([^)]*)\\)`).exec(MIGRACION);
    const parametros = [...(firma?.[1] ?? '').matchAll(/\b(p_\w+)/g)].map(([, uno]) => uno);
    expect(parametros.length).toBeGreaterThan(0);
    expect(pedidas[0]).toMatchObject({ metodo: 'POST', ruta: `/rpc/${funcion}` });
    expect(Object.keys(pedidas[0]?.cuerpo as object).sort()).toEqual(parametros.sort());
  });

  it('y no falta ninguna de las que se pueden llamar', () => {
    const permitidas = /foreach v_funcion in array array\[([^\]]*(?:text\[\][^\]]*)*)\] loop/
      .exec(MIGRACION)?.[1]
      ?.matchAll(/'(\w+)\(/g);
    // Encontrarla por su código es de quien busca, y está en `repositorioIglesia`.
    expect([...(permitidas ?? [])].map(([, una]) => una).sort()).toEqual(
      [...Object.keys(TODAS), 'iglesia_por_codigo'].sort(),
    );
  });

  it('los límites son los del servidor', () => {
    const cabe = (columna: string, largo: number, restriccion: string): void => {
      const trozo = MIGRACION.slice(MIGRACION.indexOf(`add constraint ${restriccion}`));
      expect(trozo.slice(0, 900)).toMatch(new RegExp(`length\\(${columna}\\) <= ${largo}\\b`));
    };
    cabe('name', LARGOS.nombreDeIglesia, 'churches_textos_caben');
    cabe('city', LARGOS.ciudad, 'churches_textos_caben');
    cabe('description', LARGOS.descripcionDeIglesia, 'churches_textos_caben');
    cabe('address', LARGOS.direccion, 'churches_textos_caben');
    cabe('contact_email', LARGOS.correo, 'churches_textos_caben');
    cabe('name', LARGOS.nombreDeGrupo, 'church_groups_textos_caben');
    cabe('description', LARGOS.descripcionDeGrupo, 'church_groups_textos_caben');
    cabe('title', LARGOS.tituloDeEvento, 'church_events_textos_caben');
    cabe('description', LARGOS.descripcionDeEvento, 'church_events_textos_caben');
    cabe('location', LARGOS.lugarDeEvento, 'church_events_textos_caben');
    cabe('title', LARGOS.tituloDeSermon, 'sermons_de_iglesia_validos');
    cabe('speaker_name', LARGOS.quienPredico, 'sermons_de_iglesia_validos');
    cabe('public_summary', LARGOS.resumenDeSermon, 'sermons_de_iglesia_validos');

    expect(MIGRACION).toContain(`length(p_direccion) <= ${LARGOS.web}`);
    expect(MIGRACION).toContain(`length(p_horario ->> 'lugar') <= ${LARGOS.lugarDeReunion}`);
    expect(MIGRACION).toContain(`jsonb_array_length(p_pasajes) > ${MAXIMO_DE_PASAJES}`);
    expect(MIGRACION).toContain(`not between 1 and ${LARGOS.pasaje}`);
    expect(MIGRACION).toContain(`p_semanas not between 1 and ${MAXIMO_DE_SEMANAS}`);
    expect(MIGRACION).toContain(`capacity <= ${MAXIMO_DE_PLAZAS}`);
    expect(MIGRACION).toContain(`interval '${DIAS_CON_LISTA} days'`);
    expect(MIGRACION).toContain(`count(*) >= ${MAXIMO_DE_IGLESIAS} from public.church_memberships`);
  });

  it('y las listas cerradas también', () => {
    const entre = (texto: string, desde: RegExp): string[] =>
      [...(desde.exec(texto)?.[1] ?? '').matchAll(/'(\w+)'/g)].map(([, uno]) => uno ?? '');
    expect(entre(sql('0001_extensiones_y_enums'), /church_role as enum \(([^)]*)\)/)).toEqual([
      ...ENCARGOS,
    ]);
    expect(entre(sql('0012_iglesia'), /group_type in \(([^)]*)\)/)).toEqual([...CLASES_DE_GRUPO]);
    expect(entre(sql('0013_sermones'), /publication_status in \(([^)]*)\)/)).toEqual([
      ...ESTADOS_DE_SERMON,
    ]);
    expect(entre(MIGRACION, /= \(content_type in \(([^)]*)\)\)/)).toEqual([...SOBRE_QUE_SE_AVISA]);
  });
});

describe('la iglesia', () => {
  const FILA = {
    id: 'i1',
    name: 'Iglesia de prueba',
    slug: 'la-paz',
    description: null,
    city: 'Quito',
    country_code: 'EC',
    timezone: 'America/Guayaquil',
    address: null,
    contact_email: 'hola@ejemplo.invalid',
    website_url: 'https://ejemplo.invalid',
  };

  it('se leen todos sus datos, y son los mismos que se mandan al cambiarla', async () => {
    const { repositorio, pedidas } = montar({ cuerpo: [FILA] });
    const ficha = await repositorio.iglesia('i1');
    expect(ficha).toEqual({ id: 'i1', codigo: 'la-paz', ...DATOS });

    if (ficha !== null) await repositorio.cambiar('i1', ficha);
    expect(pedidas[1]?.cuerpo).toEqual({
      p_iglesia: 'i1',
      p_nombre: 'Iglesia de prueba',
      p_ciudad: 'Quito',
      p_pais: 'EC',
      p_descripcion: null,
      p_zona: 'America/Guayaquil',
      p_direccion: null,
      p_correo: 'hola@ejemplo.invalid',
      p_web: 'https://ejemplo.invalid',
    });
  });

  it('se piden a la función que mira si se está dentro, con lo que ella contesta', async () => {
    const { repositorio, pedidas } = montar({ cuerpo: [FILA] });
    await repositorio.iglesia('i1');
    expect(pedidas).toEqual([
      { metodo: 'POST', ruta: '/rpc/ficha_de_iglesia', cuerpo: { p_iglesia: 'i1' } },
    ]);
    const devuelve = /ficha_de_iglesia\(p_iglesia uuid\)\nreturns table \(([^)]*)\)/.exec(
      A_PRUEBA,
    )?.[1];
    expect([...(devuelve ?? '').matchAll(/(\w+) (?:uuid|text)/g)].map(([, una]) => una)).toEqual(
      Object.keys(FILA),
    );
  });

  it('si ya no se está en ella, no hay ficha', async () => {
    expect(await montar({ cuerpo: [] }).repositorio.iglesia('i1')).toBeNull();
    const { repositorio } = montar({ estado: 404, cuerpo: { code: 'PT404' } });
    expect(await repositorio.iglesia('i1')).toBeNull();
  });

  it('con un servidor sin la migración 0042 se lee en la tabla', async () => {
    const { repositorio, pedidas } = montar(
      { estado: 404, cuerpo: { code: 'PGRST202' } },
      { cuerpo: [FILA] },
    );
    expect(await repositorio.iglesia('i1')).toMatchObject({ codigo: 'la-paz' });
    expect(pedidas[1]?.ruta).toMatch(/^\/churches\?id=eq\.i1&select=/);
  });

  it('si no se ha podido leer, no se da por salida de ella', async () => {
    const { repositorio } = montar({ estado: 503, cuerpo: null });
    await expect(repositorio.iglesia('i1')).rejects.toMatchObject({
      claveMensaje: 'errores.servidor',
    });
  });

  it('se crea', async () => {
    const { repositorio } = montar({ cuerpo: [{ id: 'i1', slug: 'la-paz', suggestion: null }] });
    expect(await repositorio.crear({ ...DATOS, codigo: 'La-Paz', miNombre: 'Ana' })).toEqual({
      cogido: false,
      id: 'i1',
      codigo: 'la-paz',
    });
  });

  it('con el código cogido se propone otro, al crearla y al cambiarlo', async () => {
    const cuerpo = [{ id: null, slug: null, suggestion: 'la-paz-2' }];
    const { repositorio } = montar({ cuerpo }, { cuerpo });
    const propuesto = { cogido: true, propuesta: 'la-paz-2' };
    expect(await repositorio.crear({ ...DATOS, codigo: 'la-paz', miNombre: 'Ana' })).toEqual(
      propuesto,
    );
    expect(await repositorio.cambiarCodigo('i1', 'la-paz')).toEqual(propuesto);
  });

  it.each([
    ['nada', []],
    ['algo que no se entiende', [{ id: null, slug: null, suggestion: null }]],
  ])('si contesta %s, no se da por creada', async (_que, cuerpo) => {
    await expect(
      montar({ cuerpo }).repositorio.crear({ ...DATOS, codigo: 'la-paz', miNombre: 'Ana' }),
    ).rejects.toMatchObject({ codigo: 'RESPUESTA_NO_ENTENDIDA' });
  });
});

describe('las personas', () => {
  const persona = (id: string, extra: object = {}) => ({
    id,
    user_id: `u-${id}`,
    role: 'member',
    display_name: null,
    joined_at: '2026-01-01T00:00:00+00:00',
    ...extra,
  });

  it('salen con su nombre y su encargo, y nada más', async () => {
    const { repositorio, pedidas } = montar({
      cuerpo: [persona('m1', { role: 'pastor', display_name: 'Pablo' })],
    });
    expect(await repositorio.personas('i1')).toEqual([
      {
        membresiaId: 'm1',
        usuarioId: 'u-m1',
        nombre: 'Pablo',
        encargo: 'pastor',
        desde: '2026-01-01T00:00:00+00:00',
      },
    ]);
    expect(pedidas[0]?.ruta).toContain('membership_status=eq.active');
    expect(pedidas[0]?.ruta).toContain('select=id,user_id,role,display_name,joined_at&');
  });

  it('en una iglesia grande salen todas, seguidas desde la última', async () => {
    const primeras = Array.from({ length: 1000 }, (_, i) => persona(`m${i}`));
    const { repositorio, pedidas } = montar({ cuerpo: primeras }, { cuerpo: [persona('otra')] });
    expect(await repositorio.personas('i1')).toHaveLength(1001);
    expect(pedidas[0]?.ruta).not.toContain('id=gt.');
    expect(pedidas[1]?.ruta).toContain('&id=gt.m999&order=id.asc&limit=1000');
  });

  it('un encargo que no se conoce no da ninguno', async () => {
    const { repositorio } = montar({ cuerpo: [persona('m1', { role: 'deacon' })] });
    expect((await repositorio.personas('i1'))[0]?.encargo).toBe('visitor');
  });
});

describe('los grupos', () => {
  const FILA = {
    id: 'g1',
    church_id: 'i1',
    name: 'Jóvenes',
    description: null,
    group_type: 'escuela',
    meeting_schedule: { dias: [2, 4], hora: '19:30', lugar: 'Salón' },
    leader_user_id: 'u1',
  };

  it('salen con cuándo se reúnen y quién los lleva', async () => {
    const { repositorio } = montar({ cuerpo: [FILA] });
    expect(await repositorio.grupos('i1')).toEqual([
      {
        id: 'g1',
        iglesiaId: 'i1',
        nombre: 'Jóvenes',
        clase: 'escuela',
        descripcion: null,
        horario: { dias: [2, 4], hora: '19:30', lugar: 'Salón' },
        quienLoLleva: 'u1',
      },
    ]);
  });

  it.each([null, {}, 'los martes', { dias: [9], hora: null, lugar: null }])(
    'un horario escrito a mano (%j) no quita el grupo de la lista',
    async (meeting_schedule) => {
      const { repositorio } = montar({ cuerpo: [{ ...FILA, meeting_schedule }] });
      expect((await repositorio.grupos('i1'))[0]).toMatchObject({ id: 'g1', horario: null });
    },
  );

  it.each([
    [
      { dias: [4, 2, 4], hora: '19:30', lugar: ' Salón ' },
      { dias: [2, 4], hora: '19:30', lugar: 'Salón' },
    ],
    [
      { dias: [], hora: null, lugar: 'Donde Ana' },
      { dias: [], hora: null, lugar: 'Donde Ana' },
    ],
    [{ dias: [], hora: null, lugar: '  ' }, null],
    [null, null],
  ])('el horario %j se manda como lo admite el servidor', async (horario, mandado) => {
    const { repositorio, pedidas } = montar();
    await repositorio.cambiarGrupo({
      grupoId: 'g1',
      nombre: 'Jóvenes',
      clase: 'escuela',
      descripcion: null,
      horario,
    });
    expect(pedidas[0]?.cuerpo).toMatchObject({ p_horario: mandado });
  });

  it('se distingue a quien espera y a quien lo lleva', async () => {
    const { repositorio, pedidas } = montar({
      cuerpo: [
        { id: 'a', user_id: 'u1', role: 'leader', status: 'active' },
        { id: 'b', user_id: 'u2', role: 'member', status: 'pending' },
      ],
    });
    expect(await repositorio.personasDelGrupo('g1')).toEqual([
      { membresiaId: 'a', usuarioId: 'u1', loLleva: true, espera: false },
      { membresiaId: 'b', usuarioId: 'u2', loLleva: false, espera: true },
    ]);
    expect(pedidas[0]?.ruta).toContain('status=in.(pending,active)');
  });
});

describe('los eventos', () => {
  const fila = (id: string, extra: object = {}) => ({
    id,
    church_id: 'i1',
    group_id: null,
    series_id: null,
    title: 'Estudio',
    description: null,
    location: 'Salón',
    starts_at: '2027-01-05T19:30:00.000Z',
    ends_at: null,
    capacity: 12,
    registration_required: true,
    status: 'scheduled',
    ...extra,
  });

  it('salen de antes a después, y si no caben todos faltan los antiguos', async () => {
    const { repositorio, pedidas } = montar({
      cuerpo: [fila('e2', { status: 'cancelled', series_id: 'e1', group_id: 'g1' }), fila('e1')],
    });
    const base = { ...EVENTO, iglesiaId: 'i1' };
    expect(await repositorio.eventos('i1')).toEqual([
      { ...base, id: 'e1', grupoId: null, serieId: null, cancelado: false },
      { ...base, id: 'e2', grupoId: 'g1', serieId: 'e1', cancelado: true },
    ]);
    expect(pedidas[0]?.ruta).toContain('order=starts_at.desc,id.desc&limit=1000');
  });

  it('quién viene, y cuántos', async () => {
    const { repositorio } = montar(
      { cuerpo: [{ user_id: 'u1', display_name: 'Marta', attended: true }] },
      { cuerpo: [{ event_id: 'e1', registered: 8, attended: 5 }] },
    );
    expect(await repositorio.quienViene('e1')).toEqual([
      { usuarioId: 'u1', nombre: 'Marta', vino: true },
    ]);
    expect(await repositorio.cuantosVienen('i1')).toEqual([
      { eventoId: 'e1', apuntadas: 8, vinieron: 5 },
    ]);
  });
});

describe('los sermones', () => {
  it('quien lidera los ve todos, y lo que se lee es lo que se guarda', async () => {
    const { repositorio, pedidas } = montar({
      cuerpo: [
        {
          id: 's1',
          church_id: 'i1',
          title: 'El buen samaritano',
          speaker_name: null,
          sermon_date: '2026-12-27',
          bible_references: ['Lucas 10:25-37'],
          public_summary: null,
          video_url: null,
          audio_path: null,
          publication_status: 'archived',
        },
      ],
    });
    expect(await repositorio.sermones('i1')).toEqual([{ ...SERMON, estado: 'archived' }]);
    expect(pedidas[0]?.ruta).not.toContain('publication_status=eq');
  });
});

describe('si el servidor ya sabe organizar', () => {
  it('se pregunta sin cambiar nada, y con un código que no es de nadie', async () => {
    const { repositorio, pedidas } = montar({ cuerpo: [] });
    expect(await repositorio.disponible()).toBe(true);
    expect(pedidas).toEqual([
      { metodo: 'POST', ruta: '/rpc/iglesia_por_codigo', cuerpo: { p_codigo: '' } },
    ]);
  });

  it('sin la migración 0039 se dice que no, y sin red no se dice nada', async () => {
    const { repositorio } = montar(
      { estado: 404, cuerpo: { code: 'PGRST202' } },
      { estado: 503, cuerpo: null },
    );
    expect(await repositorio.disponible()).toBe(false);
    await expect(repositorio.disponible()).rejects.toMatchObject({
      claveMensaje: 'errores.servidor',
    });
  });
});

describe('lo que no sale', () => {
  const enPalabras = (clave: string): unknown =>
    clave
      .split('.')
      .reduce<unknown>((nodo, parte) => (nodo as Record<string, unknown> | undefined)?.[parte], es);

  it.each([
    [403, '42501', 'noTeToca'],
    [403, 'PT403', 'suspendido'],
    [404, 'PT404', 'noEsta'],
    [409, 'PT409', 'faltaQuienAdministre'],
    [410, 'PT410', 'yaNo'],
    [413, 'PT413', 'noCabeMas'],
    [422, 'PT422', 'yaAdministras'],
    [429, 'PT429', 'demasiadasHoy'],
    [400, '22023', 'noVale'],
    [400, '23514', 'noVale'],
    [404, 'PGRST202', 'noDisponible'],
    [400, '42703', 'noDisponible'],
  ])('un %d con %s se dice con palabras', async (estado, code, fallo) => {
    const { repositorio } = montar({ estado, cuerpo: { code, message: 'interno', details: 'x' } });
    const error: unknown = await repositorio.cerrar('i1').catch((causa: unknown) => causa);

    expect(error).toBeInstanceOf(ErrorApp);
    expect(falloDeOrganizar(error)).toBe(fallo);
    if (!(error instanceof ErrorApp)) return;
    expect(typeof enPalabras(error.claveMensaje)).toBe('string');
    expect(error.puedeReintentarse).toBe(false);
    // Lo que diga el servidor por dentro no se guarda (invariante 2).
    expect(JSON.stringify(error.aRegistroSeguro())).not.toContain('interno');
  });

  // Cada código que lanza la migración tiene que poder decirse.
  it('no hay ningún código del servidor sin su mensaje', () => {
    const lanzados = new Set([...MIGRACION.matchAll(/errcode = '(\w+)'/g)].map(([, uno]) => uno));
    expect(lanzados.size).toBeGreaterThan(5);
    for (const codigoPostgrest of lanzados) {
      const error = new ErrorApp({
        codigo: 'REST_400',
        categoria: 'servidor',
        claveMensaje: 'errores.servidor',
        puedeReintentarse: false,
        contexto: { codigoPostgrest: codigoPostgrest ?? '' },
      });
      expect([codigoPostgrest, falloDeOrganizar(error)]).not.toEqual([codigoPostgrest, null]);
    }
  });

  it('un teléfono retirado, o el servidor caído, se dicen como siempre', async () => {
    const { repositorio } = montar(
      { estado: 401, cuerpo: { code: 'PT401' } },
      { estado: 503, cuerpo: null },
    );
    await expect(repositorio.cerrar('i1')).rejects.toMatchObject({
      claveMensaje: 'errores.autenticacion',
    });
    const caido: unknown = await repositorio.cerrar('i1').catch((causa: unknown) => causa);
    expect(caido).toMatchObject({ claveMensaje: 'errores.servidor', puedeReintentarse: true });
    expect(falloDeOrganizar(caido)).toBeNull();
    expect(falloDeOrganizar(new Error('otra cosa'))).toBeNull();
  });

  it('una lista que no se entiende es un fallo, y no una lista vacía', async () => {
    const { repositorio } = montar({ cuerpo: [{ id: 'g1' }] });
    await expect(repositorio.grupos('i1')).rejects.toMatchObject({
      codigo: 'RESPUESTA_NO_ENTENDIDA',
    });
  });
});

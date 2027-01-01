// La lectura en grupo: qué se le pide al servidor y cómo se entiende lo que contesta.
//
// Quién puede ver o hacer cada cosa lo prueba la base de datos (`supabase/tests/27_*.sql` y
// `49_*.sql`).
import { readFileSync } from 'node:fs';

import { ErrorApp } from '@shared/errores/erroresApp';

import {
  ALCANCES_DE_LECTURA,
  ANIMOS,
  MAXIMO_DE_DESCANSOS,
  MAXIMO_DE_FICHAS,
  MAXIMO_DE_LECTURAS_ORGANIZADAS,
  MAXIMO_DE_PARTICIPANTES,
  crearRepositorioLecturaEnGrupo,
  falloDeLectura,
} from '../repositorioLecturaEnGrupo';
import { crearClienteRest } from '../rest';

const LECTURA = '27000000-0000-4000-8000-000000000101';
const YO = '27000000-0000-4000-8000-000000000001';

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
  const repositorio = crearRepositorioLecturaEnGrupo(
    crearClienteRest({
      transporte,
      proveerToken: async () => 'token-de-prueba',
      url: 'https://ejemplo.supabase.co',
      claveAnonima: 'anonima',
    }),
  );
  return { repositorio, pedidas };
}

/** Como sale de `lecturas_en_grupo()`. */
const FILA = {
  id: LECTURA,
  church_id: 'iglesia-1',
  group_id: null,
  audience: 'invited',
  organizer_user_id: YO,
  title: 'Los evangelios',
  readings: ['MAT 1-2', 'MRK 1|PSA 1'],
  starts_on: '2027-01-04',
  weekdays: [1, 2, 3, 4, 5],
  pauses: [{ desde: '2027-03-22', hasta: '2027-03-28' }],
  status: 'active',
  created_at: '2026-12-30T10:00:00+00:00',
  finished_at: null,
  join_code: 'ABCD2345',
  people: 3,
  participates: true,
  shares_progress: false,
  can_remove: true,
};
const FICHA = {
  id: LECTURA,
  iglesiaId: 'iglesia-1',
  grupoId: null,
  alcance: 'invited',
  organizadorId: YO,
  titulo: 'Los evangelios',
  lecturas: ['MAT 1-2', 'MRK 1|PSA 1'],
  empieza: '2027-01-04',
  dias: [1, 2, 3, 4, 5],
  descansos: [{ desde: '2027-03-22', hasta: '2027-03-28' }],
  cerrada: false,
  terminadaEn: null,
  creadaEn: '2026-12-30T10:00:00+00:00',
  codigo: 'ABCD2345',
  personas: 3,
  participo: true,
  comparto: false,
  puedoRetirarla: true,
  // Lo que se lee de un servidor que todavía no tiene la 0049.
  guia: null,
  objetivos: null,
};

describe('encontrarla', () => {
  it('la lista trae la ficha entera de cada una', async () => {
    const terminadaEn = '2027-02-01T19:00:00+00:00';
    const { repositorio, pedidas } = montar({
      cuerpo: [FILA, { ...FILA, status: 'finished', finished_at: terminadaEn }],
    });

    await expect(repositorio.lecturas()).resolves.toEqual([
      FICHA,
      { ...FICHA, cerrada: true, terminadaEn },
    ]);
    expect(pedidas).toEqual([{ metodo: 'POST', ruta: '/rpc/lecturas_en_grupo', cuerpo: {} }]);
  });

  it('con la 0049 dice qué plan es y qué objetivos ha puesto quien organiza', async () => {
    const goals = [{ id: 'o2', week: 2, goal: 'Orar por alguien del grupo' }];
    const { repositorio } = montar({
      cuerpo: [
        { ...FILA, guide_number: 19, goals },
        { ...FILA, guide_number: null, goals: [] },
      ],
    });

    await expect(repositorio.lecturas()).resolves.toEqual([
      {
        ...FICHA,
        guia: 19,
        objetivos: [{ id: 'o2', semana: 2, texto: 'Orar por alguien del grupo' }],
      },
      // Vacío no es lo mismo que no saber: aquí sí se pueden poner.
      { ...FICHA, objetivos: [] },
    ]);
  });

  it('un código lleva a su lectura', async () => {
    const { repositorio, pedidas } = montar({
      cuerpo: [{ belongs: true, church_name: 'Betania', church_slug: 'betania', ...FILA }],
    });

    await expect(repositorio.porCodigo('abcd 2345')).resolves.toEqual({
      clase: 'encontrada',
      iglesia: 'Betania',
      // Con iglesia, los nombres son los de ella.
      organiza: null,
      ficha: FICHA,
    });
    expect(pedidas[0]?.cuerpo).toEqual({ p_codigo: 'abcd 2345' });
  });

  it('el de otra iglesia dice cuál es y nada más', async () => {
    const vacia = Object.fromEntries(Object.keys(FILA).map((columna) => [columna, null]));
    const { repositorio } = montar({
      cuerpo: [{ ...vacia, belongs: false, church_name: 'Betania', church_slug: 'betania' }],
    });

    await expect(repositorio.porCodigo('ABCD2345')).resolves.toEqual({
      clase: 'otraIglesia',
      iglesia: 'Betania',
      codigoDeIglesia: 'betania',
    });
  });

  it('las que no son de una iglesia se piden aparte, con el nombre de quien la organiza', async () => {
    const suya = { ...FILA, church_id: null, organizer_name: 'Luis', guide_number: 32 };
    const { repositorio, pedidas } = montar({ cuerpo: [suya] });

    await expect(repositorio.lecturasSinIglesia()).resolves.toEqual([
      { ficha: { ...FICHA, iglesiaId: null, guia: 32 }, organiza: 'Luis' },
    ]);
    expect(pedidas).toEqual([{ metodo: 'POST', ruta: '/rpc/lecturas_sin_iglesia', cuerpo: {} }]);
  });

  it('un código de una sin iglesia lleva a ella, y dice quién invita', async () => {
    const { repositorio } = montar({
      cuerpo: [
        {
          belongs: true,
          church_name: null,
          church_slug: null,
          ...FILA,
          church_id: null,
          organizer_name: 'Luis',
        },
      ],
    });

    await expect(repositorio.porCodigo('ABCD2345')).resolves.toEqual({
      clase: 'encontrada',
      iglesia: null,
      organiza: 'Luis',
      ficha: { ...FICHA, iglesiaId: null },
    });
  });

  it('el que no existe no es un error', async () => {
    const { repositorio } = montar({ cuerpo: [] });

    await expect(repositorio.porCodigo('ZZZZ9999')).resolves.toEqual({ clase: 'noExiste' });
  });
});

describe('proponer, entrar y salir', () => {
  const NUEVA = {
    id: LECTURA,
    titulo: 'Los evangelios',
    lecturas: ['MAT 1-2'],
    empieza: '2027-01-04',
    dias: [1, 2],
    comparto: true,
  };

  it('con invitación se dice en qué iglesia, y vuelve el código', async () => {
    const { repositorio, pedidas } = montar({ cuerpo: [{ id: LECTURA, join_code: 'ABCD2345' }] });

    await expect(
      repositorio.crear({ ...NUEVA, donde: { alcance: 'invited', iglesiaId: 'iglesia-1' } }),
    ).resolves.toEqual({ codigo: 'ABCD2345' });
    expect(pedidas).toEqual([
      {
        metodo: 'POST',
        ruta: '/rpc/crear_lectura_en_grupo',
        cuerpo: {
          p_id: LECTURA,
          p_alcance: 'invited',
          p_iglesia: 'iglesia-1',
          p_grupo: null,
          p_titulo: 'Los evangelios',
          p_lecturas: ['MAT 1-2'],
          p_empieza: '2027-01-04',
          p_dias: [1, 2],
          p_comparto: true,
        },
      },
    ]);
  });

  it('de un plan guiado se manda además su número, y solo entonces', async () => {
    const { repositorio, pedidas } = montar(
      { cuerpo: [{ id: LECTURA, join_code: null }] },
      { cuerpo: [{ id: LECTURA, join_code: null }] },
    );
    const donde = { alcance: 'group', grupoId: 'grupo-1' } as const;

    await repositorio.crear({ ...NUEVA, donde, guia: 19 });
    await repositorio.crear({ ...NUEVA, donde, guia: null });

    expect(pedidas[0]?.cuerpo).toMatchObject({ p_lecturas: ['MAT 1-2'], p_guia: 19 });
    // Con él, un servidor sin la 0049 no encontraría la función.
    expect(pedidas[1]?.cuerpo).not.toHaveProperty('p_guia');
  });

  it('sin iglesia va cómo quiere que la vean quien la propone, y solo entonces', async () => {
    const { repositorio, pedidas } = montar({ cuerpo: [{ id: LECTURA, join_code: 'ABCD2345' }] });

    await expect(
      repositorio.crear({
        ...NUEVA,
        donde: { alcance: 'invited', iglesiaId: null, nombre: 'Luis' },
        guia: 32,
      }),
    ).resolves.toEqual({ codigo: 'ABCD2345' });
    expect(pedidas[0]?.cuerpo).toMatchObject({
      p_alcance: 'invited',
      p_iglesia: null,
      p_grupo: null,
      p_guia: 32,
      p_nombre: 'Luis',
    });
  });

  it('en un grupo se dice el grupo: de qué iglesia es lo sabe el servidor', async () => {
    const { repositorio, pedidas } = montar({ cuerpo: [{ id: LECTURA, join_code: null }] });

    await expect(
      repositorio.crear({ ...NUEVA, donde: { alcance: 'group', grupoId: 'grupo-1' } }),
    ).resolves.toEqual({ codigo: null });
    expect(pedidas[0]?.cuerpo).toMatchObject({ p_iglesia: null, p_grupo: 'grupo-1' });
  });

  it.each([
    [
      'unirse',
      '/rpc/unirse_a_lectura',
      { p_lectura: LECTURA, p_codigo: null, p_comparto: false },
      (r) => r.unirse({ lecturaId: LECTURA, codigo: null, comparto: false }),
    ],
    [
      'unirse con un nombre, donde no hay iglesia que lo diga',
      '/rpc/unirse_a_lectura',
      { p_lectura: LECTURA, p_codigo: 'ABCD2345', p_comparto: true, p_nombre: 'Ana' },
      (r) => r.unirse({ lecturaId: LECTURA, codigo: 'ABCD2345', comparto: true, nombre: 'Ana' }),
    ],
    [
      'cambiar cómo me ven',
      '/rpc/ponerme_nombre_en_lectura',
      { p_lectura: LECTURA, p_nombre: 'Anita' },
      (r) => r.ponermeNombre({ lecturaId: LECTURA, nombre: 'Anita' }),
    ],
    [
      'sacar a alguien',
      '/rpc/sacar_de_lectura',
      { p_lectura: LECTURA, p_persona: 'ana' },
      (r) => r.sacar({ lecturaId: LECTURA, personaId: 'ana' }),
    ],
    ['salir', '/rpc/salir_de_lectura', { p_lectura: LECTURA }, (r) => r.salir(LECTURA)],
    [
      'compartir el avance',
      '/rpc/compartir_mi_avance',
      { p_lectura: LECTURA, p_comparto: true },
      (r) => r.compartirAvance({ lecturaId: LECTURA, comparto: true }),
    ],
    [
      'desmarcar',
      '/rpc/desmarcar_lectura',
      { p_lectura: LECTURA, p_numero: 4 },
      (r) => r.desmarcar({ lecturaId: LECTURA, numero: 4 }),
    ],
    [
      'poner un descanso',
      '/rpc/poner_descanso',
      { p_lectura: LECTURA, p_desde: '2027-03-22', p_hasta: '2027-03-28' },
      (r) => r.ponerDescanso({ lecturaId: LECTURA, desde: '2027-03-22', hasta: '2027-03-28' }),
    ],
    [
      'quitar un descanso',
      '/rpc/quitar_descanso',
      { p_lectura: LECTURA, p_desde: '2027-03-22' },
      (r) => r.quitarDescanso({ lecturaId: LECTURA, desde: '2027-03-22' }),
    ],
    [
      'cambiar el título',
      '/rpc/renombrar_lectura',
      { p_lectura: LECTURA, p_titulo: 'Marcos' },
      (r) => r.renombrar({ lecturaId: LECTURA, titulo: 'Marcos' }),
    ],
    ['terminar', '/rpc/terminar_lectura', { p_lectura: LECTURA }, (r) => r.terminar(LECTURA)],
    ['retirar', '/rpc/retirar_lectura', { p_lectura: LECTURA }, (r) => r.retirar(LECTURA)],
    [
      'retirar un pensamiento',
      '/rpc/retirar_pensamiento',
      { p_lectura: LECTURA, p_numero: 4 },
      (r) => r.retirarPensamiento({ lecturaId: LECTURA, numero: 4 }),
    ],
    [
      'quitar uno de la lista',
      '/rpc/quitar_pensamiento_de_mi_lista',
      { p_pensamiento: 'p1' },
      (r) => r.quitarPensamientoDeMiLista('p1'),
    ],
    [
      'dejar de recibir de alguien',
      '/rpc/dejar_de_recibir_de_lectura',
      { p_lectura: LECTURA, p_persona: 'ana' },
      (r) => r.dejarDeRecibirDe({ lecturaId: LECTURA, personaId: 'ana' }),
    ],
    [
      'avisar',
      '/rpc/avisar_de_lectura',
      { p_lectura: LECTURA, p_motivo: 'hate', p_dejar_de_recibir: true, p_pensamiento: null },
      (r) =>
        r.avisar({ lecturaId: LECTURA, pensamientoId: null, motivo: 'hate', dejarDeRecibir: true }),
    ],
    [
      'poner un objetivo',
      '/rpc/poner_objetivo',
      { p_lectura: LECTURA, p_semana: 2, p_texto: 'Orar juntos' },
      (r) => r.ponerObjetivo({ lecturaId: LECTURA, semana: 2, texto: 'Orar juntos' }),
    ],
    [
      'dejar el del plan',
      '/rpc/poner_objetivo',
      { p_lectura: LECTURA, p_semana: 2, p_texto: null },
      (r) => r.ponerObjetivo({ lecturaId: LECTURA, semana: 2, texto: null }),
    ],
    [
      'decir los que he cumplido',
      '/rpc/marcar_objetivos',
      { p_lectura: LECTURA, p_semanas: [1, 3] },
      (r) => r.marcarObjetivos({ lecturaId: LECTURA, semanas: [1, 3] }),
    ],
    [
      'dejar de decirlo',
      '/rpc/desmarcar_objetivo',
      { p_lectura: LECTURA, p_semana: 3 },
      (r) => r.desmarcarObjetivo({ lecturaId: LECTURA, semana: 3 }),
    ],
    [
      'avisar de un objetivo',
      '/rpc/avisar_de_objetivo',
      { p_objetivo: 'o2', p_motivo: 'hate' },
      (r) => r.avisarDeObjetivo({ objetivoId: 'o2', motivo: 'hate' }),
    ],
  ] satisfies [
    string,
    string,
    unknown,
    (r: ReturnType<typeof crearRepositorioLecturaEnGrupo>) => Promise<void>,
  ][])('%s', async (_que, ruta, cuerpo, hacer) => {
    const { repositorio, pedidas } = montar();

    await hacer(repositorio);

    expect(pedidas).toEqual([{ metodo: 'POST', ruta, cuerpo }]);
  });
});

describe('quién participa y quién la ha leído', () => {
  it('se pide de una lectura, y nunca a quien no lo comparte', async () => {
    const { repositorio, pedidas } = montar({
      cuerpo: [{ user_id: 'ana', joined_at: '2026-12-30T10:00:00+00:00' }],
    });

    await expect(repositorio.participantes(LECTURA)).resolves.toEqual([
      { usuarioId: 'ana', desde: '2026-12-30T10:00:00+00:00', nombre: null },
    ]);
    expect(pedidas[0]?.ruta).toContain(`reading_id=eq.${LECTURA}&select=user_id,joined_at&`);
  });

  it('el nombre que eligieron se pide solo donde lo hay: sin la 0050 esa columna no está', async () => {
    const { repositorio, pedidas } = montar({
      cuerpo: [{ user_id: 'ana', joined_at: '2026-12-30T10:00:00+00:00', display_name: 'Anita' }],
    });

    await expect(repositorio.participantes(LECTURA, true)).resolves.toMatchObject([
      { usuarioId: 'ana', nombre: 'Anita' },
    ]);
    expect(pedidas[0]?.ruta).toContain('&select=user_id,joined_at,display_name&');
  });

  it('un ánimo de una versión más nueva no esconde que la ha leído', async () => {
    const marca = { user_id: 'ana', reading_number: 3, read_on: '2027-01-06' };
    const { repositorio, pedidas } = montar({
      cuerpo: [
        { ...marca, cheer: 'amen' },
        { ...marca, user_id: 'luis', cheer: 'otro' },
        { ...marca, user_id: 'eva', cheer: null },
      ],
    });

    await expect(repositorio.quienHaLeido({ lecturaId: LECTURA, numero: 3 })).resolves.toEqual([
      { usuarioId: 'ana', numero: 3, leida: '2027-01-06', animo: 'amen' },
      { usuarioId: 'luis', numero: 3, leida: '2027-01-06', animo: null },
      { usuarioId: 'eva', numero: 3, leida: '2027-01-06', animo: null },
    ]);
    expect(pedidas[0]?.ruta).toContain(`reading_id=eq.${LECTURA}&reading_number=eq.3&`);
  });

  it('de un objetivo se sabe quién ha dicho que lo cumplió, y cuáles he dicho yo', async () => {
    const { repositorio, pedidas } = montar(
      { cuerpo: [{ user_id: 'ana' }, { user_id: 'luis' }] },
      { cuerpo: [{ week: 1 }, { week: 3 }] },
    );

    await expect(repositorio.quienHaCumplido({ lecturaId: LECTURA, semana: 2 })).resolves.toEqual([
      'ana',
      'luis',
    ]);
    await expect(repositorio.misObjetivos({ lecturaId: LECTURA, usuarioId: YO })).resolves.toEqual([
      1, 3,
    ]);

    expect(pedidas[0]?.ruta).toContain(`reading_id=eq.${LECTURA}&week=eq.2&`);
    expect(pedidas[1]?.ruta).toContain(`reading_id=eq.${LECTURA}&user_id=eq.${YO}&`);
  });

  it('las mías se traen todas, aunque no quepan de una vez', async () => {
    const marcas = (desde: number, cuantas: number) =>
      Array.from({ length: cuantas }, (_, i) => ({
        user_id: YO,
        reading_number: desde + i,
        read_on: '2027-01-06',
        cheer: null,
      }));
    const { repositorio, pedidas } = montar(
      { cuerpo: marcas(1, 1000) },
      { cuerpo: marcas(1001, 189) },
    );

    const mias = await repositorio.misMarcas({ lecturaId: LECTURA, usuarioId: YO });

    expect(mias).toHaveLength(1189);
    expect(mias.at(-1)?.numero).toBe(1189);
    expect(pedidas.map(({ ruta }) => /limit.*/.exec(ruta)?.[0])).toEqual([
      'limit=1000&offset=0',
      'limit=1000&offset=1000',
    ]);
    expect(pedidas.every(({ ruta }) => ruta.includes(`user_id=eq.${YO}`))).toBe(true);
  });

  it('al apuntar varias, no decir el ánimo no es quitarlo', async () => {
    const { repositorio, pedidas } = montar();

    await repositorio.marcar({
      lecturaId: LECTURA,
      marcas: [
        { numero: 1, leida: '2027-01-04' },
        { numero: 2, leida: '2027-01-05', animo: null },
        { numero: 3, leida: '2027-01-06', animo: 'amen' },
      ],
    });

    expect(pedidas[0]?.cuerpo).toEqual({
      p_lectura: LECTURA,
      p_marcas: [
        { numero: 1, leida: '2027-01-04' },
        { numero: 2, leida: '2027-01-05', animo: null },
        { numero: 3, leida: '2027-01-06', animo: 'amen' },
      ],
    });
  });
});

describe('lo que me llevo', () => {
  it('va una copia sellada por persona, todas a la vez, y dice a cuántas llega', async () => {
    const { repositorio, pedidas } = montar({ cuerpo: [{ sent: 1 }] });
    const copia = { cargaCifrada: 'sellado', efimeraPublica: 'ef', nonce: 'n' };

    await expect(
      repositorio.enviarPensamiento({
        lecturaId: LECTURA,
        numero: 3,
        copias: [
          { destinatarioId: YO, ...copia },
          { destinatarioId: 'ana', ...copia },
        ],
      }),
    ).resolves.toBe(1);
    expect(pedidas).toEqual([
      {
        metodo: 'POST',
        ruta: '/rpc/enviar_pensamiento',
        cuerpo: {
          p_lectura: LECTURA,
          p_numero: 3,
          p_copias: [
            { para: YO, carga: 'sellado', efimera: 'ef', nonce: 'n' },
            { para: 'ana', carga: 'sellado', efimera: 'ef', nonce: 'n' },
          ],
        },
      },
    ]);
  });

  it('quien no tiene clave sale, para poder decir que no le llegará', async () => {
    const { repositorio } = montar({
      cuerpo: [
        { user_id: YO, public_key: 'clave' },
        { user_id: 'ana', public_key: null },
      ],
    });

    await expect(repositorio.destinatarios(LECTURA)).resolves.toEqual([
      { usuarioId: YO, publicaBase64: 'clave' },
      { usuarioId: 'ana', publicaBase64: null },
    ]);
  });

  it('los de una lectura llegan cerrados y con quién los escribió', async () => {
    const { repositorio, pedidas } = montar({
      cuerpo: [
        {
          id: 'p1',
          author_user_id: 'ana',
          encrypted_shared_payload: 'sellado',
          encrypted_content_key: 'ef',
          nonce: 'n',
          created_at: '2027-01-06T10:00:00+00:00',
        },
      ],
    });

    await expect(repositorio.pensamientos({ lecturaId: LECTURA, numero: 3 })).resolves.toEqual([
      {
        id: 'p1',
        autorId: 'ana',
        copia: { cargaCifrada: 'sellado', efimeraPublica: 'ef', nonce: 'n' },
        enviadoEn: '2027-01-06T10:00:00+00:00',
      },
    ]);
    expect(pedidas[0]?.ruta).toContain(`reading_id=eq.${LECTURA}&reading_number=eq.3&`);
  });
});

describe('cuando no puede ser', () => {
  it.each([
    [403, 'PT403', 'suspendido'],
    [403, '42501', 'noTeToca'],
    [404, 'PT404', 'noEsta'],
    [409, 'PT409', 'noCabe'],
    [410, 'PT410', 'cerrada'],
    [412, 'PT412', 'noComparto'],
    [425, 'PT425', 'aunNoLlega'],
    [429, 'PT429', 'demasiadas'],
    [404, 'PGRST202', 'noDisponible'],
    [404, 'PGRST205', 'noDisponible'],
    [401, 'PT401', null],
    [500, 'XX000', null],
  ])('un %i con %s es «%s»', async (estado, code, fallo) => {
    const { repositorio } = montar({ estado, cuerpo: { code } });

    const causa: unknown = await repositorio.lecturas().catch((error: unknown) => error);

    expect(causa).toBeInstanceOf(ErrorApp);
    expect(falloDeLectura(causa)).toBe(fallo);
  });

  it('lo que no es una respuesta del servidor no se confunde con una', () => {
    expect(falloDeLectura(new Error('PT404'))).toBeNull();
    expect(falloDeLectura(undefined)).toBeNull();
  });

  it.each([
    ['le falta algo', { ...FILA, title: undefined }],
    ['trae un alcance que no existe', { ...FILA, audience: 'todos' }],
    ['trae una fecha que no lo es', { ...FILA, starts_on: '2027-02-30' }],
  ])('una ficha a la que %s es un fallo, y no una lista vacía', async (_que, fila) => {
    const { repositorio } = montar({ cuerpo: [fila] });

    const causa: unknown = await repositorio.lecturas().catch((error: unknown) => error);

    expect(causa).toMatchObject({ codigo: 'RESPUESTA_NO_ENTENDIDA', categoria: 'servidor' });
    // Ni dentro del error queda lo que decía.
    expect(JSON.stringify(causa) + String((causa as Error).cause)).not.toContain('evangelios');
  });
});

it('los topes y las listas cerradas son los de la base de datos', () => {
  const sql = readFileSync('supabase/migrations/0038_lectura_en_grupo.sql', 'utf8');
  const lista = (valores: readonly string[]): string =>
    `in (${valores.map((valor) => `'${valor}'`).join(', ')})`;

  expect(sql).toContain(`cheer ${lista(ANIMOS)}`);
  expect(sql).toContain(`audience ${lista(ALCANCES_DE_LECTURA)}`);
  expect(sql).toContain(`c_participantes constant integer := ${MAXIMO_DE_PARTICIPANTES};`);
  expect(sql).toContain(`jsonb_array_length(pauses) <= ${MAXIMO_DE_DESCANSOS}`);
  expect(sql).toContain(`limit ${MAXIMO_DE_FICHAS}`);
  expect(sql).toContain(`count(*) >= ${MAXIMO_DE_LECTURAS_ORGANIZADAS} from`);
});

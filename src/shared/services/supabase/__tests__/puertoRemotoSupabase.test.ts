// El puerto traduce entre el motor de sincronización y PostgREST. Lo que se
// comprueba aquí es la forma exacta de cada petición, que es lo que las
// pruebas contra el proyecto real no pueden ver: si un `update` sale sin el
// filtro `version=eq.N`, el servidor lo acepta encantado y pisa el trabajo de
// otro dispositivo sin que nadie lo note.
import { esErrorApp } from '@shared/errores/erroresApp';
import type { CambioSaliente } from '@shared/services/sync/puertoRemoto';

import { crearPuertoRemotoSupabase } from '../puertoRemotoSupabase';

const USUARIO = '11111111-1111-4111-8111-111111111111';
const ENTIDAD = '22222222-2222-4222-8222-222222222222';

interface PeticionRegistrada {
  readonly url: string;
  readonly metodo: string;
  readonly cuerpo: Record<string, unknown> | null;
  readonly cabeceras: Record<string, string>;
}

interface RespuestaPreparada {
  readonly estado: number;
  readonly cuerpo: unknown;
}

/** Antes de bajar nada se pregunta hasta dónde: lo último que consta en estas dos. */
const preguntaElTope = (url: string): boolean => /[?&]order=revision\.desc&limit=1$/.test(url);
const TOPE = 1000;
const conTope = (tope: number): Response =>
  ({ status: 200, text: async () => JSON.stringify([{ revision: tope }]) }) as Response;

function crearTransporte(respuestas: RespuestaPreparada[], tope = TOPE) {
  const peticiones: PeticionRegistrada[] = [];

  const transporte = (async (url: string | URL | Request, init?: RequestInit) => {
    if (preguntaElTope(String(url))) return conTope(tope);
    const cabeceras = (init?.headers ?? {}) as Record<string, string>;
    peticiones.push({
      url: String(url),
      metodo: init?.method ?? 'GET',
      cuerpo: typeof init?.body === 'string' ? JSON.parse(init.body) : null,
      cabeceras,
    });

    const siguiente = respuestas.shift();
    if (siguiente === undefined) {
      // La descarga consulta todas las tablas registradas. Las que la prueba
      // no prepara responden vacío; cualquier otra petición sin respuesta sí
      // es un error, para que un envío inesperado no pase desapercibido.
      if (/[?&](sync_)?revision=gt\./.test(String(url))) {
        return { status: 200, text: async () => '[]' } as Response;
      }
      throw new Error(`Petición inesperada: ${init?.method} ${String(url)}`);
    }
    return {
      status: siguiente.estado,
      text: async () => JSON.stringify(siguiente.cuerpo),
    } as Response;
  }) as unknown as typeof fetch;

  return { transporte, peticiones };
}

function crearPuerto(
  respuestas: RespuestaPreparada[],
  token: string | null = 'token-de-prueba',
  tope = TOPE,
) {
  const { transporte, peticiones } = crearTransporte(respuestas, tope);
  const puerto = crearPuertoRemotoSupabase({
    transporte,
    proveerToken: async () => token,
    url: 'https://proyecto.supabase.co',
    claveAnonima: 'clave-publicable',
    usuarioId: USUARIO,
    ahora: () => '2026-08-02T10:00:00.000Z',
  });
  return { puerto, peticiones };
}

const sobre = {
  encryptedPayload: 'criptograma',
  encryptionVersion: 1,
  keyId: '33333333-3333-4333-8333-333333333333',
  nonce: 'nonce',
  contentHash: 'hash-del-contenido',
};

const cambio = (parciales: Partial<CambioSaliente> = {}): CambioSaliente => ({
  id: ENTIDAD,
  tipoEntidad: 'journal_entries',
  operacion: 'update',
  sobre,
  metadatos: { entry_type: 'gratitude', entry_date: '2026-08-02', is_favorite: false },
  versionBase: 3,
  revisionBase: 12,
  dispositivoId: '44444444-4444-4444-8444-444444444444',
  creadoEn: '2026-08-01T21:30:00.000Z',
  ...parciales,
});

const filaRemota = (parciales: Record<string, unknown> = {}) => ({
  id: ENTIDAD,
  user_id: USUARIO,
  version: 4,
  sync_revision: 17,
  deleted_at: null,
  last_modified_device_id: null,
  encrypted_payload: 'criptograma',
  encryption_version: 1,
  key_id: '33333333-3333-4333-8333-333333333333',
  nonce: 'nonce',
  content_hash: 'hash-del-contenido',
  entry_type: 'gratitude',
  entry_date: '2026-08-02',
  is_favorite: false,
  is_ark_protected: false,
  ...parciales,
});

describe('envío de cambios', () => {
  it('crea con POST y devuelve la revisión que asignó el trigger', async () => {
    const { puerto, peticiones } = crearPuerto([
      { estado: 201, cuerpo: [filaRemota({ version: 1, sync_revision: 9 })] },
    ]);

    const [resultado] = await puerto.enviar([cambio({ operacion: 'create', versionBase: 0 })]);

    expect(resultado).toMatchObject({
      estado: 'aceptado',
      id: ENTIDAD,
      revision: 9,
      version: 1,
      eliminadoEn: null,
    });
    expect(peticiones[0]?.metodo).toBe('POST');
    expect(peticiones[0]?.url).toContain('/rest/v1/journal_entries');
    expect(peticiones[0]?.cabeceras.Prefer).toBe('return=representation');
    expect(peticiones[0]?.cuerpo).toMatchObject({
      id: ENTIDAD,
      user_id: USUARIO,
      encrypted_payload: 'criptograma',
      entry_type: 'gratitude',
      // Se escribió ayer sin cobertura: el servidor no puede saberlo.
      created_at: '2026-08-01T21:30:00.000Z',
    });
  });

  it('actualiza filtrando por la versión sobre la que se basó el cambio', async () => {
    const { puerto, peticiones } = crearPuerto([{ estado: 200, cuerpo: [filaRemota()] }]);

    const [resultado] = await puerto.enviar([cambio({ versionBase: 3 })]);

    expect(resultado).toMatchObject({
      estado: 'aceptado',
      id: ENTIDAD,
      revision: 17,
      version: 4,
      eliminadoEn: null,
    });
    expect(peticiones[0]?.metodo).toBe('PATCH');
    // Sin este filtro no hay concurrencia optimista y el invariante 5 se
    // incumple en silencio.
    expect(peticiones[0]?.url).toContain('version=eq.3');
    // La versión sola no distingue lo que se purgó y volvió a empezar por la primera.
    expect(peticiones[0]?.url).toContain('sync_revision=lte.12');
    expect(peticiones[0]?.url).toContain(`id=eq.${ENTIDAD}`);
  });

  it('no reescribe el identificador ni el dueño de la fila', async () => {
    const { puerto, peticiones } = crearPuerto([{ estado: 200, cuerpo: [filaRemota()] }]);
    await puerto.enviar([cambio()]);

    expect(peticiones[0]?.cuerpo).not.toHaveProperty('id');
    expect(peticiones[0]?.cuerpo).not.toHaveProperty('user_id');
    // Y cuándo se escribió no cambia por editarlo después, ni desde otro teléfono.
    expect(peticiones[0]?.cuerpo).not.toHaveProperty('created_at');
  });

  it('el borrado es lógico: marca deleted_at, nunca hace DELETE', async () => {
    const { puerto, peticiones } = crearPuerto([
      { estado: 200, cuerpo: [filaRemota({ deleted_at: '2026-08-02T10:00:00.000Z' })] },
    ]);

    const [resultado] = await puerto.enviar([cambio({ operacion: 'delete' })]);

    expect(resultado?.estado).toBe('aceptado');
    expect(peticiones[0]?.metodo).toBe('PATCH');
    expect(peticiones[0]?.cuerpo).toMatchObject({ deleted_at: '2026-08-02T10:00:00.000Z' });
  });
});

describe('cuando la escritura no afecta a ninguna fila', () => {
  it('devuelve conflicto con la versión remota, sin sobrescribir nada', async () => {
    const { puerto } = crearPuerto([
      { estado: 200, cuerpo: [] },
      {
        estado: 200,
        cuerpo: [
          filaRemota({
            version: 7,
            encrypted_payload: 'criptograma-del-otro-dispositivo',
            content_hash: 'otro-hash',
          }),
        ],
      },
    ]);

    const [resultado] = await puerto.enviar([cambio({ versionBase: 3 })]);

    expect(resultado).toMatchObject({
      estado: 'conflicto',
      id: ENTIDAD,
      versionRemota: 7,
      sobreRemoto: { encryptedPayload: 'criptograma-del-otro-dispositivo' },
    });
  });

  it('reconoce el reenvío de un cambio que en realidad ya llegó', async () => {
    // La respuesta se perdió por el camino y el motor reintenta. La fila
    // remota ya trae nuestro cambio: marcar conflicto obligaría al usuario a
    // resolver algo que nunca ocurrió.
    const { puerto } = crearPuerto([
      { estado: 200, cuerpo: [] },
      { estado: 200, cuerpo: [filaRemota({ version: 4, sync_revision: 21 })] },
    ]);

    const [resultado] = await puerto.enviar([cambio({ versionBase: 3 })]);

    expect(resultado).toMatchObject({
      estado: 'aceptado',
      id: ENTIDAD,
      revision: 21,
      version: 4,
      eliminadoEn: null,
    });
  });

  it('no confunde un borrado reenviado con una actualización aceptada', async () => {
    // Mismo contenido y misma versión, pero la fila remota no está borrada:
    // nuestro borrado no llegó, así que no puede darse por bueno.
    const { puerto } = crearPuerto([
      { estado: 200, cuerpo: [] },
      { estado: 200, cuerpo: [filaRemota({ version: 4, deleted_at: null })] },
    ]);

    const [resultado] = await puerto.enviar([cambio({ operacion: 'delete', versionBase: 3 })]);

    expect(resultado?.estado).toBe('conflicto');
  });

  it('avisa cuando la fila ya no existe, para que se vuelva a crear', async () => {
    const { puerto } = crearPuerto([
      { estado: 200, cuerpo: [] },
      { estado: 200, cuerpo: [] },
    ]);

    const [resultado] = await puerto.enviar([cambio()]);

    expect(resultado).toEqual({ estado: 'ausente', id: ENTIDAD });
  });

  it('el conflicto dice si la otra versión está borrada, y de cuándo es', async () => {
    const { puerto } = crearPuerto([
      { estado: 200, cuerpo: [] },
      {
        estado: 200,
        cuerpo: [
          filaRemota({
            version: 9,
            updated_at: '2026-08-01T10:00:00+00:00',
            deleted_at: '2026-08-01T00:00:00+00:00',
          }),
        ],
      },
    ]);

    const [resultado] = await puerto.enviar([cambio()]);

    expect(resultado).toMatchObject({
      estado: 'conflicto',
      revisionRemota: 17,
      versionRemota: 9,
      eliminadoRemotoEn: '2026-08-01T00:00:00+00:00',
      actualizadoRemotoEn: '2026-08-01T10:00:00.000Z',
    });
  });

  it('con el mismo texto y otros datos no es un reenvío: lo cambió otro', async () => {
    // Darlo por enviado perdería lo de aquí y escondería lo de allí.
    const { puerto } = crearPuerto([
      { estado: 200, cuerpo: [] },
      { estado: 200, cuerpo: [filaRemota({ is_favorite: true, last_modified_device_id: 'otro' })] },
    ]);

    const [resultado] = await puerto.enviar([cambio()]);

    expect(resultado?.estado).toBe('conflicto');
  });

  it('un duplicado que no es de este identificador se rechaza del todo', async () => {
    // Reintentarlo daría lo mismo cada vez.
    const { puerto } = crearPuerto([
      { estado: 409, cuerpo: { code: '23505' } },
      { estado: 200, cuerpo: [] },
    ]);

    const [resultado] = await puerto.enviar([cambio({ operacion: 'create', versionBase: 0 })]);

    expect(resultado).toEqual({
      estado: 'rechazado',
      id: ENTIDAD,
      motivo: '23505',
      reintentable: false,
    });
  });

  it('trata la clave duplicada como reenvío de una creación', async () => {
    const { puerto } = crearPuerto([
      { estado: 409, cuerpo: { code: '23505' } },
      { estado: 200, cuerpo: [filaRemota({ version: 1, sync_revision: 5 })] },
    ]);

    const [resultado] = await puerto.enviar([cambio({ operacion: 'create', versionBase: 0 })]);

    expect(resultado).toMatchObject({
      estado: 'aceptado',
      id: ENTIDAD,
      revision: 5,
      version: 1,
      eliminadoEn: null,
    });
  });
});

describe('tablas que no guardan el sobre en las columnas comunes', () => {
  const inscripcion = cambio({
    tipoEntidad: 'user_reading_plans',
    operacion: 'create',
    versionBase: 0,
    metadatos: {
      plan_id: 'plan-1',
      current_day: 1,
      status: 'active',
      started_at: '2026-08-02',
      completed_at: null,
    },
  });
  const filaInscripcion = (parciales: Record<string, unknown> = {}) => ({
    id: ENTIDAD,
    version: 1,
    sync_revision: 9,
    deleted_at: null,
    last_modified_device_id: null,
    ...inscripcion.metadatos,
    ...parciales,
  });

  it('sin nada privado, el sobre ni se manda ni se pide', async () => {
    // Mandarlo a una tabla sin esas columnas es un rechazo seguro.
    const { puerto, peticiones } = crearPuerto([{ estado: 201, cuerpo: [filaInscripcion()] }]);

    const [resultado] = await puerto.enviar([inscripcion]);

    expect(resultado?.estado).toBe('aceptado');
    expect(peticiones[0]?.cuerpo).toMatchObject({ plan_id: 'plan-1', status: 'active' });
    expect(JSON.stringify(peticiones[0])).not.toMatch(/encrypted_payload|nonce|content_hash/);
  });

  it('y al llegar a otro dispositivo no trae nada que abrir', async () => {
    const { transporte } = crearTransporte([]);
    const conFila = crearPuertoRemotoSupabase({
      transporte: (async (url: string, init?: RequestInit) =>
        String(url).includes('/user_reading_plans?')
          ? ({ status: 200, text: async () => JSON.stringify([filaInscripcion()]) } as Response)
          : transporte(url, init)) as unknown as typeof fetch,
      proveerToken: async () => 'token',
      url: 'https://proyecto.supabase.co',
      claveAnonima: 'clave',
      usuarioId: USUARIO,
    });

    const { cambios } = await conFila.descargar({ desdeRevision: 0, limite: 10 });

    expect(cambios).toHaveLength(1);
    expect(cambios[0]?.sobre?.encryptedPayload).toBe('');
    expect(cambios[0]?.metadatos).toMatchObject({ plan_id: 'plan-1', current_day: 1 });
  });

  it('reconoce el reenvío comparando los datos, que es lo único que hay', async () => {
    const { puerto } = crearPuerto([
      { estado: 409, cuerpo: { code: '23505' } },
      { estado: 200, cuerpo: [filaInscripcion()] },
    ]);

    const [resultado] = await puerto.enviar([inscripcion]);

    expect(resultado).toMatchObject({
      estado: 'aceptado',
      id: ENTIDAD,
      revision: 9,
      version: 1,
      eliminadoEn: null,
    });
  });

  it('y no da por suyo lo que cambió otro dispositivo', async () => {
    const { puerto } = crearPuerto([
      { estado: 409, cuerpo: { code: '23505' } },
      { estado: 200, cuerpo: [filaInscripcion({ current_day: 5 })] },
    ]);

    const [resultado] = await puerto.enviar([inscripcion]);

    expect(resultado).toMatchObject({ estado: 'conflicto', metadatosRemotos: { current_day: 5 } });
  });

  it('el nombre de un archivo viaja cifrado y vuelve igual', async () => {
    const ficha = cambio({
      tipoEntidad: 'private_media',
      operacion: 'create',
      versionBase: 0,
      metadatos: { content_hash: 'hash-del-archivo', key_id: 'clave-del-archivo' },
    });
    const { puerto, peticiones } = crearPuerto([
      { estado: 201, cuerpo: [{ id: ENTIDAD, version: 1, sync_revision: 3 }] },
    ]);
    await puerto.enviar([ficha]);
    const enviado = peticiones[0]?.cuerpo ?? {};

    // La clave y el resumen de la tabla son los del archivo, no los del nombre.
    expect(enviado).toMatchObject({
      content_hash: 'hash-del-archivo',
      key_id: 'clave-del-archivo',
    });
    expect(enviado).not.toHaveProperty('encrypted_payload');

    const otro = crearPuerto([
      { estado: 200, cuerpo: [] },
      { estado: 200, cuerpo: [{ ...enviado, version: 7, deleted_at: null }] },
    ]);
    const [resultado] = await otro.puerto.enviar([{ ...ficha, operacion: 'update' }]);
    expect(resultado).toMatchObject({ estado: 'conflicto', sobreRemoto: sobre });
  });

  it.each([null, 'esto no es un sobre', '{"nonce":1}'])(
    'un nombre que no se entiende (%s) no impide recibir el archivo',
    async (valor) => {
      const { puerto } = crearPuerto([
        { estado: 200, cuerpo: [] },
        { estado: 200, cuerpo: [{ id: ENTIDAD, version: 7, encrypted_original_name: valor }] },
      ]);

      const [resultado] = await puerto.enviar([cambio({ tipoEntidad: 'private_media' })]);

      expect(resultado).toMatchObject({
        estado: 'conflicto',
        sobreRemoto: { encryptedPayload: '' },
      });
    },
  );
});

describe('un intento anterior que llegó sin que nos enteráramos', () => {
  const MOVIL = '44444444-4444-4444-8444-444444444444';

  it('se continúa desde ahí en vez de inventar un conflicto', async () => {
    // Mala cobertura: el servidor guardó lo primero, la respuesta se perdió y
    // la persona siguió escribiendo. No hay dos versiones entre las que elegir.
    const { puerto, peticiones } = crearPuerto([
      { estado: 409, cuerpo: { code: '23505' } },
      {
        estado: 200,
        cuerpo: [
          filaRemota({
            version: 1,
            encrypted_payload: 'otro-criptograma',
            content_hash: 'lo-primero',
            last_modified_device_id: MOVIL,
          }),
        ],
      },
      { estado: 200, cuerpo: [filaRemota({ version: 2, sync_revision: 30 })] },
    ]);

    const [resultado] = await puerto.enviar([cambio({ operacion: 'create', versionBase: 0 })]);

    expect(resultado).toMatchObject({
      estado: 'aceptado',
      id: ENTIDAD,
      revision: 30,
      version: 2,
      eliminadoEn: null,
    });
    expect(peticiones[2]?.metodo).toBe('PATCH');
    expect(peticiones[2]?.url).toContain('version=eq.1');
    // Lo de antes subió sin que se supiera: aquí solo se conoce la revisión que dice ahora.
    expect(peticiones[2]?.url).toContain('sync_revision=lte.17');
  });

  it('si lo escribió otro dispositivo, sí es un conflicto', async () => {
    const { puerto } = crearPuerto([
      { estado: 200, cuerpo: [] },
      {
        estado: 200,
        cuerpo: [
          filaRemota({
            version: 4,
            encrypted_payload: 'otro-criptograma',
            content_hash: 'x',
            last_modified_device_id: 'otro',
          }),
        ],
      },
    ]);

    const [resultado] = await puerto.enviar([cambio({ versionBase: 3 })]);

    expect(resultado?.estado).toBe('conflicto');
  });

  it('y si el nuestro ya no es el último, también', async () => {
    const { puerto } = crearPuerto([
      { estado: 200, cuerpo: [] },
      {
        estado: 200,
        cuerpo: [filaRemota({ version: 9, content_hash: 'x', last_modified_device_id: MOVIL })],
      },
    ]);

    const [resultado] = await puerto.enviar([cambio({ versionBase: 3 })]);

    expect(resultado?.estado).toBe('conflicto');
  });
});

describe('un registro que el servidor no admite', () => {
  it.each([
    [400, '23514'],
    [404, 'PGRST205'],
  ])('un %i se aparta y los demás se suben igual', async (estado, code) => {
    // Un solo registro no puede dejar sin copia todo lo que alguien escribió.
    const { puerto } = crearPuerto([
      { estado, cuerpo: { code, message: 'Failing row contains (algo íntimo)' } },
      { estado: 200, cuerpo: [filaRemota({ id: 'segundo' })] },
    ]);

    const resultados = await puerto.enviar([
      cambio({ operacion: 'create', versionBase: 0 }),
      cambio({ id: 'segundo' }),
    ]);

    // Con el código y sin el texto: Postgres cita los valores de la fila.
    expect(resultados[0]).toEqual({
      estado: 'rechazado',
      id: ENTIDAD,
      motivo: code,
      reintentable: true,
    });
    expect(resultados[1]?.estado).toBe('aceptado');
  });

  it('al editar también', async () => {
    const { puerto } = crearPuerto([{ estado: 400, cuerpo: null }]);

    const [resultado] = await puerto.enviar([cambio()]);

    expect(resultado).toMatchObject({ estado: 'rechazado', motivo: '400', reintentable: true });
  });

  it.each([401, 403, 429, 500, 503])('un %i corta la ronda: fallarían todos', async (estado) => {
    const { puerto } = crearPuerto([{ estado, cuerpo: null }]);

    await expect(puerto.enviar([cambio()])).rejects.toMatchObject({ codigo: `REST_${estado}` });
  });
});

describe('un 409 no detiene lo demás', () => {
  it.each([
    ['ya hay otro igual', '23505', false],
    ['apunta a algo que aún no ha subido', '23503', true],
  ])('al editar, %s', async (_caso, codigo, reintentable) => {
    const { puerto, peticiones } = crearPuerto([
      { estado: 409, cuerpo: { code: codigo } },
      { estado: 200, cuerpo: [filaRemota({ id: 'otra' })] },
    ]);

    const resultados = await puerto.enviar([cambio(), cambio({ id: 'otra' })]);

    expect(resultados[0]).toEqual({
      estado: 'rechazado',
      id: ENTIDAD,
      motivo: codigo,
      reintentable,
    });
    expect(resultados[1]?.estado).toBe('aceptado');
    expect(peticiones).toHaveLength(2);
  });

  it('al crear algo que cuelga de lo que aún no está arriba, se reintenta', async () => {
    const { puerto } = crearPuerto([{ estado: 409, cuerpo: { code: '23503' } }]);

    const [resultado] = await puerto.enviar([cambio({ operacion: 'create', versionBase: 0 })]);

    expect(resultado).toMatchObject({ estado: 'rechazado', reintentable: true });
  });
});

describe('la marca de borrado', () => {
  it('va siempre: sin ella, lo que se saca de la papelera seguiría borrado arriba', async () => {
    const { puerto, peticiones } = crearPuerto([{ estado: 200, cuerpo: [filaRemota()] }]);

    await puerto.enviar([cambio()]);

    expect(peticiones[0]?.cuerpo).toHaveProperty('deleted_at', null);
  });

  it('la que vale es la que devuelve el servidor', async () => {
    const { puerto } = crearPuerto([
      { estado: 200, cuerpo: [filaRemota({ deleted_at: '2026-08-02T10:00:03+00:00' })] },
    ]);

    const [resultado] = await puerto.enviar([cambio({ operacion: 'delete' })]);

    expect(resultado).toMatchObject({ eliminadoEn: '2026-08-02T10:00:03+00:00' });
  });
});

describe('lo que cumplió su plazo en la papelera', () => {
  const conPurgas = (estado: number, cuerpo: unknown) =>
    crearPuertoRemotoSupabase({
      transporte: (async (url: string) => {
        if (url.includes('/sync_change_log?')) return conTope(8);
        const preguntaPorPurgas = url.includes('/purged_records?');
        if (preguntaPorPurgas && estado === 200 && preguntaElTope(url)) return conTope(5);
        return {
          status: preguntaPorPurgas ? estado : 200,
          text: async () =>
            JSON.stringify(
              preguntaPorPurgas
                ? cuerpo
                : url.includes('/journal_entries?')
                  ? [filaRemota({ sync_revision: 8 })]
                  : [],
            ),
        } as Response;
      }) as unknown as typeof fetch,
      proveerToken: async () => 'token',
      url: 'https://proyecto.supabase.co',
      claveAnonima: 'clave',
      usuarioId: USUARIO,
    });

  it('baja en su sitio, por orden de revisión', async () => {
    const puerto = conPurgas(200, [{ entity_type: 'prayers', entity_id: 'p1', revision: 5 }]);

    const { cambios, revisionFinal } = await puerto.descargar({ desdeRevision: 0, limite: 10 });

    expect(cambios.map((c) => [c.operacion, c.tipoEntidad, c.id])).toEqual([
      ['purge', 'prayers', 'p1'],
      ['update', 'journal_entries', ENTIDAD],
    ]);
    expect(revisionFinal).toBe(8);
  });

  it('si el servidor aún no tiene esa tabla, se sincroniza igual', async () => {
    const puerto = conPurgas(404, { code: 'PGRST205' });

    const { cambios } = await puerto.descargar({ desdeRevision: 0, limite: 10 });

    expect(cambios).toHaveLength(1);
  });

  it('cualquier otro fallo sí corta: seguir se saltaría esas purgas', async () => {
    const puerto = conPurgas(500, {});

    await expect(puerto.descargar({ desdeRevision: 0, limite: 10 })).rejects.toThrow();
  });
});

describe('una tabla posterior a la aplicación', () => {
  /** Un servidor sin esa tabla. En las demás no hay nada, menos en el diario. */
  const sinTabla = (tabla: string) =>
    crearPuertoRemotoSupabase({
      transporte: (async (url: string) => {
        if (preguntaElTope(url)) return conTope(8);
        const pide = (cual: string) => String(url).includes(`/${cual}?`);
        const cuerpo = pide(tabla)
          ? { code: 'PGRST205' }
          : pide('journal_entries')
            ? [filaRemota({ sync_revision: 8 })]
            : [];
        return {
          status: pide(tabla) ? 404 : 200,
          text: async () => JSON.stringify(cuerpo),
        } as Response;
      }) as unknown as typeof fetch,
      proveerToken: async () => 'token',
      url: 'https://proyecto.supabase.co',
      claveAnonima: 'clave',
      usuarioId: USUARIO,
    });

  it('la agenda puede no estar todavía: lo demás baja igual', async () => {
    const { cambios } = await sinTabla('agenda_items').descargar({ desdeRevision: 0, limite: 10 });
    expect(cambios).toHaveLength(1);
  });

  it('lo que se apunte mientras tanto espera, sin cortar lo demás', async () => {
    const [resultado] = await sinTabla('agenda_items').enviar([
      cambio({ tipoEntidad: 'agenda_items', operacion: 'create', metadatos: {} }),
    ]);
    expect(resultado).toMatchObject({ estado: 'rechazado', reintentable: true });
  });

  it('que falte cualquier otra sí es un fallo', async () => {
    await expect(sinTabla('prayers').descargar({ desdeRevision: 0, limite: 10 })).rejects.toThrow();
  });
});

describe('envío de varios cambios', () => {
  it('los aplica en serie y en el orden recibido', async () => {
    // El motor entrega eliminar, actualizar y crear en ese orden. En paralelo
    // podrían llegar al revés y resucitar algo que el usuario ya borró.
    const { puerto, peticiones } = crearPuerto([
      { estado: 200, cuerpo: [filaRemota({ deleted_at: '2026-08-02T10:00:00.000Z' })] },
      { estado: 200, cuerpo: [filaRemota({ id: 'segundo' })] },
      { estado: 201, cuerpo: [filaRemota({ id: 'tercero', version: 1 })] },
    ]);

    await puerto.enviar([
      cambio({ operacion: 'delete' }),
      cambio({ id: 'segundo', operacion: 'update' }),
      cambio({ id: 'tercero', operacion: 'create', versionBase: 0 }),
    ]);

    expect(peticiones.map((peticion) => peticion.metodo)).toEqual(['PATCH', 'PATCH', 'POST']);
    expect(peticiones[1]?.url).toContain('id=eq.segundo');
    expect(peticiones[2]?.url).toContain('journal_entries');
  });
});

describe('descarga', () => {
  it('pide solo lo posterior al cursor, ordenado y acotado', async () => {
    const { puerto, peticiones } = crearPuerto(
      [
        {
          estado: 200,
          cuerpo: [filaRemota({ sync_revision: 11 }), filaRemota({ sync_revision: 12 })],
        },
      ],
      undefined,
      12,
    );

    const resultado = await puerto.descargar({ desdeRevision: 10, limite: 50 });

    expect(peticiones[0]?.url).toContain('sync_revision=gt.10&sync_revision=lte.12');
    expect(peticiones[0]?.url).toContain('order=sync_revision.asc');
    expect(peticiones[0]?.url).toContain('limit=50');
    expect(resultado.revisionFinal).toBe(12);
    expect(resultado.cambios).toHaveLength(2);
  });

  it('una fila con deleted_at llega como borrado', async () => {
    const { puerto } = crearPuerto([
      {
        estado: 200,
        cuerpo: [filaRemota({ sync_revision: 30, deleted_at: '2026-08-02T09:00:00.000Z' })],
      },
    ]);

    const { cambios } = await puerto.descargar({ desdeRevision: 0, limite: 10 });

    expect(cambios[0]?.operacion).toBe('delete');
    expect(cambios[0]?.eliminadoEn).toBe('2026-08-02T09:00:00.000Z');
  });

  it('sin cambios no se pregunta tabla por tabla, y el cursor no retrocede', async () => {
    const { puerto, peticiones } = crearPuerto([], undefined, 40);

    const resultado = await puerto.descargar({ desdeRevision: 42, limite: 10 });

    expect(resultado).toEqual({ cambios: [], revisionFinal: 42 });
    expect(peticiones).toHaveLength(0);
  });

  it('con el lote entero llega hasta el tope; si no cabe todo, hasta lo último que trae', async () => {
    const bajar = (limite: number) =>
      crearPuerto([
        {
          estado: 200,
          cuerpo: [filaRemota({ sync_revision: 11 }), filaRemota({ sync_revision: 12 })],
        },
      ]).puerto.descargar({ desdeRevision: 10, limite });

    // De lo que hay hasta el tope no queda nada por ver, aunque sea de algo que esta versión
    // no conoce.
    expect((await bajar(50)).revisionFinal).toBe(TOPE);
    expect((await bajar(2)).revisionFinal).toBe(12);
  });

  it('devuelve los metadatos en claro y el sobre sin tocar', async () => {
    const { puerto } = crearPuerto([
      { estado: 200, cuerpo: [filaRemota({ sync_revision: 3, is_favorite: true })] },
    ]);

    const { cambios } = await puerto.descargar({ desdeRevision: 0, limite: 10 });

    expect(cambios[0]?.metadatos).toEqual({
      entry_type: 'gratitude',
      entry_date: '2026-08-02',
      is_favorite: true,
      is_ark_protected: false,
    });
    expect(cambios[0]?.sobre).toEqual(sobre);
  });

  it('trae cuándo se escribió y cuándo se tocó, escrito como lo escribe el teléfono', async () => {
    const { puerto, peticiones } = crearPuerto([
      {
        estado: 200,
        cuerpo: [
          filaRemota({
            created_at: '2026-08-01T21:30:00.123456+00:00',
            updated_at: '2026-08-02T03:00:00+05:00',
          }),
        ],
      },
    ]);

    const { cambios } = await puerto.descargar({ desdeRevision: 0, limite: 10 });

    expect(peticiones[0]?.url).toMatch(/select=[^&]*\bcreated_at,updated_at\b/);
    // Se ordenan como texto: con otra zona u otros decimales no se podrían comparar.
    expect(cambios[0]).toMatchObject({
      creadoEn: '2026-08-01T21:30:00.123Z',
      actualizadoEn: '2026-08-01T22:00:00.000Z',
    });
  });

  it('sin una fecha que se entienda no se inventa ninguna', async () => {
    const { puerto } = crearPuerto([
      { estado: 200, cuerpo: [filaRemota({ updated_at: 'infinity' })] },
    ]);

    const { cambios } = await puerto.descargar({ desdeRevision: 0, limite: 10 });

    expect(cambios[0]).toMatchObject({ creadoEn: null, actualizadoEn: null });
  });
});

describe('errores', () => {
  it('sin sesión no se hace ninguna petición', async () => {
    const { puerto, peticiones } = crearPuerto([], null);

    await expect(puerto.descargar({ desdeRevision: 0, limite: 10 })).rejects.toMatchObject({
      codigo: 'SIN_SESION',
      categoria: 'autenticacion',
    });
    expect(peticiones).toHaveLength(0);
  });

  it('un corte de red es reintentable y no interrumpe al usuario', async () => {
    const transporte = (async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;

    const puerto = crearPuertoRemotoSupabase({
      transporte,
      proveerToken: async () => 'token',
      url: 'https://proyecto.supabase.co',
      claveAnonima: 'clave',
      usuarioId: USUARIO,
    });

    await expect(puerto.descargar({ desdeRevision: 0, limite: 10 })).rejects.toMatchObject({
      categoria: 'conectividad',
      puedeReintentarse: true,
    });
  });

  it('un 401 se clasifica como autenticación y no se reintenta', async () => {
    const { puerto } = crearPuerto([{ estado: 401, cuerpo: { code: '42501' } }]);

    await expect(puerto.descargar({ desdeRevision: 0, limite: 10 })).rejects.toMatchObject({
      categoria: 'autenticacion',
      puedeReintentarse: false,
    });
  });

  it('un 503 sí se reintenta', async () => {
    const { puerto } = crearPuerto([{ estado: 503, cuerpo: {} }]);

    await expect(puerto.descargar({ desdeRevision: 0, limite: 10 })).rejects.toMatchObject({
      categoria: 'servidor',
      puedeReintentarse: true,
    });
  });

  it('el error no arrastra el cuerpo de la respuesta a los registros', async () => {
    const { puerto } = crearPuerto([
      { estado: 500, cuerpo: { code: 'XX000', message: 'criptograma-del-usuario' } },
    ]);

    await puerto.descargar({ desdeRevision: 0, limite: 10 }).catch((error: unknown) => {
      expect(esErrorApp(error)).toBe(true);
      if (!esErrorApp(error)) return;
      const registro = JSON.stringify(error.aRegistroSeguro());
      expect(registro).not.toContain('criptograma');
      expect(registro).toContain('XX000');
    });
    expect.hasAssertions();
  });
});

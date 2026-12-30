// El motor, SQLite y el puerto juntos, contra un PostgREST en memoria.
//
// Cada pieza tiene sus pruebas. Lo de aquí solo se ve con las tres a la vez: qué se pierde
// o se queda atascado cuando la red o el otro teléfono no acompañan.
import { configuracion } from '@shared/constants/configuracion';
import type { Metadatos } from '@shared/database/tipos';
import { crearEjecutorNodeSqlite } from '@shared/testing/ejecutorNodeSqlite';

import { TIPOS_SINCRONIZADOS } from '../puertoRemotoSupabase';
import { crearAparato, crearPostgrestEnMemoria, filaDe, idDe, sobreDe } from './postgrestEnMemoria';

describe('lo que escribe otro teléfono', () => {
  it('mientras este baja lo demás, acaba llegando', async () => {
    let yaEscribio = false;
    let diarioLeido = false;
    const servidor = crearPostgrestEnMemoria((tabla) => {
      if (tabla === 'journal_entries') diarioLeido = true;
      // Sube una entrada y una oración cuando aquí ya se ha leído el diario y todavía no
      // se han leído las oraciones.
      if (tabla !== 'prayers' || !diarioLeido || yaEscribio) return;
      yaEscribio = true;
      servidor.escribir('journal_entries', filaDe(1, 'entrada de la tableta'));
      servidor.escribir('prayers', filaDe(2, 'oración de la tableta', { status: 'active' }));
    });
    servidor.escribir('habits', filaDe(3, 'hay algo que bajar'));
    const { almacen, motor } = await crearAparato({ transporte: servidor.transporte });

    await motor.sincronizar();
    expect(yaEscribio).toBe(true);
    await motor.sincronizar();

    expect(await almacen.obtener('prayers', idDe(2))).not.toBeNull();
    expect(await almacen.obtener('journal_entries', idDe(1))).not.toBeNull();
  });

  it('de un tipo que la versión anterior no conocía baja al actualizar', async () => {
    const servidor = crearPostgrestEnMemoria();
    servidor.escribir('agenda_items', filaDe(1, 'cita de la tableta'));
    servidor.escribir('journal_entries', filaDe(2, 'entrada'));
    const ejecutor = crearEjecutorNodeSqlite();
    const tipos = TIPOS_SINCRONIZADOS.filter((tipo) => tipo !== 'agenda_items');
    const anterior = await crearAparato({
      // La de antes ni sabía que existiera esa tabla.
      transporte: ((direccion: string, peticion: RequestInit) =>
        direccion.includes('/agenda_items?')
          ? Promise.resolve({ status: 200, text: async () => '[]' })
          : servidor.transporte(direccion, peticion)) as unknown as typeof fetch,
      tipos,
      ejecutor,
    });
    await anterior.motor.sincronizar();
    expect(await anterior.almacen.obtener('journal_entries', idDe(2))).not.toBeNull();

    const { almacen, motor } = await crearAparato({ transporte: servidor.transporte, ejecutor });
    const { recibidos } = await motor.sincronizar();

    expect(await almacen.obtener('agenda_items', idDe(1))).not.toBeNull();
    // Lo que ya se tenía no cuenta como nuevo.
    expect(recibidos).toBe(1);
  });
});

describe('un plan de lectura, que antes no tenía dónde guardar nada escrito', () => {
  const EN_CLARO = { current_day: 1, status: 'active', started_at: '2026-08-01' };
  const A_MEDIDA = { ...EN_CLARO, plan_id: null };
  const DEL_CATALOGO = { ...EN_CLARO, plan_id: 'plan-1' };
  const LAS_NUEVAS = ['encrypted_payload', 'encryption_version', 'key_id', 'nonce', 'content_hash'];

  /** Un servidor al que aún no se le ha puesto la migración 0037. */
  const servidorDeAntes = () => {
    const servidor = crearPostgrestEnMemoria();
    LAS_NUEVAS.forEach((columna) => servidor.faltan.add(`user_reading_plans.${columna}`));
    return servidor;
  };
  type Aparato = Awaited<ReturnType<typeof crearAparato>>;
  const guardar = (
    { motor }: Aparato,
    n: number,
    texto: string,
    metadatos: Metadatos,
    tipoEntidad = 'user_reading_plans',
  ) => motor.registrarCambioLocal({ id: idDe(n), tipoEntidad, sobre: sobreDe(texto), metadatos });
  const plan = ({ almacen }: Aparato, n: number) => almacen.obtener('user_reading_plans', idDe(n));

  it('si el servidor aún no lo tiene, lo del catálogo va y viene como antes', async () => {
    const servidor = servidorDeAntes();
    servidor.escribir('user_reading_plans', { id: idDe(9), ...DEL_CATALOGO });
    const movil = await crearAparato({ transporte: servidor.transporte });
    await guardar(movil, 1, 'con aviso', DEL_CATALOGO);
    await guardar(movil, 2, 'lo escrito', { user_plan_id: idDe(1) }, 'reading_progress');

    expect(await movil.motor.sincronizar()).toMatchObject({ rechazados: 0, recibidos: 1 });

    expect(servidor.de('user_reading_plans').get(idDe(1))).toMatchObject(DEL_CATALOGO);
    expect(servidor.de('reading_progress').get(idDe(2))).toBeDefined();
    expect(await plan(movil, 9)).toMatchObject({ metadatos: DEL_CATALOGO });
    // El aviso sigue en el teléfono, también después de avanzar en otro.
    servidor.escribir('user_reading_plans', { id: idDe(1), current_day: 2 });
    await movil.motor.sincronizar();
    expect(await plan(movil, 1)).toMatchObject({
      sobre: sobreDe('con aviso'),
      metadatos: { current_day: 2 },
    });
  });

  it('uno a medida espera con sus días, no para lo demás, y sube cuando se puede', async () => {
    const servidor = servidorDeAntes();
    const movil = await crearAparato({ transporte: servidor.transporte });
    await guardar(movil, 1, 'mi plan', A_MEDIDA);
    await guardar(movil, 2, 'lo escrito', { user_plan_id: idDe(1) }, 'reading_progress');
    await guardar(movil, 3, 'entrada', {}, 'journal_entries');

    await movil.motor.sincronizar();

    expect(servidor.de('user_reading_plans').size).toBe(0);
    expect(servidor.de('reading_progress').size).toBe(0);
    expect(servidor.de('journal_entries').size).toBe(1);
    expect(await movil.motor.quedaPorSubir()).toBe(true);
    expect(await movil.motor.rechazadosPendientes()).toEqual([]);
    expect(await plan(movil, 1)).toMatchObject({ sobre: sobreDe('mi plan') });

    servidor.faltan.clear();
    await movil.motor.sincronizar();
    await movil.motor.sincronizar();

    expect(servidor.de('user_reading_plans').get(idDe(1))).toMatchObject({
      encrypted_payload: 'mi plan',
      plan_id: null,
    });
    expect(servidor.de('reading_progress').size).toBe(1);
    expect(await movil.motor.quedaPorSubir()).toBe(false);
  });

  it('lo que bajó una versión que no sabía pedirlo llega entero al actualizar', async () => {
    const servidor = crearPostgrestEnMemoria();
    servidor.escribir('user_reading_plans', filaDe(1, 'mi plan', A_MEDIDA));
    servidor.escribir('user_reading_plans', filaDe(2, 'con aviso', DEL_CATALOGO));
    const ejecutor = crearEjecutorNodeSqlite();
    const anterior = await crearAparato({
      // La de antes no nombraba esas columnas, así que no le llegaban.
      transporte: (async (direccion: string, peticion: RequestInit) => {
        const respuesta = await servidor.transporte(direccion, peticion);
        if (!direccion.includes('/user_reading_plans?')) return respuesta;
        const filas = JSON.parse(await respuesta.text()) as Record<string, unknown>[];
        filas.forEach((fila) => LAS_NUEVAS.forEach((columna) => delete fila[columna]));
        return { status: respuesta.status, text: async () => JSON.stringify(filas) };
      }) as unknown as typeof fetch,
      tipos: TIPOS_SINCRONIZADOS.filter((tipo) => tipo !== 'user_reading_plans+sobre'),
      ejecutor,
    });
    await anterior.motor.sincronizar();
    expect(await plan(anterior, 1)).toMatchObject({ sobre: { encryptedPayload: '' } });
    // Y se leyó un día sin red antes de actualizar.
    await anterior.motor.registrarCambioLocal({
      id: idDe(2),
      tipoEntidad: 'user_reading_plans',
      sobre: (await plan(anterior, 2))?.sobre ?? sobreDe('no'),
      metadatos: { ...DEL_CATALOGO, current_day: 2 },
    });

    const movil = await crearAparato({ transporte: servidor.transporte, ejecutor });
    await movil.motor.sincronizar();

    expect(await plan(movil, 1)).toMatchObject({
      estado: 'sincronizado',
      sobre: { encryptedPayload: 'mi plan' },
    });
    // Avanzar no ha quitado el aviso, ni allí ni aquí.
    expect(servidor.de('user_reading_plans').get(idDe(2))).toMatchObject({
      encrypted_payload: 'con aviso',
      current_day: 2,
    });
    expect(await plan(movil, 2)).toMatchObject({ metadatos: { current_day: 2 } });
    await movil.motor.sincronizar();
    expect(await plan(movil, 2)).toMatchObject({ sobre: { encryptedPayload: 'con aviso' } });
  });

  it('el aviso sube aunque en lo demás los dos teléfonos ya coincidan', async () => {
    const servidor = crearPostgrestEnMemoria();
    servidor.escribir('user_reading_plans', { id: idDe(1), ...DEL_CATALOGO });
    const movil = await crearAparato({ transporte: servidor.transporte });
    await movil.motor.sincronizar();
    // Los dos leyeron hoy, y aquí además se eligió una hora.
    await guardar(movil, 1, 'con aviso', { ...DEL_CATALOGO, current_day: 2 });
    servidor.escribir('user_reading_plans', { id: idDe(1), current_day: 2 });

    await movil.motor.sincronizar();
    await movil.motor.sincronizar();

    expect(servidor.de('user_reading_plans').get(idDe(1))).toMatchObject({
      encrypted_payload: 'con aviso',
      current_day: 2,
    });
    expect(await movil.motor.conflictosPendientes()).toEqual([]);
    expect(await movil.motor.sincronizar()).toMatchObject({ enviados: 0, recibidos: 0 });
  });
});

describe('una petición que no contesta nunca', () => {
  beforeEach(() => void jest.useFakeTimers());
  afterEach(() => void jest.useRealTimers());

  it.each([
    ['ni empieza a contestar', () => new Promise(() => undefined)],
    ['empieza y se para', async () => ({ status: 200, text: () => new Promise(() => undefined) })],
  ])('no deja la sincronización parada para siempre: %s', async (_caso, colgado) => {
    const servidor = crearPostgrestEnMemoria();
    let hayRed = false;
    const { motor } = await crearAparato({
      transporte: ((direccion: string, peticion: RequestInit) =>
        hayRed ? servidor.transporte(direccion, peticion) : colgado()) as unknown as typeof fetch,
    });
    await motor.registrarCambioLocal({
      id: idDe(1),
      tipoEntidad: 'journal_entries',
      sobre: sobreDe('lo de hoy'),
    });

    const primera = expect(motor.sincronizar()).rejects.toMatchObject({
      codigo: 'RED_NO_DISPONIBLE',
    });
    await jest.advanceTimersByTimeAsync(configuracion.red.limiteMs);
    await primera;
    hayRed = true;
    await motor.sincronizar();

    expect(servidor.de('journal_entries').size).toBe(1);
  });
});

describe('lo que nombra a algo que el servidor no tiene', () => {
  let servidor: ReturnType<typeof crearPostgrestEnMemoria>;
  let aparato: Awaited<ReturnType<typeof crearAparato>>;
  let dia: number;

  beforeEach(async () => {
    servidor = crearPostgrestEnMemoria();
    dia = 0;
    aparato = await crearAparato({
      transporte: servidor.transporte,
      ahora: () => new Date(Date.UTC(2026, 7, 1 + dia)).toISOString(),
    });
  });

  const guardar = (tipoEntidad: string, n: number, metadatos: Metadatos = {}) =>
    aparato.motor.registrarCambioLocal({
      id: idDe(n),
      tipoEntidad,
      sobre: sobreDe(`${tipoEntidad} ${n}`),
      metadatos,
    });
  const quitar = (tipoEntidad: string, n: number) =>
    aparato.motor.registrarEliminacionLocal(tipoEntidad, idDe(n));
  const recuperar = (tipoEntidad: string, n: number) =>
    aparato.motor.registrarRestauracionLocal(tipoEntidad, idDe(n));
  const aqui = (tipoEntidad: string, n: number) => aparato.almacen.obtener(tipoEntidad, idDe(n));
  const arriba = (tabla: string, n: number) => servidor.de(tabla).get(idDe(n));

  it('aquello va antes, aunque se haya tocado después', async () => {
    await guardar('prayers', 1, { status: 'active' });
    await guardar('prayer_updates', 2, { prayer_id: idDe(1) });
    dia += 1;
    await guardar('prayers', 1, { status: 'answered' });

    const { rechazados } = await aparato.motor.sincronizar();

    expect(rechazados).toBe(0);
    expect(arriba('prayer_updates', 2)).toMatchObject({ prayer_id: idDe(1) });
  });

  describe('si se borró aquí sin haber subido', () => {
    /** Una oración respondida, su memorial, y la oración a la papelera. Todo sin red. */
    const memorialDeUnaBorrada = async () => {
      await guardar('prayers', 1, { status: 'answered' });
      await guardar('memorials', 2, { prayer_id: idDe(1), is_favorite: false });
      await quitar('prayers', 1);
      await aparato.motor.sincronizar();
    };

    it('lo que puede ir sin ello sube sin decirlo, y aquí se sigue sabiendo', async () => {
      await memorialDeUnaBorrada();

      expect(arriba('memorials', 2)).toMatchObject({ prayer_id: null });
      expect(await aqui('memorials', 2)).toMatchObject({
        estado: 'sincronizado',
        metadatos: { prayer_id: idDe(1) },
      });
      expect(await aparato.motor.quedaPorSubir()).toBe(false);
    });

    it('si vuelve de la papelera, vuelve también el vínculo', async () => {
      await memorialDeUnaBorrada();
      await recuperar('prayers', 1);

      await aparato.motor.sincronizar();

      expect(arriba('prayers', 1)).toBeDefined();
      expect(arriba('memorials', 2)).toMatchObject({ prayer_id: idDe(1), version: 2 });
      expect((await aqui('memorials', 2))?.estado).toBe('sincronizado');
      // Y no se queda dándole vueltas.
      expect(await aparato.motor.sincronizar()).toMatchObject({ enviados: 0, recibidos: 0 });
    });

    it.each([
      ['antes de recuperarla', false],
      ['justo mientras se recupera', true],
    ])('el vínculo aguanta lo que cambie otro teléfono %s', async (_caso, recuperadaAntes) => {
      await memorialDeUnaBorrada();
      if (recuperadaAntes) await recuperar('prayers', 1);
      servidor.escribir('memorials', { id: idDe(2), is_favorite: true });
      if (!recuperadaAntes) {
        await aparato.motor.sincronizar();
        expect((await aqui('memorials', 2))?.metadatos).toEqual({
          prayer_id: idDe(1),
          is_favorite: true,
        });
        await recuperar('prayers', 1);
      }

      await aparato.motor.sincronizar();

      expect(arriba('memorials', 2)).toMatchObject({ prayer_id: idDe(1), is_favorite: true });
      expect(await aparato.motor.conflictosPendientes()).toEqual([]);
    });

    it('lo que no puede ir sin ello espera sin contar como pendiente, y vuelve con ello', async () => {
      await guardar('habits', 1, { frequency: 'daily' });
      await guardar('habit_logs', 2, { habit_id: idDe(1), completed: true });
      await quitar('habits', 1);

      const { rechazados } = await aparato.motor.sincronizar();
      expect(rechazados).toBe(0);
      expect(await aparato.motor.quedaPorSubir()).toBe(false);

      await recuperar('habits', 1);
      expect(await aparato.motor.quedaPorSubir()).toBe(true);
      await aparato.motor.sincronizar();
      expect(arriba('habit_logs', 2)).toMatchObject({ habit_id: idDe(1) });
      expect(await aparato.motor.quedaPorSubir()).toBe(false);
    });

    it('y al cumplir su plazo se van juntos', async () => {
      await guardar('habits', 1, { frequency: 'daily' });
      await guardar('habit_logs', 2, { habit_id: idDe(1), completed: true });
      await guardar('memorials', 3);
      await quitar('habits', 1);
      dia += 31;

      await aparato.motor.sincronizar();

      expect(await aqui('habits', 1)).toBeNull();
      expect(await aqui('habit_logs', 2)).toBeNull();
      expect(await aqui('memorials', 3)).not.toBeNull();
    });
  });

  it('si se purgó allí mientras aquí se escribía en ello sin red, vuelve entero', async () => {
    servidor.escribir('prayers', filaDe(1, 'oración', { status: 'active' }));
    await aparato.motor.sincronizar();
    servidor.purgar('prayers', idDe(1));
    await guardar('prayer_updates', 2, { prayer_id: idDe(1) });

    await aparato.motor.sincronizar();
    await aparato.motor.sincronizar();

    expect(arriba('prayers', 1)).toMatchObject({ encrypted_payload: 'oración' });
    expect(arriba('prayer_updates', 2)).toBeDefined();
    expect(await aparato.motor.rechazadosPendientes()).toEqual([]);
  });

  it('un sermón que su iglesia retiró no deja la nota sin subir', async () => {
    await guardar('sermon_notes', 1, { sermon_id: idDe(9) });

    await aparato.motor.sincronizar();

    expect(arriba('sermon_notes', 1)).toMatchObject({ sermon_id: null });
    expect((await aqui('sermon_notes', 1))?.metadatos).toEqual({ sermon_id: idDe(9) });
  });

  it('lo que no se va a arreglar solo se dice, en vez de reintentarlo siempre', async () => {
    await guardar('bible_highlights', 1, { translation_id: idDe(9) });

    await aparato.motor.sincronizar();

    expect(await aparato.motor.quedaPorSubir()).toBe(false);
    expect(await aparato.motor.rechazadosPendientes()).toHaveLength(1);
  });
});

describe('lo que se purgó en el servidor y aquí se seguía escribiendo', () => {
  const conSuyos = [
    ['prayers', 'prayer_updates', { prayer_id: idDe(1) }],
    ['habits', 'habit_logs', { habit_id: idDe(1) }],
    ['ai_conversations', 'ai_messages', { conversation_id: idDe(1) }],
    ['user_reading_plans', 'reading_progress', { user_plan_id: idDe(1) }],
    ['journal_entries', 'private_media', { owner_type: 'journal', owner_id: idDe(1) }],
    ['sermon_notes', 'private_media', { owner_type: 'sermon_note', owner_id: idDe(1) }],
  ] as const;

  /** Otro teléfono lo borró hace un mes. Se va con lo que colgaba, y en ese orden. */
  async function purgadoSinSaberlo(madre: string, hija: string, metadatos: Metadatos) {
    const servidor = crearPostgrestEnMemoria();
    servidor.escribir(madre, filaDe(1, 'lo principal'));
    servidor.escribir(
      hija,
      filaDe(2, 'lo que cuelga', { ...metadatos, upload_status: 'uploaded' }),
    );
    const alQuitar = jest.fn(async () => undefined);
    const aparato = await crearAparato({ transporte: servidor.transporte, alQuitar });
    await aparato.motor.sincronizar();
    servidor.purgar(madre, idDe(1));
    servidor.purgar(hija, idDe(2));
    return { servidor, alQuitar, ...aparato };
  }

  it.each(conSuyos)('%s vuelve con sus %s', async (madre, hija, metadatos) => {
    const { servidor, motor, almacen, alQuitar } = await purgadoSinSaberlo(madre, hija, metadatos);
    await motor.registrarCambioLocal({
      id: idDe(1),
      tipoEntidad: madre,
      sobre: sobreDe('corregido'),
    });

    await motor.sincronizar();
    await motor.sincronizar();

    expect(servidor.de(madre).get(idDe(1))).toBeDefined();
    expect(await almacen.obtener(madre, idDe(1))).toMatchObject({ estado: 'sincronizado' });
    expect(servidor.de(hija).get(idDe(2))).toMatchObject(metadatos);
    expect(await almacen.obtener(hija, idDe(2))).toMatchObject({ estado: 'sincronizado' });
    // Con la ficha se irían también los bytes, y de un archivo no queda otra copia.
    expect(alQuitar).not.toHaveBeenCalled();
  });

  it.each(conSuyos)(
    'si aquí nadie lo tocó, %s se va con sus %s',
    async (madre, hija, metadatos) => {
      const { servidor, motor, almacen } = await purgadoSinSaberlo(madre, hija, metadatos);

      await motor.sincronizar();

      expect(await almacen.obtener(madre, idDe(1))).toBeNull();
      expect(await almacen.obtener(hija, idDe(2))).toBeNull();
      expect(servidor.de(hija).size).toBe(0);
    },
  );

  it('lo que se había quitado de ello sigue quitado', async () => {
    const [, , , , deDiario] = conSuyos;
    const { servidor, motor } = await purgadoSinSaberlo(...deDiario);
    await motor.registrarEliminacionLocal('private_media', idDe(2));
    await motor.registrarCambioLocal({
      id: idDe(1),
      tipoEntidad: 'journal_entries',
      sobre: sobreDe('corregido'),
    });

    await motor.sincronizar();

    expect(servidor.de('journal_entries').size).toBe(1);
    expect(servidor.de('private_media').size).toBe(0);
  });

  it('un archivo vuelve sin constar como subido: el de allí se fue con su ficha', async () => {
    const [, , , , deDiario] = conSuyos;
    const { servidor, motor, almacen } = await purgadoSinSaberlo(...deDiario);
    await motor.registrarCambioLocal({
      id: idDe(1),
      tipoEntidad: 'journal_entries',
      sobre: sobreDe('corregido'),
    });

    await motor.sincronizar();

    expect((await almacen.obtener('private_media', idDe(2)))?.metadatos).toMatchObject({
      upload_status: 'pending',
    });
    expect(servidor.de('private_media').get(idDe(2))).toMatchObject({ upload_status: 'pending' });
  });

  it('un archivo añadido sin red basta para que su entrada vuelva', async () => {
    const servidor = crearPostgrestEnMemoria();
    servidor.escribir('journal_entries', filaDe(1, 'entrada'));
    const { motor } = await crearAparato({ transporte: servidor.transporte });
    await motor.sincronizar();
    servidor.purgar('journal_entries', idDe(1));
    await motor.registrarCambioLocal({
      id: idDe(3),
      tipoEntidad: 'private_media',
      sobre: sobreDe('foto'),
      metadatos: { owner_type: 'journal', owner_id: idDe(1), upload_status: 'pending' },
    });

    await motor.sincronizar();

    expect(servidor.de('journal_entries').get(idDe(1))).toBeDefined();
    expect(servidor.de('private_media').get(idDe(3))).toBeDefined();
  });
});

it('con una red que se corta a cada poco, lo que ya subió no se vuelve a mandar', async () => {
  const servidor = crearPostgrestEnMemoria();
  let quedan = 0;
  const { motor } = await crearAparato({
    transporte: ((direccion: string, peticion: RequestInit) => {
      quedan -= 1;
      return quedan < 0
        ? Promise.reject(new TypeError('Network request failed'))
        : servidor.transporte(direccion, peticion);
    }) as unknown as typeof fetch,
  });
  for (let n = 1; n <= 10; n += 1) {
    await motor.registrarCambioLocal({
      id: idDe(n),
      tipoEntidad: 'journal_entries',
      sobre: sobreDe(`entrada ${n}`),
    });
  }

  const arriba: number[] = [];
  for (let ronda = 0; ronda < 3; ronda += 1) {
    quedan = 4;
    await motor.sincronizar().catch(() => undefined);
    arriba.push(servidor.de('journal_entries').size);
  }

  expect(arriba).toEqual([4, 8, 10]);
});

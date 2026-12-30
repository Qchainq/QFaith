// Forma exacta de las peticiones de Iglesia, de lo que se comparte y de las
// notificaciones.
//
// Es lo que ni las pruebas de módulo ni las que corren contra el proyecto
// real pueden ver: los módulos usan dobles y el proyecto real solo enseña el
// resultado. Aquí se mira la petición que sale.
//
// La misma clase de prueba ya destapó dos fallos en `repositorioPerfil` —un
// `PATCH` sin filtro de usuario y un periodo de gracia ignorado—, así que
// vale la pena repetirla en los tres repositorios que estaban sin cubrir.
import { crearRepositorioComparticion } from '../repositorioComparticion';
import { crearRepositorioIglesia } from '../repositorioIglesia';
import { crearRepositorioNotificaciones } from '../repositorioNotificaciones';
import { crearClienteRest } from '../rest';

const USUARIO = '11111111-1111-4111-8111-111111111111';

interface PeticionRegistrada {
  /** Tal cual sale, con el escapado puesto. */
  readonly url: string;
  /**
   * Legible, para que las aserciones de filtros no tengan que escribirse
   * escapadas. No sirve para comprobar el escapado: lo deshace.
   */
  readonly urlLegible: string;
  readonly metodo: string;
  readonly cuerpo: Record<string, unknown> | null;
}

function montar(respuestas: { estado: number; cuerpo: unknown }[] = []) {
  const peticiones: PeticionRegistrada[] = [];

  const transporte = (async (url: string | URL | Request, init?: RequestInit) => {
    peticiones.push({
      url: String(url),
      urlLegible: decodeURIComponent(String(url)),
      metodo: init?.method ?? 'GET',
      cuerpo: typeof init?.body === 'string' ? JSON.parse(init.body) : null,
    });
    const siguiente = respuestas.shift() ?? { estado: 200, cuerpo: [] };
    return {
      status: siguiente.estado,
      text: async () => JSON.stringify(siguiente.cuerpo),
    } as Response;
  }) as typeof fetch;

  const rest = crearClienteRest({
    transporte,
    proveerToken: async () => 'token-de-prueba',
    url: 'https://ejemplo.supabase.co',
    claveAnonima: 'anonima',
  });

  return {
    peticiones,
    iglesia: crearRepositorioIglesia(rest),
    comparticion: crearRepositorioComparticion(rest),
    notificaciones: crearRepositorioNotificaciones(rest),
  };
}

describe('iglesia', () => {
  it('el código se pregunta a una función: las iglesias no se listan', async () => {
    const { iglesia, peticiones } = montar([{ estado: 200, cuerpo: [{ id: 'i1' }] }]);

    expect(await iglesia.buscarPorCodigo('mi-iglesia')).toEqual({ id: 'i1' });
    expect(peticiones).toHaveLength(1);
    expect(peticiones[0]?.url).toContain('/rpc/iglesia_por_codigo');
    expect(peticiones[0]?.cuerpo).toEqual({ p_codigo: 'mi-iglesia' });
  });

  it('con un servidor sin la 0039 se busca en la tabla, y el código se escapa', async () => {
    const { iglesia, peticiones } = montar([
      { estado: 404, cuerpo: { code: 'PGRST202' } },
      { estado: 200, cuerpo: [{ id: 'i1' }] },
    ]);

    expect(await iglesia.buscarPorCodigo('mi-iglesia&select=*')).toEqual({ id: 'i1' });
    // Sin escapar, un código con `&` inyectaría parámetros en la consulta.
    expect(peticiones[1]?.url).not.toContain('mi-iglesia&select=*');
    expect(peticiones[1]?.url).toContain('mi-iglesia%26select');
  });

  it('si buscar falla por otra cosa, no se busca dos veces', async () => {
    const { iglesia, peticiones } = montar([{ estado: 503, cuerpo: null }]);
    await expect(iglesia.buscarPorCodigo('mi-iglesia')).rejects.toMatchObject({
      codigo: 'REST_503',
    });
    expect(peticiones).toHaveLength(1);
  });

  it('un grupo que se cerró no se da por bueno para compartir en él', async () => {
    const { iglesia, peticiones } = montar();
    await iglesia.gruposPorId(['g1', 'g2']);
    expect(peticiones[0]?.urlLegible).toContain('id=in.(g1,g2)&status=eq.active');
  });

  it('unirse pide estar pendiente, y no dice con qué rol', async () => {
    const { iglesia, peticiones } = montar([
      { estado: 201, cuerpo: [{ id: 'm1', membership_status: 'pending' }] },
    ]);

    await iglesia.solicitarIngreso({
      iglesiaId: 'iglesia-1',
      usuarioId: USUARIO,
      nombre: 'Marta',
    });

    // Volver a pedirlo es la misma fila: con el rol aquí, se lo cambiaría.
    expect(peticiones[0]?.cuerpo).toEqual({
      church_id: 'iglesia-1',
      user_id: USUARIO,
      membership_status: 'pending',
      display_name: 'Marta',
    });
    expect(peticiones[0]?.urlLegible).toContain('on_conflict=church_id,user_id');
  });

  it('cambiar el nombre solo alcanza lo propio', async () => {
    const { iglesia, peticiones } = montar();
    await iglesia.cambiarNombre({ membresiaId: 'm1', usuarioId: USUARIO, nombre: 'Marta R.' });

    expect(peticiones[0]?.metodo).toBe('PATCH');
    expect(peticiones[0]?.urlLegible).toContain(`id=eq.m1&user_id=eq.${USUARIO}`);
    expect(peticiones[0]?.cuerpo).toEqual({ display_name: 'Marta R.' });
  });

  it.each([
    ['responderIngreso', 'church_memberships', 'membership_status', 'active', 'inactive'],
    ['responderGrupo', 'group_memberships', 'status', 'active', 'left'],
    ['responderMentoria', 'mentor_relationships', 'status', 'active', 'rejected'],
  ] as const)('%s solo contesta a lo que sigue pendiente', async (metodo, tabla, campo, si, no) => {
    const { iglesia, peticiones } = montar();
    await iglesia[metodo]('s1', true);
    await iglesia[metodo]('s1', false);

    for (const { metodo: verbo, urlLegible } of peticiones) {
      expect(verbo).toBe('PATCH');
      // Sin esto, contestar tarde volvería a meter a quien ya se fue.
      expect(urlLegible).toMatch(new RegExp(`/${tabla}\\?id=eq\\.s1&${campo}=eq\\.pending$`));
    }
    expect(peticiones.map((una) => una.cuerpo)).toEqual([{ [campo]: si }, { [campo]: no }]);
  });

  it.each([
    ['nombresDe', []],
    ['gruposPorId', []],
  ] as const)('%s de nadie no pregunta por todo', async (metodo, ids) => {
    const { iglesia, peticiones } = montar();
    expect(await iglesia[metodo](ids)).toEqual([]);
    expect(peticiones).toHaveLength(0);
  });

  it('se piden los nombres de quien está dentro, y nada más de esa persona', async () => {
    const { iglesia, peticiones } = montar();
    await iglesia.nombresDe(['a', 'b']);
    await iglesia.quienesSirven('iglesia-1');

    expect(peticiones[0]?.urlLegible).toContain('user_id=in.(a,b)&membership_status=eq.active');
    expect(peticiones[1]?.urlLegible).toContain(
      'church_id=eq.iglesia-1&membership_status=eq.active&role=not.in.(visitor,member)',
    );
    for (const { urlLegible } of peticiones) {
      expect(urlLegible).toContain('select=church_id,user_id,role,display_name');
    }
  });

  it('un grupo se pide pendiente, y pedirlo dos veces es pedirlo una', async () => {
    const { iglesia, peticiones } = montar([{ estado: 201, cuerpo: null }]);
    await iglesia.pedirGrupo({ grupoId: 'g1', usuarioId: USUARIO });
    await iglesia.salirDelGrupo({ membresiaId: 'mg1', usuarioId: USUARIO });
    await iglesia.misGrupos(USUARIO);
    await iglesia.solicitudesDeGrupo(USUARIO);
    await iglesia.solicitudesDeIngreso('iglesia-1');

    expect(peticiones[0]?.urlLegible).toContain('on_conflict=group_id,user_id');
    expect(peticiones[0]?.cuerpo).toEqual({ group_id: 'g1', user_id: USUARIO, status: 'pending' });
    expect(peticiones[1]?.urlLegible).toContain(`id=eq.mg1&user_id=eq.${USUARIO}`);
    expect(peticiones[1]?.cuerpo).toEqual({ status: 'left' });
    expect(peticiones[2]?.urlLegible).toContain(`user_id=eq.${USUARIO}&status=in.(pending,active)`);
    expect(peticiones[3]?.urlLegible).toContain(`status=eq.pending&user_id=neq.${USUARIO}`);
    expect(peticiones[4]?.urlLegible).toContain(
      'church_id=eq.iglesia-1&membership_status=eq.pending',
    );
  });

  it('un acompañamiento lo pide quien va a ser acompañado', async () => {
    const { iglesia, peticiones } = montar([{ estado: 201, cuerpo: null }]);
    await iglesia.pedirMentoria({ iglesiaId: 'iglesia-1', mentorId: 'elisa', usuarioId: USUARIO });

    expect(peticiones[0]?.cuerpo).toEqual({
      church_id: 'iglesia-1',
      mentor_user_id: 'elisa',
      mentee_user_id: USUARIO,
    });
  });

  it('abandonar filtra también por usuario y marca, no borra', async () => {
    const { iglesia, peticiones } = montar([{ estado: 200, cuerpo: [{ id: 'm1' }] }]);

    await iglesia.abandonar({ membresiaId: 'm1', usuarioId: USUARIO });

    expect(peticiones[0]?.metodo).toBe('PATCH');
    expect(peticiones[0]?.urlLegible).toContain(`user_id=eq.${USUARIO}`);
    expect(peticiones[0]?.cuerpo).toEqual({ membership_status: 'left' });
  });

  it('sin identificadores no consulta iglesias en vez de pedirlas todas', async () => {
    const { iglesia, peticiones } = montar();

    expect(await iglesia.iglesiasPorId([])).toEqual([]);
    // Una lista vacía en `in.()` traería el catálogo entero.
    expect(peticiones).toHaveLength(0);
  });

  it('un error del servidor se convierte en ErrorApp, no en lista vacía', async () => {
    const { iglesia } = montar([{ estado: 500, cuerpo: { code: 'PGRST000' } }]);

    await expect(iglesia.grupos('iglesia-1')).rejects.toMatchObject({ name: 'ErrorApp' });
  });

  it('una respuesta vacía al solicitar ingreso falla en vez de inventar la membresía', async () => {
    // 200 con cero filas es lo que devuelve PostgREST cuando la política
    // rechaza la escritura sin dar error. Devolver `null` haría que la
    // pantalla dijera «solicitud enviada» sin que exista.
    const { iglesia } = montar([{ estado: 200, cuerpo: [] }]);

    await expect(
      iglesia.solicitarIngreso({ iglesiaId: 'iglesia-1', usuarioId: USUARIO, nombre: 'Marta' }),
    ).rejects.toMatchObject({ name: 'ErrorApp' });
  });

  it('los eventos son los programados y los cancelados, en orden de calendario', async () => {
    const { iglesia, peticiones } = montar([
      { estado: 200, cuerpo: [{ id: 'mañana' }, { id: 'ayer' }] },
    ]);

    expect(await iglesia.eventos('iglesia-1')).toEqual([{ id: 'ayer' }, { id: 'mañana' }]);
    expect(peticiones[0]?.urlLegible).toContain('status=in.(scheduled,cancelled)');
    // Si pasan de los que caben en una respuesta, faltan los antiguos.
    expect(peticiones[0]?.urlLegible).toContain('order=starts_at.desc');
  });

  it('de las plazas se pregunta cuántas quedan, y nada más', async () => {
    const { iglesia, peticiones } = montar([
      { estado: 200, cuerpo: [{ event_id: 'e1', libres: 3 }] },
    ]);

    expect(await iglesia.plazasLibres('iglesia-1')).toEqual([{ event_id: 'e1', libres: 3 }]);
    expect(peticiones[0]?.urlLegible).toContain('/rpc/plazas_libres');
    expect(peticiones[0]?.cuerpo).toEqual({ p_church_id: 'iglesia-1' });
  });

  it('los sermones son los publicados: un borrador no se enseña como si lo estuviera', async () => {
    const { iglesia, peticiones } = montar();

    await iglesia.sermones('iglesia-1');

    // Al liderazgo la política le daría también los suyos sin publicar.
    expect(peticiones[0]?.urlLegible).toContain('publication_status=eq.published');
    expect(peticiones[0]?.urlLegible).toContain('order=sermon_date.desc.nullslast');
  });

  it('inscribirse es idempotente: pulsar dos veces no crea dos plazas', async () => {
    const { iglesia, peticiones } = montar([{ estado: 201, cuerpo: [{ id: 'i1' }] }]);

    await iglesia.inscribirse({ eventoId: 'e1', usuarioId: USUARIO });

    expect(peticiones[0]?.urlLegible).toContain('on_conflict=event_id,user_id');
    expect(peticiones[0]?.cuerpo).toMatchObject({ status: 'registered' });
  });

  it('anular la inscripción la marca, no la borra, y solo la propia', async () => {
    const { iglesia, peticiones } = montar([{ estado: 200, cuerpo: [{ id: 'i1' }] }]);

    await iglesia.anularInscripcion({ eventoId: 'e1', usuarioId: USUARIO });

    // Invariante 6: nada se borra de verdad.
    expect(peticiones[0]?.metodo).toBe('PATCH');
    expect(peticiones[0]?.urlLegible).toContain(`user_id=eq.${USUARIO}`);
    expect(peticiones[0]?.cuerpo).toEqual({ status: 'cancelled' });
  });

  it('solo las inscripciones vigentes cuentan como «voy»', async () => {
    const { iglesia, peticiones } = montar();

    await iglesia.misInscripciones(USUARIO);

    expect(peticiones[0]?.urlLegible).toContain('status=eq.registered');
  });

  it('las mentorías se ven desde los dos lados de la relación', async () => {
    const { iglesia, peticiones } = montar();

    await iglesia.mentorias(USUARIO);

    expect(peticiones[0]?.urlLegible).toContain(
      `or=(mentor_user_id.eq.${USUARIO},mentee_user_id.eq.${USUARIO})`,
    );
  });

  it('cualquiera de los dos puede terminar la mentoría, y queda fecha', async () => {
    const { iglesia, peticiones } = montar([{ estado: 200, cuerpo: [{ id: 'r1' }] }]);

    await iglesia.terminarMentoria({ mentoriaId: 'r1', usuarioId: USUARIO });

    // Si el filtro fuera solo `mentee_user_id`, el mentor quedaría atrapado en
    // una relación que ya no quiere; si fuera solo `mentor_user_id`, el
    // acompañado no podría salirse.
    expect(peticiones[0]?.urlLegible).toContain(
      `or=(mentor_user_id.eq.${USUARIO},mentee_user_id.eq.${USUARIO})`,
    );
    expect(peticiones[0]?.cuerpo).toMatchObject({ status: 'ended' });
    expect(peticiones[0]?.cuerpo?.ended_at).toEqual(expect.any(String));
  });

  it('varias iglesias se piden de una vez, no una por una', async () => {
    const { iglesia, peticiones } = montar([{ estado: 200, cuerpo: [{ id: 'a' }, { id: 'b' }] }]);

    expect(await iglesia.iglesiasPorId(['a', 'b'])).toHaveLength(2);
    expect(peticiones).toHaveLength(1);
    expect(peticiones[0]?.urlLegible).toContain('id=in.(a,b)');
  });

  it('mis membresías se piden por usuario, no todas las de la iglesia', async () => {
    const { iglesia, peticiones } = montar();

    await iglesia.misMembresias(USUARIO);

    expect(peticiones[0]?.urlLegible).toContain(`user_id=eq.${USUARIO}`);
  });
});

describe('lo que se comparte', () => {
  const POR_EL_GRUPO = { via: 'group', id: 'g1' } as const;

  it('publicar la clave es un upsert: es siempre la misma', async () => {
    const { comparticion, peticiones } = montar([{ estado: 201, cuerpo: null }]);
    await comparticion.publicarClave({ usuarioId: USUARIO, publicaBase64: 'publica' });

    expect(peticiones[0]?.urlLegible).toContain('on_conflict=user_id');
    expect(peticiones[0]?.cuerpo).toEqual({
      user_id: USUARIO,
      public_key: 'publica',
      algorithm: 'x25519',
    });
  });

  it('a quién llegaría lo dice el servidor, no una lista de claves', async () => {
    const personas = [{ user_id: 'elisa', public_key: null }];
    const { comparticion, peticiones } = montar([{ estado: 200, cuerpo: personas }]);

    expect(await comparticion.destinatarios(POR_EL_GRUPO)).toEqual(personas);
    expect(peticiones[0]?.urlLegible).toMatch(/\/rpc\/destinatarios_de_comparticion$/);
    expect(peticiones[0]?.cuerpo).toEqual({ p_via: 'group', p_via_id: 'g1' });
  });

  it('todas las copias van en una sola petición: o llegan todas o ninguna', async () => {
    const { comparticion, peticiones } = montar([{ estado: 201, cuerpo: null }]);
    const copia = (destinatarioId: string) => ({
      destinatarioId,
      cargaCifrada: `cifrado-${destinatarioId}`,
      efimeraPublica: `efimera-${destinatarioId}`,
      nonce: `nonce-${destinatarioId}`,
    });

    await comparticion.compartir({
      peticionId: 'p1',
      usuarioId: USUARIO,
      camino: POR_EL_GRUPO,
      copias: [copia('ana'), copia('elisa')],
      caducaEn: '2026-09-01T00:00:00.000Z',
    });

    expect(peticiones).toHaveLength(1);
    expect(peticiones[0]?.cuerpo).toEqual(
      ['ana', 'elisa'].map((quien) => ({
        prayer_id: 'p1',
        owner_user_id: USUARIO,
        recipient_user_id: quien,
        shared_via: 'group',
        shared_via_id: 'g1',
        encrypted_shared_payload: `cifrado-${quien}`,
        encrypted_content_key: `efimera-${quien}`,
        nonce: `nonce-${quien}`,
        expires_at: '2026-09-01T00:00:00.000Z',
      })),
    );
  });

  it('retirar alcanza a todas las personas de ese sitio, y solo lo propio', async () => {
    const { comparticion, peticiones } = montar([{ estado: 204, cuerpo: null }]);
    await comparticion.retirar({ peticionId: 'p1', usuarioId: USUARIO, camino: POR_EL_GRUPO });

    expect(peticiones[0]?.metodo).toBe('PATCH');
    expect(peticiones[0]?.urlLegible).toContain(
      `prayer_id=eq.p1&owner_user_id=eq.${USUARIO}&shared_via=eq.group&shared_via_id=eq.g1`,
    );
    expect(peticiones[0]?.cuerpo).toEqual({ revoked_at: expect.any(String) });
  });

  it('dónde está compartida cuenta solo lo propio que sigue en pie', async () => {
    const { comparticion, peticiones } = montar();
    await comparticion.copiasDe({ peticionId: 'p1', usuarioId: USUARIO });

    // Sin el filtro de quién comparte saldrían también las recibidas.
    expect(peticiones[0]?.urlLegible).toContain(
      `prayer_id=eq.p1&owner_user_id=eq.${USUARIO}&revoked_at=is.null`,
    );
  });

  it('las recibidas no son las enviadas, que también se pueden leer', async () => {
    const { comparticion, peticiones } = montar();
    await comparticion.recibidas(USUARIO);

    expect(peticiones[0]?.urlLegible).toContain(`recipient_user_id=eq.${USUARIO}`);
    expect(peticiones[0]?.urlLegible).toContain('order=created_at.desc&limit=200');
  });

  it('lo que hace quien recibe lleva la copia, nunca quién la envió', async () => {
    const { comparticion, peticiones } = montar(
      Array.from({ length: 4 }, () => ({ estado: 204, cuerpo: null })),
    );
    await comparticion.quitarDeMiLista(['c1', 'c2']);
    await comparticion.dejarDeRecibir('c1');
    await comparticion.avisarDeAbuso({ copiaId: 'c1', motivo: 'hate', dejarDeRecibir: false });
    await comparticion.volverARecibir('ana');

    expect(
      peticiones.map(({ urlLegible, cuerpo }) => [urlLegible.split('/rpc/')[1], cuerpo]),
    ).toEqual([
      ['quitar_de_mi_lista', { p_copias: ['c1', 'c2'] }],
      ['dejar_de_recibir', { p_copia: 'c1' }],
      ['avisar_de_abuso', { p_copia: 'c1', p_motivo: 'hate', p_dejar_de_recibir: false }],
      ['volver_a_recibir', { p_persona: 'ana' }],
    ]);
  });

  it('de quién no se recibe es una lista de personas', async () => {
    const { comparticion } = montar([{ estado: 200, cuerpo: [{ blocked_user_id: 'ana' }] }]);
    expect(await comparticion.sinRecibirDe()).toEqual(['ana']);
  });

  it('una petición en la papelera no cuenta como subida', async () => {
    const { comparticion, peticiones } = montar([
      { estado: 200, cuerpo: [] },
      { estado: 200, cuerpo: [{ id: 'p1' }] },
    ]);

    expect(await comparticion.estaEnLaNube('p1')).toBe(false);
    expect(await comparticion.estaEnLaNube('p1')).toBe(true);
    expect(peticiones[0]?.urlLegible).toContain('id=eq.p1&deleted_at=is.null');
  });

  it.each([
    ['publicarClave', { usuarioId: USUARIO, publicaBase64: 'publica' }],
    ['destinatarios', POR_EL_GRUPO],
    ['estaEnLaNube', 'p1'],
    ['copiasDe', { peticionId: 'p1', usuarioId: USUARIO }],
    ['retirar', { peticionId: 'p1', usuarioId: USUARIO, camino: POR_EL_GRUPO }],
    ['recibidas', USUARIO],
    ['sinRecibirDe', undefined],
    ['quitarDeMiLista', ['c1']],
    ['dejarDeRecibir', 'c1'],
    ['volverARecibir', 'ana'],
    ['avisarDeAbuso', { copiaId: 'c1', motivo: 'hate', dejarDeRecibir: true }],
    [
      'compartir',
      { peticionId: 'p1', usuarioId: USUARIO, camino: POR_EL_GRUPO, copias: [], caducaEn: null },
    ],
  ] as const)('si %s falla, se dice: callarlo sería darlo por hecho', async (metodo, con) => {
    const { comparticion } = montar([{ estado: 500, cuerpo: { code: 'PGRST000' } }]);
    await expect(
      (comparticion[metodo] as (con: unknown) => Promise<unknown>)(con),
    ).rejects.toMatchObject({ name: 'ErrorApp', codigo: 'REST_500' });
  });
});

describe('notificaciones', () => {
  it('se leen las propias, de la más reciente a la más antigua', async () => {
    const { notificaciones, peticiones } = montar();

    await notificaciones.listar(USUARIO);

    expect(peticiones[0]?.urlLegible).toContain(`user_id=eq.${USUARIO}`);
    expect(peticiones[0]?.urlLegible).toContain('order=created_at.desc');
  });

  it('un error al listar se propaga en vez de aparentar bandeja vacía', async () => {
    const { notificaciones } = montar([{ estado: 500, cuerpo: { code: 'PGRST000' } }]);

    await expect(notificaciones.listar(USUARIO)).rejects.toMatchObject({ name: 'ErrorApp' });
  });

  it('un error al marcar como leída se propaga: si no, volvería a aparecer', async () => {
    const { notificaciones } = montar([{ estado: 500, cuerpo: { code: 'PGRST000' } }]);

    await expect(
      notificaciones.marcarLeida({ usuarioId: USUARIO, notificacionId: 'n1' }),
    ).rejects.toMatchObject({ name: 'ErrorApp' });
  });

  it('marcar como leída filtra también por usuario', async () => {
    const { notificaciones, peticiones } = montar([{ estado: 200, cuerpo: [{ id: 'n1' }] }]);

    await notificaciones.marcarLeida({ usuarioId: USUARIO, notificacionId: 'n1' });

    expect(peticiones[0]?.metodo).toBe('PATCH');
    expect(peticiones[0]?.urlLegible).toContain(`user_id=eq.${USUARIO}`);
    expect(peticiones[0]?.cuerpo?.read_at).toEqual(expect.any(String));
  });

  it('el token push se guarda en el dispositivo, no en el perfil', async () => {
    // Es del dispositivo: se revoca con él y se borra al cerrar sesión.
    const { notificaciones, peticiones } = montar([{ estado: 200, cuerpo: [{ id: 'd1' }] }]);

    await notificaciones.guardarTokenPush({
      usuarioId: USUARIO,
      dispositivoId: 'd1',
      token: 'token-de-push',
    });

    expect(peticiones[0]?.urlLegible).toContain('/devices?id=eq.d1');
    expect(peticiones[0]?.urlLegible).toContain(`user_id=eq.${USUARIO}`);
    expect(peticiones[0]?.cuerpo).toMatchObject({ push_token: 'token-de-push' });
  });

  it('cerrar sesión borra el token mandando null', async () => {
    const { notificaciones, peticiones } = montar([{ estado: 200, cuerpo: [{ id: 'd1' }] }]);

    await notificaciones.guardarTokenPush({
      usuarioId: USUARIO,
      dispositivoId: 'd1',
      token: null,
    });

    expect(peticiones[0]?.cuerpo?.push_token).toBeNull();
  });

  it('un error al guardar el token no lo repite en el mensaje', async () => {
    // El contexto de un ErrorApp acaba en telemetría; un token ahí sería
    // justo lo que el invariante 2 prohíbe.
    const { notificaciones } = montar([{ estado: 500, cuerpo: { code: 'PGRST000' } }]);

    try {
      await notificaciones.guardarTokenPush({
        usuarioId: USUARIO,
        dispositivoId: 'd1',
        token: 'token-secretisimo',
      });
      throw new Error('debería haber fallado');
    } catch (causa) {
      expect(JSON.stringify(causa)).not.toContain('token-secretisimo');
      expect((causa as { contexto: unknown }).contexto).toMatchObject({
        operacion: 'guardar:push_token',
      });
    }
  });
});

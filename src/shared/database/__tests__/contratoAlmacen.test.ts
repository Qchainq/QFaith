// Contrato del almacén local.
//
// La misma batería se ejecuta contra las dos implementaciones. Importa
// porque el motor de sincronización se prueba contra la de memoria y se
// ejecuta contra la de SQLite: si divergieran, la aplicación se comportaría
// en el dispositivo de forma distinta a como está probada.
//
// La de SQLite corre sobre un motor real, no sobre un doble.
import { crearAlmacenEnMemoria } from '../almacenEnMemoria';
import { crearAlmacenSqlite } from '../almacenSqlite';
import { crearEjecutorNodeSqlite } from '@shared/testing/ejecutorNodeSqlite';
import type {
  AlmacenLocal,
  BorradorLocal,
  ConflictoLocal,
  Descarga,
  RegistroLocal,
} from '../tipos';

const USUARIO = '11111111-1111-4111-8111-111111111111';
const TIPO = 'journal_entries';

function sobreFalso(marca: string) {
  return {
    encryptedPayload: `criptograma-${marca}`,
    encryptionVersion: 1,
    keyId: '55555555-5555-4555-8555-555555555555',
    nonce: `nonce-${marca}`,
    contentHash: `hash-${marca}`,
  };
}

function registro(parciales: Partial<RegistroLocal> & { id: string }): RegistroLocal {
  return {
    usuarioId: USUARIO,
    tipoEntidad: TIPO,
    sobre: sobreFalso(parciales.id),
    metadatos: { entry_type: 'gratitude', entry_date: '2026-07-31' },
    version: 1,
    revisionRemota: 0,
    estado: 'nuevo',
    creadoEn: '2026-07-31T10:00:00.000Z',
    actualizadoEn: '2026-07-31T10:00:00.000Z',
    eliminadoEn: null,
    dispositivoId: 'movil-1',
    ...parciales,
  };
}

function conflicto(id: string, entidadId: string): ConflictoLocal {
  return {
    id,
    usuarioId: USUARIO,
    tipoEntidad: TIPO,
    entidadId,
    versionLocal: 3,
    versionRemota: 4,
    sobreLocal: sobreFalso('local'),
    sobreRemoto: sobreFalso('remoto'),
    creadoEn: '2026-07-31T11:00:00.000Z',
  };
}

const descarga = (id: string, extra: Partial<Descarga> = {}): Descarga => ({
  tipo: 'reading_plans',
  id,
  sobre: sobreFalso(id),
  descargadoEn: '2026-07-31T12:00:00.000Z',
  ...extra,
});

const borrador = (clave: string, extra: Partial<BorradorLocal> = {}): BorradorLocal => ({
  tipo: TIPO,
  clave,
  sobre: sobreFalso(clave),
  guardadoEn: '2026-07-31T12:00:00.000Z',
  ...extra,
});

const IMPLEMENTACIONES: readonly {
  nombre: string;
  crear: () => Promise<AlmacenLocal>;
}[] = [
  { nombre: 'en memoria', crear: async () => crearAlmacenEnMemoria() },
  { nombre: 'SQLite', crear: () => crearAlmacenSqlite(crearEjecutorNodeSqlite(), USUARIO) },
];

describe.each(IMPLEMENTACIONES)('almacén $nombre', ({ crear }) => {
  let almacen: AlmacenLocal;

  beforeEach(async () => {
    almacen = await crear();
  });

  describe('guardar y recuperar', () => {
    it('devuelve el registro tal y como se guardó', async () => {
      const original = registro({ id: 'a' });
      await almacen.guardar(original);

      expect(await almacen.obtener(TIPO, 'a')).toEqual(original);
    });

    it('conserva el sobre y los metadatos con sus tipos', async () => {
      await almacen.guardar(
        registro({ id: 'a', metadatos: { texto: 'x', numero: 7, booleano: true, nulo: null } }),
      );

      const recuperado = await almacen.obtener(TIPO, 'a');
      expect(recuperado?.metadatos).toEqual({ texto: 'x', numero: 7, booleano: true, nulo: null });
      expect(recuperado?.sobre.encryptedPayload).toBe('criptograma-a');
    });

    it('guardar dos veces el mismo identificador actualiza en lugar de duplicar', async () => {
      await almacen.guardar(registro({ id: 'a' }));
      await almacen.guardar(registro({ id: 'a', version: 2, estado: 'modificado' }));

      expect(await almacen.listar(TIPO)).toHaveLength(1);
      expect((await almacen.obtener(TIPO, 'a'))?.version).toBe(2);
    });

    it('devuelve null cuando no existe', async () => {
      expect(await almacen.obtener(TIPO, 'inexistente')).toBeNull();
    });

    it('separa por tipo de entidad', async () => {
      await almacen.guardar(registro({ id: 'a' }));
      await almacen.guardar(registro({ id: 'a', tipoEntidad: 'prayers' }));

      expect(await almacen.listar(TIPO)).toHaveLength(1);
      expect(await almacen.listar('prayers')).toHaveLength(1);
    });
  });

  describe('listado', () => {
    it('oculta los eliminados salvo que se pidan', async () => {
      await almacen.guardar(registro({ id: 'vivo' }));
      await almacen.guardar(
        registro({ id: 'borrado', estado: 'eliminado', eliminadoEn: '2026-07-31T12:00:00.000Z' }),
      );

      expect(await almacen.listar(TIPO)).toHaveLength(1);
      expect(await almacen.listar(TIPO, { incluirEliminados: true })).toHaveLength(2);
    });

    it('ordena del más reciente al más antiguo', async () => {
      await almacen.guardar(registro({ id: 'antiguo', actualizadoEn: '2026-07-01T10:00:00.000Z' }));
      await almacen.guardar(registro({ id: 'nuevo', actualizadoEn: '2026-07-31T10:00:00.000Z' }));

      expect((await almacen.listar(TIPO)).map((fila) => fila.id)).toEqual(['nuevo', 'antiguo']);
    });

    it('se puede pedir solo lo que se ha tocado desde un día', async () => {
      const tocado = (id: string, actualizadoEn: string) =>
        almacen.guardar(registro({ id, actualizadoEn }));
      await tocado('antes', '2026-07-30T23:59:59.999Z');
      await tocado('ese día', '2026-07-31T00:00:00.000Z');
      await tocado('después', '2026-08-02T10:00:00.000Z');

      const desde = await almacen.listar(TIPO, { desde: '2026-07-31' });
      expect(desde.map(({ id }) => id)).toEqual(['después', 'ese día']);
    });

    it('un tipo sin registros devuelve lista vacía', async () => {
      expect(await almacen.listar('sermons')).toHaveLength(0);
    });
  });

  it.each([
    ['con algo', 'entrada-1'],
    ['suelto', null],
    ['no se sabe', undefined],
  ])('guarda con qué se fue a la papelera: %s', async (_caso, seFueCon) => {
    const eliminadoEn = '2026-08-01T10:00:00.000Z';
    await almacen.guardar(registro({ id: 'a', eliminadoEn, seFueCon }));
    expect((await almacen.obtener(TIPO, 'a'))?.seFueCon).toBe(seFueCon);

    // Y si vuelve, deja de estar apuntado.
    await almacen.guardar(registro({ id: 'a' }));
    expect((await almacen.obtener(TIPO, 'a'))?.seFueCon).toBeUndefined();
  });

  describe('la base de lo que está sin subir', () => {
    const base = {
      sobre: sobreFalso('confirmado'),
      metadatos: { is_favorite: true, schedule_config: { dias: [1, 3] } },
      eliminadoEn: null,
    };

    it('se guarda entera y se puede quitar', async () => {
      await almacen.guardar(registro({ id: 'a', base }));
      expect((await almacen.obtener(TIPO, 'a'))?.base).toEqual(base);

      await almacen.guardar(registro({ id: 'a', base: undefined }));
      expect((await almacen.obtener(TIPO, 'a'))?.base).toBeUndefined();
    });
  });

  describe('papelera', () => {
    it('junta lo borrado de todos los tipos, lo último primero', async () => {
      await almacen.guardar(registro({ id: 'a', eliminadoEn: '2026-08-01T00:00:00.000Z' }));
      await almacen.guardar(registro({ id: 'b' }));
      await almacen.guardar(
        registro({ id: 'c', tipoEntidad: 'prayers', eliminadoEn: '2026-08-02T00:00:00.000Z' }),
      );

      expect((await almacen.listarEliminados()).map(({ id }) => id)).toEqual(['c', 'a']);
    });

    it('quitar lo borra de verdad, con su conflicto, y nada más', async () => {
      await almacen.guardar(registro({ id: 'a' }));
      await almacen.guardar(registro({ id: 'a', tipoEntidad: 'prayers' }));
      await almacen.guardar(registro({ id: 'b' }));
      await almacen.guardarConflicto(conflicto('c1', 'a'));
      await almacen.guardarConflicto({ ...conflicto('c2', 'a'), tipoEntidad: 'prayers' });
      await almacen.guardarConflicto(conflicto('c3', 'b'));

      await almacen.quitar(TIPO, 'a');

      expect(await almacen.obtener(TIPO, 'a')).toBeNull();
      expect(await almacen.obtener('prayers', 'a')).not.toBeNull();
      expect(await almacen.obtener(TIPO, 'b')).not.toBeNull();
      expect((await almacen.listarConflictos()).map(({ id }) => id)).toEqual(['c2', 'c3']);
    });
  });

  describe('lo detenido', () => {
    it('solo lo que espera una decisión, lo más antiguo primero', async () => {
      await almacen.guardar(
        registro({ id: 'a', estado: 'conflicto', actualizadoEn: '2026-08-02T00:00:00.000Z' }),
      );
      await almacen.guardar(registro({ id: 'b', estado: 'modificado' }));
      await almacen.guardar(
        registro({ id: 'c', estado: 'conflicto', actualizadoEn: '2026-08-01T00:00:00.000Z' }),
      );

      expect((await almacen.listarDetenidos()).map(({ id }) => id)).toEqual(['c', 'a']);
    });
  });

  describe('cola de envío', () => {
    it('respeta el orden eliminar, actualizar, crear', async () => {
      await almacen.guardar(registro({ id: 'nuevo', estado: 'nuevo' }));
      await almacen.guardar(registro({ id: 'modificado', estado: 'modificado' }));
      await almacen.guardar(registro({ id: 'eliminado', estado: 'eliminado' }));
      await almacen.guardar(registro({ id: 'pendiente', estado: 'pendiente' }));

      expect((await almacen.pendientesDeEnvio()).map((fila) => fila.id)).toEqual([
        'eliminado',
        'modificado',
        'nuevo',
        'pendiente',
      ]);
    });

    it('a igualdad de estado respeta el orden en que el usuario hizo los cambios', async () => {
      await almacen.guardar(
        registro({ id: 'segundo', estado: 'nuevo', actualizadoEn: '2026-07-31T10:00:02.000Z' }),
      );
      await almacen.guardar(
        registro({ id: 'primero', estado: 'nuevo', actualizadoEn: '2026-07-31T10:00:01.000Z' }),
      );

      expect((await almacen.pendientesDeEnvio()).map((fila) => fila.id)).toEqual([
        'primero',
        'segundo',
      ]);
    });

    it('deja fuera lo ya sincronizado y lo que está en conflicto', async () => {
      await almacen.guardar(registro({ id: 'sincronizado', estado: 'sincronizado' }));
      await almacen.guardar(registro({ id: 'conflicto', estado: 'conflicto' }));

      expect(await almacen.pendientesDeEnvio()).toHaveLength(0);
    });
  });

  it('corrige cuándo se escribió algo, si resulta que fue antes', async () => {
    // Quien lo baja de otro teléfono puede no saberlo hasta más tarde.
    await almacen.guardar(registro({ id: 'a', creadoEn: '2026-08-05T10:00:00.000Z' }));
    await almacen.guardar(registro({ id: 'a', creadoEn: '2026-08-01T10:00:00.000Z' }));

    expect((await almacen.obtener(TIPO, 'a'))?.creadoEn).toBe('2026-08-01T10:00:00.000Z');
  });

  describe('conflictos', () => {
    it('guarda, lista y elimina', async () => {
      await almacen.guardarConflicto(conflicto('c1', 'a'));

      const guardados = await almacen.listarConflictos();
      expect(guardados).toHaveLength(1);
      expect(guardados[0]).toEqual(conflicto('c1', 'a'));

      await almacen.eliminarConflicto('c1');
      expect(await almacen.listarConflictos()).toHaveLength(0);
    });

    it('conserva las dos versiones cifradas', async () => {
      await almacen.guardarConflicto(conflicto('c1', 'a'));

      const [guardado] = await almacen.listarConflictos();
      expect(guardado?.sobreLocal.encryptedPayload).toBe('criptograma-local');
      expect(guardado?.sobreRemoto.encryptedPayload).toBe('criptograma-remoto');
    });

    it('guardarlo otra vez lo pone al día en vez de duplicarlo', async () => {
      await almacen.guardarConflicto(conflicto('c1', 'a'));
      const masReciente = {
        ...conflicto('c1', 'a'),
        versionRemota: 9,
        sobreLocal: sobreFalso('local-nuevo'),
        sobreRemoto: sobreFalso('remoto-nuevo'),
        metadatosRemotos: { is_favorite: true },
        eliminadoRemotoEn: '2026-08-01T00:00:00.000Z',
        actualizadoRemotoEn: '2026-08-01T10:00:00.000Z',
        otraDeAqui: true as const,
      };
      await almacen.guardarConflicto(masReciente);

      expect(await almacen.listarConflictos()).toEqual([masReciente]);
    });

    it('eliminar uno que no existe no rompe nada', async () => {
      await expect(almacen.eliminarConflicto('inexistente')).resolves.toBeUndefined();
    });
  });

  describe('cursor de sincronización', () => {
    it('empieza en cero', async () => {
      expect(await almacen.leerCursorSincronizacion()).toBe(0);
    });

    it('avanza y se conserva', async () => {
      await almacen.escribirCursorSincronizacion(42);
      expect(await almacen.leerCursorSincronizacion()).toBe(42);
    });

    it('nunca retrocede', async () => {
      await almacen.escribirCursorSincronizacion(42);
      await almacen.escribirCursorSincronizacion(7);

      expect(await almacen.leerCursorSincronizacion()).toBe(42);
    });

    it('compara como número y no como texto', async () => {
      // Comparando cadenas, «9» sería mayor que «10» y el cursor se quedaría
      // atascado saltándose cambios.
      await almacen.escribirCursorSincronizacion(9);
      await almacen.escribirCursorSincronizacion(10);

      expect(await almacen.leerCursorSincronizacion()).toBe(10);
    });

    it('haber traído algo no es haberlo traído todo', async () => {
      await almacen.escribirCursorSincronizacion(42);
      expect(await almacen.seTrajoTodo()).toBe(false);
      await almacen.anotarQueSeTrajoTodo();
      await almacen.anotarQueSeTrajoTodo();
      expect(await almacen.seTrajoTodo()).toBe(true);
    });
  });

  describe('descargas', () => {
    it('se guardan por tipo y se leen enteras', async () => {
      await almacen.guardarDescargas([descarga('a')]);
      await almacen.guardarDescargas([descarga('a', { tipo: 'otra_cosa' })]);

      expect(await almacen.listarDescargas('reading_plans')).toEqual([descarga('a')]);
      expect(await almacen.listarDescargas('nada')).toEqual([]);
    });

    it('bajar lo mismo otra vez lo sustituye', async () => {
      const nueva = descarga('a', {
        sobre: sobreFalso('corregido'),
        descargadoEn: '2026-08-01T12:00:00.000Z',
      });
      await almacen.guardarDescargas([descarga('a')]);
      await almacen.guardarDescargas([nueva]);

      expect(await almacen.listarDescargas('reading_plans')).toEqual([nueva]);
    });

    it('varias de una vez, y cada una se encuentra por su nombre', async () => {
      await almacen.guardarDescargas([descarga('a'), descarga('b'), descarga('c')]);

      expect(await almacen.listarDescargas('reading_plans')).toHaveLength(3);
      expect(await almacen.obtenerDescarga('reading_plans', 'b')).toEqual(descarga('b'));
      expect(await almacen.obtenerDescarga('reading_plans', 'z')).toBeNull();
      expect(await almacen.obtenerDescarga('otra_cosa', 'b')).toBeNull();
    });

    it('guardar o quitar ninguna no es un error', async () => {
      await almacen.guardarDescargas([descarga('a')]);
      await almacen.guardarDescargas([]);
      await almacen.quitarDescargas([]);

      expect(await almacen.listarDescargas('reading_plans')).toHaveLength(1);
    });

    it('se quita una por su nombre, o todas las de un tipo', async () => {
      await almacen.guardarDescargas([
        descarga('a'),
        descarga('b'),
        descarga('a', { tipo: 'otra_cosa' }),
        descarga('b', { tipo: 'otra_cosa' }),
        descarga('a', { tipo: 'una_mas' }),
      ]);

      await almacen.quitarDescargas([{ tipo: 'reading_plans', id: 'a' }, { tipo: 'otra_cosa' }]);

      expect(await almacen.listarDescargas('reading_plans')).toEqual([descarga('b')]);
      expect(await almacen.listarDescargas('otra_cosa')).toEqual([]);
      expect(await almacen.listarDescargas('una_mas')).toHaveLength(1);
    });

    it('no son de nadie: ni se suben ni salen en ninguna lista', async () => {
      await almacen.guardarDescargas([descarga('a')]);

      expect(await almacen.pendientesDeEnvio()).toEqual([]);
      expect(await almacen.listar('reading_plans', { incluirEliminados: true })).toEqual([]);
    });
  });

  describe('borradores', () => {
    it('hay uno por formulario, y se lee entero', async () => {
      await almacen.guardarBorrador(borrador('nuevo'));
      await almacen.guardarBorrador(borrador('a'));
      await almacen.guardarBorrador(borrador('nuevo', { tipo: 'prayers' }));

      expect(await almacen.obtenerBorrador(TIPO, 'nuevo')).toEqual(borrador('nuevo'));
      expect(await almacen.obtenerBorrador('prayers', 'nuevo')).toEqual(
        borrador('nuevo', { tipo: 'prayers' }),
      );
      expect(await almacen.obtenerBorrador('prayers', 'a')).toBeNull();
    });

    it('el de ahora sustituye al de antes', async () => {
      const nuevo = borrador('a', {
        sobre: sobreFalso('más largo'),
        guardadoEn: '2026-07-31T12:05:00.000Z',
      });
      await almacen.guardarBorrador(borrador('a'));
      await almacen.guardarBorrador(nuevo);

      expect(await almacen.obtenerBorrador(TIPO, 'a')).toEqual(nuevo);
      expect(await almacen.listarBorradores()).toHaveLength(1);
    });

    it('se listan sin lo que llevan dentro, el último primero', async () => {
      await almacen.guardarBorrador(borrador('a', { guardadoEn: '2026-07-31T12:01:00.000Z' }));
      await almacen.guardarBorrador(borrador('b', { guardadoEn: '2026-07-31T12:03:00.000Z' }));
      await almacen.guardarBorrador(borrador('c', { guardadoEn: '2026-07-31T12:02:00.000Z' }));

      expect(await almacen.listarBorradores()).toEqual([
        { tipo: TIPO, clave: 'b', guardadoEn: '2026-07-31T12:03:00.000Z' },
        { tipo: TIPO, clave: 'c', guardadoEn: '2026-07-31T12:02:00.000Z' },
        { tipo: TIPO, clave: 'a', guardadoEn: '2026-07-31T12:01:00.000Z' },
      ]);
    });

    it('quitar uno no toca los demás', async () => {
      await almacen.guardarBorrador(borrador('a'));
      await almacen.guardarBorrador(borrador('b'));
      await almacen.guardarBorrador(borrador('a', { tipo: 'prayers' }));

      await almacen.quitarBorrador(TIPO, 'a');

      expect(await almacen.obtenerBorrador(TIPO, 'a')).toBeNull();
      expect(await almacen.listarBorradores()).toHaveLength(2);
    });

    it('no son contenido guardado: ni se suben ni salen en ninguna lista', async () => {
      await almacen.guardarBorrador(borrador('a'));

      expect(await almacen.pendientesDeEnvio()).toEqual([]);
      expect(await almacen.listar(TIPO, { incluirEliminados: true })).toEqual([]);
      expect(await almacen.obtener(TIPO, 'a')).toBeNull();
    });
  });

  describe('vaciar', () => {
    it('borra registros, conflictos, descargas, borradores y cursor', async () => {
      await almacen.guardarBorrador(borrador('a'));
      await almacen.guardarDescargas([descarga('a')]);
      await almacen.guardar(registro({ id: 'a' }));
      await almacen.guardarConflicto(conflicto('c1', 'a'));
      await almacen.escribirCursorSincronizacion(5);

      await almacen.vaciar();

      expect(await almacen.listar(TIPO, { incluirEliminados: true })).toHaveLength(0);
      expect(await almacen.listarConflictos()).toHaveLength(0);
      expect(await almacen.listarDescargas('reading_plans')).toHaveLength(0);
      expect(await almacen.listarBorradores()).toHaveLength(0);
      expect(await almacen.leerCursorSincronizacion()).toBe(0);
    });
  });
});

describe('persistencia en disco de SQLite', () => {
  it('los datos siguen ahí al volver a abrir la base', async () => {
    // Es la razón de ser de esta implementación: en memoria, cerrar la
    // aplicación borraría todo lo que el usuario ha escrito.
    const ejecutor = crearEjecutorNodeSqlite();
    const almacen = await crearAlmacenSqlite(ejecutor, USUARIO);
    await almacen.guardar(registro({ id: 'a' }));

    // Se vuelve a construir el almacén sobre la misma conexión, como haría
    // un arranque posterior sobre el mismo archivo.
    const reabierto = await crearAlmacenSqlite(ejecutor, USUARIO);

    expect(await reabierto.obtener(TIPO, 'a')).not.toBeNull();
    await ejecutor.cerrar();
  });

  it('crear el esquema dos veces no falla ni pierde datos', async () => {
    const ejecutor = crearEjecutorNodeSqlite();
    const primero = await crearAlmacenSqlite(ejecutor, USUARIO);
    await primero.guardar(registro({ id: 'a' }));

    await expect(crearAlmacenSqlite(ejecutor, USUARIO)).resolves.toBeDefined();
    expect(await primero.obtener(TIPO, 'a')).not.toBeNull();
    await ejecutor.cerrar();
  });
});

describe('las descargas que van juntas', () => {
  it('si una no entra, no entra ninguna', async () => {
    const ejecutor = crearEjecutorNodeSqlite();
    const almacen = await crearAlmacenSqlite(ejecutor, USUARIO);
    const rota = { ...descarga('b'), descargadoEn: null as unknown as string };

    await expect(almacen.guardarDescargas([descarga('a'), rota])).rejects.toThrow();

    expect(await almacen.listarDescargas('reading_plans')).toEqual([]);
    await ejecutor.cerrar();
  });

  it('el libro con más capítulos cabe en una sola vez', async () => {
    const ejecutor = crearEjecutorNodeSqlite();
    const almacen = await crearAlmacenSqlite(ejecutor, USUARIO);
    const muchas = Array.from({ length: 151 }, (_, i) => descarga(`PSA.${i}`));

    await almacen.guardarDescargas(muchas);

    expect(await almacen.listarDescargas('reading_plans')).toHaveLength(151);
    await ejecutor.cerrar();
  });
});

describe('una base creada por una versión anterior', () => {
  it('se pone al día al abrirla y sigue teniendo lo suyo', async () => {
    const ejecutor = crearEjecutorNodeSqlite();
    const anterior = await crearAlmacenSqlite(ejecutor, USUARIO);
    await anterior.guardarConflicto(conflicto('c1', 'a'));
    await anterior.guardar(registro({ id: 'a' }));
    await ejecutor.ejecutar('alter table conflictos drop column metadatos_remotos');
    await ejecutor.ejecutar('alter table conflictos drop column eliminado_remoto_en');
    await ejecutor.ejecutar('alter table conflictos drop column otra_de_aqui');
    await ejecutor.ejecutar('alter table registros drop column base');
    await ejecutor.ejecutar('alter table registros drop column se_fue_con');

    const almacen = await crearAlmacenSqlite(ejecutor, USUARIO);

    expect(await almacen.listarConflictos()).toEqual([conflicto('c1', 'a')]);
    expect(await almacen.obtener(TIPO, 'a')).toEqual(registro({ id: 'a' }));
    const nuevo = {
      ...conflicto('c2', 'b'),
      metadatosRemotos: { status: 'active' },
      eliminadoRemotoEn: '2026-08-01T00:00:00.000Z',
      otraDeAqui: true as const,
    };
    await almacen.guardarConflicto(nuevo);
    expect(await almacen.listarConflictos()).toContainEqual(nuevo);
  });
});

describe('hasta dónde se ha leído', () => {
  it('se vuelve a empezar si la versión nueva conoce algún tipo más', async () => {
    const ejecutor = crearEjecutorNodeSqlite();
    const anterior = await crearAlmacenSqlite(ejecutor, USUARIO, ['prayers', 'habits']);
    await anterior.escribirCursorSincronizacion(5000);

    const mismos = await crearAlmacenSqlite(ejecutor, USUARIO, ['habits', 'prayers']);
    expect(await mismos.leerCursorSincronizacion()).toBe(5000);

    const nueva = await crearAlmacenSqlite(ejecutor, USUARIO, ['habits', 'prayers', 'agenda']);
    expect(await nueva.leerCursorSincronizacion()).toBe(0);
    await nueva.escribirCursorSincronizacion(10);
    expect(await nueva.leerCursorSincronizacion()).toBe(10);
  });

  it('vaciar se lleva también lo que dejaron otras versiones, y nada de otra cuenta', async () => {
    const ejecutor = crearEjecutorNodeSqlite();
    const deAntes = await crearAlmacenSqlite(ejecutor, USUARIO);
    const deAhora = await crearAlmacenSqlite(ejecutor, USUARIO, ['prayers']);
    const deOtra = await crearAlmacenSqlite(ejecutor, `${USUARIO}-otra`, ['prayers']);
    for (const almacen of [deAntes, deAhora, deOtra]) {
      await almacen.escribirCursorSincronizacion(7);
    }

    await deAhora.vaciar();

    expect(await deAntes.leerCursorSincronizacion()).toBe(0);
    expect(await deAhora.leerCursorSincronizacion()).toBe(0);
    expect(await deOtra.leerCursorSincronizacion()).toBe(7);
  });
});

describe('dos cuentas en el mismo teléfono', () => {
  const OTRA = '22222222-2222-4222-8222-222222222222';
  const abrir = async () => {
    const ejecutor = crearEjecutorNodeSqlite();
    return {
      primera: await crearAlmacenSqlite(ejecutor, USUARIO),
      segunda: await crearAlmacenSqlite(ejecutor, OTRA),
    };
  };

  it('ninguna ve ni sube lo que dejó la otra', async () => {
    const { primera, segunda } = await abrir();
    await primera.guardar(registro({ id: 'a' }));
    await primera.guardarConflicto(conflicto('c1', 'a'));

    expect(await segunda.listar(TIPO, { incluirEliminados: true })).toEqual([]);
    expect(await segunda.obtener(TIPO, 'a')).toBeNull();
    expect(await segunda.pendientesDeEnvio()).toEqual([]);
    expect(await segunda.listarConflictos()).toEqual([]);

    // Y al volver la primera, lo suyo sigue pendiente de subir.
    expect(await primera.pendientesDeEnvio()).toHaveLength(1);
  });

  it('ni la papelera ni lo detenido de la otra, y quitar no la toca', async () => {
    const { primera: mio, segunda: suyo } = await abrir();
    const borrado = registro({
      id: 'a',
      estado: 'conflicto',
      eliminadoEn: '2026-08-01T00:00:00.000Z',
    });
    await mio.guardar(borrado);
    await mio.guardarConflicto(conflicto('c1', 'a'));

    expect(await suyo.listarEliminados()).toEqual([]);
    expect(await suyo.listarDetenidos()).toEqual([]);
    await suyo.quitar(TIPO, 'a');
    expect(await mio.listarEliminados()).toEqual([borrado]);
    expect(await mio.listarConflictos()).toHaveLength(1);
  });

  it('cada una descarga desde donde se quedó ella', async () => {
    const { primera, segunda } = await abrir();
    await primera.escribirCursorSincronizacion(5000);

    expect(await segunda.leerCursorSincronizacion()).toBe(0);
    await segunda.escribirCursorSincronizacion(10);
    expect(await primera.leerCursorSincronizacion()).toBe(5000);
  });

  it('las dos pueden tener el mismo plan, cada una el suyo', async () => {
    const { primera, segunda } = await abrir();
    const suya = descarga('a', { sobre: sobreFalso('de la otra') });
    await primera.guardarDescargas([descarga('a')]);
    expect(await segunda.listarDescargas('reading_plans')).toEqual([]);

    await segunda.guardarDescargas([suya]);

    expect(await primera.listarDescargas('reading_plans')).toEqual([descarga('a')]);
    expect(await segunda.listarDescargas('reading_plans')).toEqual([suya]);

    expect(await primera.obtenerDescarga('reading_plans', 'a')).toEqual(descarga('a'));
    await segunda.quitarDescargas([{ tipo: 'reading_plans' }]);
    expect(await segunda.obtenerDescarga('reading_plans', 'a')).toBeNull();
    expect(await primera.listarDescargas('reading_plans')).toEqual([descarga('a')]);
  });

  it('lo que una dejó a medias no lo encuentra ni lo quita la otra', async () => {
    const { primera, segunda } = await abrir();
    const suyo = borrador('nuevo', { sobre: sobreFalso('de la otra') });
    await primera.guardarBorrador(borrador('nuevo'));
    expect(await segunda.listarBorradores()).toEqual([]);
    expect(await segunda.obtenerBorrador(TIPO, 'nuevo')).toBeNull();

    await segunda.guardarBorrador(suyo);
    expect(await primera.obtenerBorrador(TIPO, 'nuevo')).toEqual(borrador('nuevo'));
    await segunda.quitarBorrador(TIPO, 'nuevo');

    expect(await primera.listarBorradores()).toHaveLength(1);
  });

  it('vaciar una no toca la otra', async () => {
    const { primera, segunda } = await abrir();
    await primera.guardarBorrador(borrador('nuevo'));
    await primera.guardarDescargas([descarga('a')]);
    await primera.guardar(registro({ id: 'a' }));
    await primera.guardarConflicto(conflicto('c1', 'a'));
    await primera.escribirCursorSincronizacion(7);
    await segunda.guardar(registro({ id: 'b', usuarioId: OTRA }));

    await segunda.vaciar();

    expect(await segunda.listar(TIPO)).toEqual([]);
    expect(await primera.listar(TIPO)).toHaveLength(1);
    expect(await primera.listarConflictos()).toHaveLength(1);
    expect(await primera.listarDescargas('reading_plans')).toHaveLength(1);
    expect(await primera.listarBorradores()).toHaveLength(1);
    expect(await primera.leerCursorSincronizacion()).toBe(7);
  });

  it('un cursor de antes de distinguir cuentas no se le atribuye a nadie', async () => {
    const ejecutor = crearEjecutorNodeSqlite();
    await crearAlmacenSqlite(ejecutor, USUARIO);
    await ejecutor.correr('insert into meta (clave, valor) values (?, ?)', [
      'cursor_sincronizacion',
      '5000',
    ]);

    const almacen = await crearAlmacenSqlite(ejecutor, OTRA);

    expect(await almacen.leerCursorSincronizacion()).toBe(0);
    expect(await ejecutor.todos('select * from meta')).toEqual([]);
  });
});

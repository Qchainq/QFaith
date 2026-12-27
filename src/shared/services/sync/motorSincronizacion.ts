// Motor de sincronización. Servicio único e independiente de los módulos.
//
// Reglas que implementa (Documento 7):
//
// 1. Todo se guarda primero en local. La sincronización ocurre después y en
//    segundo plano; nunca bloquea al usuario.
// 2. Orden estricto de envío: eliminar, actualizar, crear y por último
//    descargar. Enviar una creación antes que una eliminación pendiente
//    podría resucitar en el servidor algo que el usuario ya borró.
// 3. Ante un conflicto se conservan **las dos** versiones cifradas y decide
//    el usuario. Nunca se sobrescribe en silencio.
// 4. Las operaciones son idempotentes: repetir una sincronización no
//    duplica registros ni pierde cambios.
// 5. Mientras se sube se puede seguir escribiendo. Lo que se edite durante el
//    envío no lo pisa la respuesta: se queda pendiente para la ronda siguiente.
import type {
  AlmacenLocal,
  ConflictoLocal,
  EstadoSincronizacion,
  Metadatos,
  OperacionSincronizacion,
  RegistroLocal,
} from '@shared/database/tipos';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import type { SobreCifrado } from '@shared/services/crypto/tipos';

import type { CambioSaliente, PuertoRemoto, ResultadoCambio } from './puertoRemoto';

export interface ResumenSincronizacion {
  readonly enviados: number;
  readonly recibidos: number;
  readonly conflictos: number;
  readonly rechazados: number;
  readonly revisionFinal: number;
}

export interface OpcionesMotor {
  readonly almacen: AlmacenLocal;
  readonly remoto: PuertoRemoto;
  readonly usuarioId: string;
  readonly dispositivoId: string;
  readonly tamanoLote?: number;
  /** Inyectable para que las pruebas no dependan del reloj real. */
  readonly ahora?: () => string;
}

export type EleccionConflicto = 'conservar_local' | 'conservar_remoto' | 'fusionado';

function operacionDe(registro: RegistroLocal): OperacionSincronizacion {
  if (registro.estado === 'eliminado') {
    return 'delete';
  }
  if (registro.estado === 'pendiente') {
    // «Pendiente» dice que hay que reintentarlo, no qué había que hacer, así
    // que se deduce del registro. Reintentar un borrado como edición lo
    // resucitaría en los demás dispositivos, y una creación como edición no
    // encontraría fila que editar y no llegaría nunca.
    if (registro.eliminadoEn !== null) return 'delete';
    return registro.revisionRemota === 0 ? 'create' : 'update';
  }
  return registro.estado === 'nuevo' ? 'create' : 'update';
}

/**
 * La versión que le toca a un registro al editarlo.
 *
 * Es siempre **una más que la última que confirmó el servidor**, se edite las
 * veces que se edite antes de subirlo: para el servidor todo eso es un único
 * cambio. Sumar en cada edición haría que la segunda dijera partir de una
 * versión que el servidor nunca tuvo, y saldría un conflicto sin que hubiera
 * otro dispositivo.
 */
function versionAlEditar(existente: RegistroLocal | null): number {
  if (existente === null) return 1;
  return existente.estado === 'sincronizado' ? existente.version + 1 : existente.version;
}

/** ¿Sigue siendo lo mismo que se envió, o se ha editado mientras tanto? */
const esLaMismaEdicion = (a: RegistroLocal, b: RegistroLocal): boolean =>
  a.sobre.nonce === b.sobre.nonce &&
  a.sobre.encryptedPayload === b.sobre.encryptedPayload &&
  a.eliminadoEn === b.eliminadoEn &&
  JSON.stringify(a.metadatos) === JSON.stringify(b.metadatos);

export function crearMotorSincronizacion(opciones: OpcionesMotor) {
  const { almacen, remoto, usuarioId, dispositivoId } = opciones;
  const tamanoLote = opciones.tamanoLote ?? 100;
  const ahora = opciones.ahora ?? (() => new Date().toISOString());

  let cola: Promise<unknown> = Promise.resolve();

  /**
   * Leer un registro y volver a guardarlo, de uno en uno.
   *
   * Sin turno, una edición y la respuesta del servidor podrían leer lo mismo y
   * guardar por turnos: la última se llevaría por delante a la otra. Aquí
   * dentro nunca se espera a la red, así que nadie espera de verdad.
   */
  function enTurno<T>(tarea: () => Promise<T>): Promise<T> {
    const resultado = cola.then(tarea);
    cola = resultado.catch(() => undefined);
    return resultado;
  }

  /** El conflicto que espera una decisión sobre este registro, si lo hay. */
  async function conflictoDe(registro: RegistroLocal): Promise<ConflictoLocal | undefined> {
    return (await almacen.listarConflictos()).find(
      (conflicto) =>
        conflicto.tipoEntidad === registro.tipoEntidad && conflicto.entidadId === registro.id,
    );
  }

  /**
   * Guarda las dos versiones para que decida la persona.
   *
   * Uno por registro: si ya había otro sin resolver, este lo pone al día.
   */
  async function anotarConflicto(
    local: RegistroLocal,
    remoto: {
      readonly version: number;
      readonly sobre: SobreCifrado;
      readonly metadatos: Metadatos;
    },
  ): Promise<void> {
    await almacen.guardarConflicto({
      id: (await conflictoDe(local))?.id ?? generarUuid(),
      usuarioId,
      tipoEntidad: local.tipoEntidad,
      entidadId: local.id,
      versionLocal: local.version,
      versionRemota: remoto.version,
      sobreLocal: local.sobre,
      sobreRemoto: remoto.sobre,
      metadatosRemotos: remoto.metadatos,
      creadoEn: ahora(),
    });
  }

  /**
   * El estado que le toca a un registro al editarlo o retirarlo.
   *
   * Con un conflicto sin resolver sigue en conflicto: se puede seguir
   * escribiendo, pero subirlo antes de decidir pisaría la otra versión.
   */
  async function estadoTrasTocar(
    existente: RegistroLocal | null,
    estado: 'nuevo' | 'modificado' | 'eliminado',
  ): Promise<EstadoSincronizacion> {
    if (existente?.estado !== 'conflicto') return estado;
    return (await conflictoDe(existente)) === undefined ? estado : 'conflicto';
  }

  /** Guarda un cambio local. No toca la red: eso es lo que permite el offline. */
  async function guardarCambio(parametros: {
    readonly id?: string;
    readonly tipoEntidad: string;
    readonly sobre: SobreCifrado;
    readonly metadatos?: Metadatos;
  }): Promise<RegistroLocal> {
    const id = parametros.id ?? generarUuid();
    const existente = await almacen.obtener(parametros.tipoEntidad, id);
    const instante = ahora();

    const registro: RegistroLocal = {
      id,
      usuarioId,
      tipoEntidad: parametros.tipoEntidad,
      sobre: parametros.sobre,
      metadatos: parametros.metadatos ?? existente?.metadatos ?? {},
      version: versionAlEditar(existente),
      revisionRemota: existente?.revisionRemota ?? 0,
      // Un registro que nunca llegó al servidor sigue siendo «nuevo» aunque
      // se edite varias veces sin conexión: al servidor hay que crearlo.
      estado: await estadoTrasTocar(
        existente,
        existente === null || operacionDe(existente) === 'create' ? 'nuevo' : 'modificado',
      ),
      creadoEn: existente?.creadoEn ?? instante,
      actualizadoEn: instante,
      eliminadoEn: null,
      dispositivoId,
    };

    await almacen.guardar(registro);
    return registro;
  }

  /** Borrado lógico. El registro sigue existiendo hasta que se purgue. */
  async function guardarEliminacion(
    tipoEntidad: string,
    id: string,
  ): Promise<RegistroLocal | null> {
    const existente = await almacen.obtener(tipoEntidad, id);
    if (existente === null) {
      return null;
    }
    const instante = ahora();
    const registro: RegistroLocal = {
      ...existente,
      estado: await estadoTrasTocar(existente, 'eliminado'),
      eliminadoEn: instante,
      actualizadoEn: instante,
      version: versionAlEditar(existente),
      dispositivoId,
    };
    await almacen.guardar(registro);
    return registro;
  }

  async function aplicarResultado(
    enviado: RegistroLocal,
    resultado: ResultadoCambio | undefined,
  ): Promise<'aceptado' | 'conflicto' | 'rechazado' | 'sinRespuesta'> {
    // Se vuelve a leer: entre que salió y que contestan pueden pasar segundos,
    // y la persona ha podido seguir escribiendo.
    const registro = (await almacen.obtener(enviado.tipoEntidad, enviado.id)) ?? enviado;

    if (resultado === undefined) {
      // El servidor no se pronunció: se reintenta más adelante.
      await almacen.guardar({ ...registro, estado: 'pendiente' });
      return 'sinRespuesta';
    }

    if (resultado.estado === 'aceptado') {
      if (!esLaMismaEdicion(registro, enviado)) {
        // Llegó lo que se envió, pero ya hay algo más nuevo aquí. Se anota
        // sobre qué versión va y espera a la ronda siguiente.
        await almacen.guardar({
          ...registro,
          estado: registro.eliminadoEn === null ? 'modificado' : 'eliminado',
          version: resultado.version + 1,
          revisionRemota: resultado.revision,
        });
        return 'aceptado';
      }
      await almacen.guardar({
        ...registro,
        estado: 'sincronizado',
        version: resultado.version,
        revisionRemota: resultado.revision,
      });
      return 'aceptado';
    }

    if (resultado.estado === 'conflicto') {
      // Las dos versiones se conservan cifradas. El registro queda marcado y
      // no se toca hasta que el usuario decide.
      await anotarConflicto(registro, {
        version: resultado.versionRemota,
        sobre: resultado.sobreRemoto,
        metadatos: resultado.metadatosRemotos,
      });
      await almacen.guardar({ ...registro, estado: 'conflicto' });
      return 'conflicto';
    }

    // Rechazo: si es reintentable se deja pendiente para el siguiente
    // intento; si no, queda en conflicto para que no se pierda en silencio.
    await almacen.guardar({
      ...registro,
      estado: resultado.reintentable ? 'pendiente' : 'conflicto',
    });
    return 'rechazado';
  }

  /**
   * Aplica un cambio bajado del servidor.
   *
   * Si el registro local tiene cambios sin enviar, no se pisa: se marca
   * conflicto. Esta es la regla que impide la pérdida silenciosa de datos.
   */
  async function guardarCambioEntrante(cambio: {
    readonly id: string;
    readonly tipoEntidad: string;
    readonly operacion: OperacionSincronizacion;
    readonly revision: number;
    readonly version: number;
    readonly sobre: SobreCifrado | null;
    readonly metadatos: Metadatos;
    readonly eliminadoEn: string | null;
  }): Promise<'aplicado' | 'conflicto' | 'ignorado'> {
    const local = await almacen.obtener(cambio.tipoEntidad, cambio.id);

    if (local !== null && local.revisionRemota >= cambio.revision) {
      // Ya lo teníamos: repetir una descarga no debe cambiar nada.
      return 'ignorado';
    }

    if (local !== null && local.estado !== 'sincronizado' && cambio.sobre !== null) {
      // Vale también para lo que ya estaba en conflicto: hasta que la persona
      // decida, en pantalla sigue lo que escribió aquí. Cambiárselo por la
      // otra versión sería decidir por ella.
      await anotarConflicto(local, {
        version: cambio.version,
        sobre: cambio.sobre,
        metadatos: cambio.metadatos,
      });
      await almacen.guardar({
        ...local,
        estado: 'conflicto',
        revisionRemota: cambio.revision,
      });
      // El mismo conflicto no se cuenta dos veces.
      return local.estado === 'conflicto' ? 'ignorado' : 'conflicto';
    }

    const instante = ahora();
    if (cambio.operacion === 'delete' || cambio.eliminadoEn !== null) {
      if (local === null) {
        return 'ignorado';
      }
      await almacen.guardar({
        ...local,
        estado: 'sincronizado',
        eliminadoEn: cambio.eliminadoEn ?? instante,
        version: cambio.version,
        revisionRemota: cambio.revision,
        actualizadoEn: instante,
      });
      return 'aplicado';
    }

    if (cambio.sobre === null) {
      return 'ignorado';
    }

    await almacen.guardar({
      id: cambio.id,
      usuarioId,
      tipoEntidad: cambio.tipoEntidad,
      sobre: cambio.sobre,
      metadatos: cambio.metadatos,
      version: cambio.version,
      revisionRemota: cambio.revision,
      estado: 'sincronizado',
      creadoEn: local?.creadoEn ?? instante,
      actualizadoEn: instante,
      eliminadoEn: null,
      dispositivoId: local?.dispositivoId ?? null,
    });
    return 'aplicado';
  }

  /** Ejecuta un ciclo completo en el orden estricto del Documento 7. */
  async function ejecutarRonda(): Promise<ResumenSincronizacion> {
    let enviados = 0;
    let conflictos = 0;
    let rechazados = 0;

    const pendientes = await almacen.pendientesDeEnvio();

    for (let inicio = 0; inicio < pendientes.length; inicio += tamanoLote) {
      const lote = pendientes.slice(inicio, inicio + tamanoLote);
      const cambios: CambioSaliente[] = lote.map((registro) => ({
        id: registro.id,
        tipoEntidad: registro.tipoEntidad,
        operacion: operacionDe(registro),
        sobre: registro.sobre,
        metadatos: registro.metadatos,
        // El servidor compara contra la última versión que confirmamos, no
        // contra la local, que ya incluye los cambios sin enviar.
        versionBase: registro.version - 1,
        dispositivoId: registro.dispositivoId,
      }));

      const resultados = await remoto.enviar(cambios);
      const porId = new Map(resultados.map((resultado) => [resultado.id, resultado]));

      for (const registro of lote) {
        const desenlace = await enTurno(() => aplicarResultado(registro, porId.get(registro.id)));
        if (desenlace === 'aceptado') enviados += 1;
        if (desenlace === 'conflicto') conflictos += 1;
        if (desenlace === 'rechazado') rechazados += 1;
      }
    }

    // Solo después de subir se descarga, para no sobrescribir lo propio con
    // una versión anterior del servidor.
    //
    // Se repite hasta que no queda nada. Con un solo lote por ronda, un
    // teléfono nuevo tardaría horas en tener el diario de años, y mientras
    // tanto parecería que falta. El cursor se guarda en cada lote: si se corta
    // a medias, la siguiente ronda sigue donde iba.
    let recibidos = 0;
    let quedanCambios = true;
    while (quedanCambios) {
      const cursor = await almacen.leerCursorSincronizacion();
      const descarga = await remoto.descargar({ desdeRevision: cursor, limite: tamanoLote });

      for (const cambio of descarga.cambios) {
        const desenlace = await enTurno(() => guardarCambioEntrante(cambio));
        if (desenlace === 'aplicado') recibidos += 1;
        if (desenlace === 'conflicto') conflictos += 1;
      }

      await almacen.escribirCursorSincronizacion(descarga.revisionFinal);

      // Un lote sin llenar es el último. Y si el cursor no avanza se para
      // aunque venga lleno: pedir lo mismo otra vez no acabaría nunca.
      quedanCambios = descarga.cambios.length >= tamanoLote && descarga.revisionFinal > cursor;
    }

    return {
      enviados,
      recibidos,
      conflictos,
      rechazados,
      revisionFinal: await almacen.leerCursorSincronizacion(),
    };
  }

  let rondaEnCurso: Promise<ResumenSincronizacion> | null = null;

  /**
   * Sincroniza. Si ya hay una ronda en marcha, devuelve esa.
   *
   * La primera descarga de una cuenta con años puede durar más que el
   * intervalo del temporizador, y dos rondas a la vez pedirían y enviarían lo
   * mismo dos veces.
   */
  function sincronizar(): Promise<ResumenSincronizacion> {
    rondaEnCurso ??= ejecutarRonda().finally(() => {
      rondaEnCurso = null;
    });
    return rondaEnCurso;
  }

  /**
   * Resuelve un conflicto con la decisión del usuario.
   *
   * `fusionado` recibe el sobre resultante de combinar ambas versiones, que
   * prepara el módulo correspondiente porque solo él sabe descifrarlas.
   */
  async function aplicarDecision(parametros: {
    readonly conflictoId: string;
    readonly eleccion: EleccionConflicto;
    readonly sobreFusionado?: SobreCifrado;
  }): Promise<void> {
    const conflictos = await almacen.listarConflictos();
    const conflicto = conflictos.find((candidato) => candidato.id === parametros.conflictoId);
    if (conflicto === undefined) {
      return;
    }

    const registro = await almacen.obtener(conflicto.tipoEntidad, conflicto.entidadId);
    if (registro === null) {
      await almacen.eliminarConflicto(parametros.conflictoId);
      return;
    }

    const instante = ahora();

    if (parametros.eleccion === 'conservar_remoto') {
      await almacen.guardar({
        ...registro,
        sobre: conflicto.sobreRemoto,
        metadatos: conflicto.metadatosRemotos ?? registro.metadatos,
        version: conflicto.versionRemota,
        estado: 'sincronizado',
        actualizadoEn: instante,
        eliminadoEn: null,
      });
    } else {
      const sobre =
        parametros.eleccion === 'fusionado' && parametros.sobreFusionado !== undefined
          ? parametros.sobreFusionado
          : // El del registro y no el del conflicto: ha podido seguir escribiendo.
            registro.sobre;
      // Se reenvía partiendo de la versión remota, de modo que el próximo
      // envío ya no choque.
      await almacen.guardar({
        ...registro,
        sobre,
        version: conflicto.versionRemota + 1,
        estado: registro.eliminadoEn === null ? 'modificado' : 'eliminado',
        actualizadoEn: instante,
      });
    }

    await almacen.eliminarConflicto(parametros.conflictoId);
  }

  return {
    registrarCambioLocal: (parametros: Parameters<typeof guardarCambio>[0]) =>
      enTurno(() => guardarCambio(parametros)),
    registrarEliminacionLocal: (tipoEntidad: string, id: string) =>
      enTurno(() => guardarEliminacion(tipoEntidad, id)),
    sincronizar,
    resolverConflicto: (parametros: Parameters<typeof aplicarDecision>[0]) =>
      enTurno(() => aplicarDecision(parametros)),
    conflictosPendientes: () => almacen.listarConflictos(),
  };
}

export type MotorSincronizacion = ReturnType<typeof crearMotorSincronizacion>;

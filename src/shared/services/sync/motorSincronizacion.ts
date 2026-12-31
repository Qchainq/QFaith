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
//    Antes se intenta combinar: ver `fusion.ts`.
// 4. Las operaciones son idempotentes: repetir una sincronización no
//    duplica registros ni pierde cambios.
// 5. Mientras se sube se puede seguir escribiendo. Lo que se edite durante el
//    envío no lo pisa la respuesta: se queda pendiente para la ronda siguiente.
//    Y cada respuesta se anota según llega: con mala cobertura, lo que subió antes
//    del corte ya no se vuelve a mandar.
// 6. Mientras se escribe puede llegar otra versión. Quien abre un formulario se
//    queda con una marca de lo que leyó y la entrega al guardar: si lo guardado ya
//    no es eso, se combinan o decide la persona. Ver `MarcaDeVersion`.
import { DIAS_DE_PAPELERA } from '@shared/database/tipos';
import type {
  AlmacenLocal,
  ConflictoLocal,
  EstadoSincronizacion,
  MarcaDeVersion,
  Metadatos,
  OperacionSincronizacion,
  RegistroLocal,
  ValorMetadato,
  VersionRegistro,
} from '@shared/database/tipos';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import type { SobreCifrado } from '@shared/services/crypto/tipos';

import {
  estaBorrada,
  faltaElSobre,
  fusionar,
  mismaVersion,
  sobreConContenido,
  deLaHojaEnBlanco,
  type JuntadorDeSobre,
} from './fusion';
import {
  FALTA_LO_QUE_NOMBRA,
  type CambioEntrante,
  type CambioSaliente,
  type PuertoRemoto,
  type Referencia,
  type ResultadoCambio,
} from './puertoRemoto';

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
  /** Se ha guardado algo aquí que el servidor todavía no tiene. */
  readonly alQuedarPorSubir?: () => void;
  /** Se va de este teléfono para siempre. Lo que cuelgue de él tiene que irse también. */
  readonly alQuitar?: (registro: RegistroLocal) => Promise<void>;
  /** De los tipos que apuntan algo dentro que no cuenta al comparar, cómo se junta. */
  readonly juntarSobre?: Readonly<Record<string, JuntadorDeSobre>>;
  /** Inyectable para que las pruebas no dependan del reloj real. */
  readonly ahora?: () => string;
}

interface CambioLocal {
  readonly id: string;
  readonly tipoEntidad: string;
  readonly sobre: SobreCifrado;
  readonly metadatos?: Metadatos;
  readonly marca?: MarcaDeVersion | undefined;
}

/** Lo que hay que saber de algo que la persona acaba de guardar aquí. */
export interface EscrituraAqui {
  /** No se ha podido juntar con lo que había: espera una decisión. */
  readonly porDecidir: boolean;
  /** Qué ha cambiado. `null` al decidir entre dos versiones, que puede tocar más de uno. */
  readonly de: Pick<RegistroLocal, 'tipoEntidad' | 'id'> | null;
}

export type EleccionConflicto =
  'conservar_local' | 'conservar_remoto' | 'conservar_ambas' | 'fusionado';

/**
 * Qué hay que pedirle al servidor para que se ponga como esto.
 *
 * Se deduce del registro y no de su estado: «pendiente» o «conflicto» dicen
 * que algo está a medias, no qué era. Reintentar un borrado como edición lo
 * resucitaría en los demás dispositivos, y una creación como edición no
 * encontraría fila que editar y no llegaría nunca.
 */
function operacionDe(registro: RegistroLocal): OperacionSincronizacion {
  if (registro.eliminadoEn !== null) return 'delete';
  return registro.revisionRemota === 0 ? 'create' : 'update';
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
  // Lo que el servidor no tiene se crea, y lo que se crea es la primera.
  if (existente === null || existente.revisionRemota === 0) return 1;
  return existente.estado === 'sincronizado' ? existente.version + 1 : existente.version;
}

const versionDe = ({ sobre, metadatos, eliminadoEn }: VersionRegistro): VersionRegistro => ({
  sobre,
  metadatos,
  eliminadoEn,
});

/**
 * La última versión confirmada, que es sobre la que se está escribiendo.
 *
 * De lo que el servidor no tiene no hay ninguna, aunque conste al día: es lo que se borró
 * antes de subirlo. Tomarlo por confirmado haría creer que aquí no se ha escrito nada, y
 * lo de otro teléfono lo sustituiría sin preguntar.
 */
const baseAlEditar = (existente: RegistroLocal | null): VersionRegistro | undefined => {
  if (existente === null || existente.revisionRemota === 0) return undefined;
  return existente.estado === 'sincronizado' ? versionDe(existente) : existente.base;
};

/** El estado de algo que espera a subir. De él depende el orden de envío. */
const estadoPorSubir = ({
  eliminadoEn,
  revisionRemota,
}: Pick<RegistroLocal, 'eliminadoEn' | 'revisionRemota'>): 'eliminado' | 'nuevo' | 'modificado' => {
  if (eliminadoEn !== null) return 'eliminado';
  return revisionRemota === 0 ? 'nuevo' : 'modificado';
};

/** ¿Sigue siendo lo mismo que se envió, o se ha editado mientras tanto? */
const esLaMismaEdicion = (a: RegistroLocal, b: RegistroLocal): boolean =>
  a.sobre.nonce === b.sobre.nonce &&
  a.sobre.encryptedPayload === b.sobre.encryptedPayload &&
  a.eliminadoEn === b.eliminadoEn &&
  JSON.stringify(a.metadatos) === JSON.stringify(b.metadatos);

/**
 * Cuándo se escribió algo que está en dos sitios: lo más antiguo que se sepa.
 *
 * El teléfono en el que se escribió lo sabe. Otro solo sabe lo que le digan, y antes
 * de que esta fecha viajara apuntaba la del día en que lo bajó.
 */
const laPrimera = (local: string | undefined, remota: string | null): string | undefined =>
  local !== undefined && remota !== null && remota < local
    ? remota
    : (local ?? remota ?? undefined);

interface VersionRemota extends VersionRegistro {
  readonly version: number;
  readonly revision: number;
  /** Cuándo se tocó allí. No decide nada: se enseña para poder elegir. */
  readonly actualizadoEn: string | null;
}

export function crearMotorSincronizacion(opciones: OpcionesMotor) {
  const { almacen, remoto, usuarioId, dispositivoId } = opciones;
  const tamanoLote = opciones.tamanoLote ?? 100;
  const sinSobre = new Set(remoto.sinSobre);
  const ahora = opciones.ahora ?? (() => new Date().toISOString());

  /** Primero lo que cuelga: al revés, un corte a medias lo dejaría sin nadie que lo quite. */
  async function quitarDelTodo(registro: RegistroLocal): Promise<void> {
    await opciones.alQuitar?.(registro);
    await almacen.quitar(registro.tipoEntidad, registro.id);
  }

  let parado = false;

  /**
   * Corta la ronda si la sesión para la que se hacía ya no está.
   *
   * Se mira antes de pedir y antes de guardar lo que contestan: con la sesión cerrada, la
   * respuesta puede ser de otra persona, o llegar a un teléfono que ya se vació. Lo que no
   * se llegue a anotar se vuelve a pedir la próxima vez.
   */
  function exigirQueSiga(): void {
    if (parado) throw new Error('La sesión de esta sincronización ya no está');
  }

  let cola: Promise<unknown> = Promise.resolve();
  /** La ronda en marcha ha dejado algo listo que el servidor aún no tiene. */
  let quedaPorSubir = false;

  const referenciasDe = (tipoEntidad: string): readonly Referencia[] =>
    remoto.referencias?.[tipoEntidad] ?? [];

  /** Aquello que nombra, si es de lo que se guarda aquí y está. */
  async function nombrado(
    { columna, tipo }: Referencia,
    metadatos: Metadatos,
  ): Promise<RegistroLocal | null> {
    const id = metadatos[columna];
    return tipo === undefined || typeof id !== 'string' ? null : almacen.obtener(tipo, id);
  }

  /**
   * Cuelga de algo que se borró aquí sin haber subido nunca.
   *
   * El servidor no lo admitiría, y no hay nada que esperar mientras aquello siga en la
   * papelera: se va con ello, y si vuelve, sube detrás.
   */
  async function seFueConOtro({
    tipoEntidad,
    metadatos,
    eliminadoEn,
  }: RegistroLocal): Promise<boolean> {
    // Lo borrado no necesita que aquello exista.
    if (eliminadoEn !== null) return false;
    for (const referencia of referenciasDe(tipoEntidad)) {
      if (referencia.opcional === true) continue;
      const otro = await nombrado(referencia, metadatos);
      if (otro !== null && otro.revisionRemota === 0 && otro.eliminadoEn !== null) return true;
    }
    return false;
  }

  /** Los que nombran a este registro: los que pueden ir sin él, o los que no. */
  async function losQueNombranA(
    { tipoEntidad, id }: RegistroLocal,
    puedenIrSinEl: boolean,
  ): Promise<readonly { readonly registro: RegistroLocal; readonly columna: string }[]> {
    const encontrados: { readonly registro: RegistroLocal; readonly columna: string }[] = [];
    for (const [tipo, referencias] of Object.entries(remoto.referencias ?? {})) {
      for (const { columna, tipo: nombra, opcional = false } of referencias) {
        if (nombra !== tipoEntidad || opcional !== puedenIrSinEl) continue;
        for (const registro of await almacen.listar(tipo, { incluirEliminados: true })) {
          if (registro.metadatos[columna] === id) encontrados.push({ registro, columna });
        }
      }
    }
    return encontrados;
  }

  /** Lo que va adjunto a este registro. El servidor no lo ata a él, y aquí se sabe. */
  async function adjuntosDe({ tipoEntidad, id }: RegistroLocal): Promise<readonly RegistroLocal[]> {
    const { adjuntos } = remoto;
    const clase = adjuntos?.claseDe[tipoEntidad];
    if (adjuntos === undefined || clase === undefined) return [];
    return (await almacen.listar(adjuntos.tipo, { incluirEliminados: true })).filter(
      ({ metadatos }) =>
        metadatos[adjuntos.columnaClase] === clase && metadatos[adjuntos.columnaId] === id,
    );
  }

  /**
   * El servidor no lo tiene.
   *
   * Si sigue existiendo aquí, hay que crearlo. Si está en la papelera no hay
   * nada que borrar arriba: se queda en esta hasta que cumpla su plazo.
   */
  const comoSiNuncaHubieraSubido = (registro: RegistroLocal): RegistroLocal => ({
    ...registro,
    ...(registro.tipoEntidad === remoto.adjuntos?.tipo
      ? { metadatos: { ...registro.metadatos, ...remoto.adjuntos.alVolver } }
      : {}),
    estado: registro.eliminadoEn === null ? 'nuevo' : 'sincronizado',
    version: 1,
    revisionRemota: 0,
    base: undefined,
  });

  /**
   * Con lo que vuelve a subir desde cero vuelve también lo suyo.
   *
   * Al purgarlo, el servidor quitó lo que colgaba de él: los avances de una petición, los
   * días de un hábito, las fotos de una entrada. Aquí siguen, y su aviso está por llegar:
   * si los encontrara como al día se los llevaría, y volvería solo la mitad.
   *
   * `purgadoEn` es la revisión en la que se fue, si se sabe. Lo que tenga una mayor se
   * subió después, y allí está.
   */
  async function devolverLoSuyo(registro: RegistroLocal, purgadoEn = Infinity): Promise<void> {
    const cuelgan = (await losQueNombranA(registro, false)).map((uno) => uno.registro);
    for (const suyo of [...cuelgan, ...(await adjuntosDe(registro))]) {
      // Lo que se quitó, quitado está. Y lo que espera una decisión la sigue esperando.
      if (suyo.eliminadoEn !== null || suyo.estado === 'conflicto') continue;
      if (suyo.revisionRemota > 0 && suyo.revisionRemota <= purgadoEn) {
        await almacen.guardar(comoSiNuncaHubieraSubido(suyo));
      }
    }
  }

  /** Lo que cuelga de este, sigue aquí y el servidor no ha llegado a tener. */
  const loQueNoLlegoASubir = async (de: RegistroLocal): Promise<readonly RegistroLocal[]> =>
    (await losQueNombranA(de, false))
      .map(({ registro }) => registro)
      .filter(({ revisionRemota }) => revisionRemota === 0);

  /**
   * Lo que llega del servidor, con lo que aquí se sabe que nombra.
   *
   * Lo que nombra a algo que el servidor no tiene sube sin decirlo, y vuelve sin decirlo.
   * Aquí el vínculo se conserva: si aquello llega a subir, se le vuelve a poner.
   */
  async function conSusVinculos<T extends Pick<VersionRegistro, 'metadatos'>>(
    llega: T,
    local: RegistroLocal | null,
  ): Promise<T> {
    const vinculos: Record<string, string> = {};
    for (const referencia of referenciasDe(local?.tipoEntidad ?? '')) {
      const { columna } = referencia;
      const id = local?.metadatos[columna];
      if (typeof id !== 'string' || (llega.metadatos[columna] ?? null) !== null) continue;
      const otro = await nombrado(referencia, local?.metadatos ?? {});
      if (otro !== null && otro.revisionRemota === 0) vinculos[columna] = id;
    }
    return { ...llega, metadatos: { ...llega.metadatos, ...vinculos } };
  }

  /**
   * Algo acaba de llegar al servidor por primera vez: lo que lo nombraba y subió antes,
   * sin decirlo, ya lo puede decir.
   */
  async function devolverVinculos(subido: RegistroLocal): Promise<void> {
    for (const { registro, columna } of await losQueNombranA(subido, true)) {
      if (registro.revisionRemota === 0) continue;
      const base = registro.base ?? versionDe(registro);
      const estabaAlDia = registro.estado === 'sincronizado';
      if (estabaAlDia) quedaPorSubir = true;
      await almacen.guardar({
        ...registro,
        ...(estabaAlDia
          ? { estado: estadoPorSubir(registro), version: versionAlEditar(registro) }
          : {}),
        base: { ...base, metadatos: { ...base.metadatos, [columna]: null } },
      });
    }
  }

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

  /** Lo mismo, con lo que ha contestado el servidor. */
  const enTurnoDeLaRonda = <T>(tarea: () => Promise<T>): Promise<T> =>
    enTurno(() => {
      exigirQueSiga();
      return tarea();
    });

  /**
   * Los conflictos que esperan una decisión sobre este registro.
   *
   * Como mucho uno es con el servidor. Los demás son con algo que se guardó aquí y él
   * no tiene (`otraDeAqui`), y cada uno se decide por su lado.
   */
  async function conflictosDe(registro: RegistroLocal): Promise<readonly ConflictoLocal[]> {
    return (await almacen.listarConflictos()).filter(
      (conflicto) =>
        conflicto.tipoEntidad === registro.tipoEntidad && conflicto.entidadId === registro.id,
    );
  }

  const conElServidor = (conflictos: readonly ConflictoLocal[]): ConflictoLocal | undefined =>
    conflictos.find(({ otraDeAqui }) => otraDeAqui !== true);

  /**
   * Guarda las dos versiones para que decida la persona.
   *
   * Con el servidor, uno por registro: si ya había otro sin resolver, este lo pone al
   * día. Con algo de aquí, uno nuevo cada vez: esa versión no está en ningún otro sitio.
   */
  async function anotarConflicto(
    local: RegistroLocal,
    remoto: VersionRemota,
    otraDeAqui = false,
  ): Promise<void> {
    const anterior = otraDeAqui ? undefined : conElServidor(await conflictosDe(local));
    await almacen.guardarConflicto({
      id: anterior?.id ?? generarUuid(),
      usuarioId,
      tipoEntidad: local.tipoEntidad,
      entidadId: local.id,
      versionLocal: local.version,
      versionRemota: remoto.version,
      sobreLocal: local.sobre,
      sobreRemoto: remoto.sobre,
      metadatosRemotos: remoto.metadatos,
      ...(remoto.eliminadoEn === null ? {} : { eliminadoRemotoEn: remoto.eliminadoEn }),
      ...(remoto.actualizadoEn === null ? {} : { actualizadoRemotoEn: remoto.actualizadoEn }),
      ...(otraDeAqui ? { otraDeAqui: true as const } : {}),
      creadoEn: ahora(),
    });
  }

  /**
   * `fusionar`, y con ello lo que cada una lleve apuntado dentro.
   *
   * `seJunta` si el sobre que queda no es ninguno de los dos: entonces nadie más lo tiene. De
   * lo borrado no se junta nada: ya no se lee.
   */
  function combinar(
    { tipoEntidad, id, ...local }: RegistroLocal,
    base: VersionRegistro | undefined,
    remota: VersionRegistro,
  ): { readonly version: VersionRegistro; readonly seJunta: boolean } | null {
    const juntar = opciones.juntarSobre?.[tipoEntidad];
    const sinNadaEscrito = juntar?.sinNadaEscrito;
    const partida =
      base ??
      (sinNadaEscrito === undefined
        ? undefined
        : deLaHojaEnBlanco(local, remota, (sobre) => sinNadaEscrito(id, sobre)));
    const version = fusionar(partida, local, remota);
    if (version === null) return null;
    if (juntar === undefined || estaBorrada(version)) return { version, seJunta: false };
    const sobre = juntar({ id, base, local, remota, combinada: version });
    return { version: { ...version, sobre }, seJunta: sobre !== version.sobre };
  }

  /**
   * Dos versiones del mismo registro: se combinan si se puede y, si no, se
   * guardan las dos hasta que la persona decida.
   *
   * `luego` si ahora no se puede juntar lo de dentro, porque la aplicación está bloqueada y no
   * hay con qué abrirlo. No se toca nada: lo de aquí está sin subir, y al subirlo volverá a
   * chocar.
   */
  async function resolverChoque(
    local: RegistroLocal,
    recibida: VersionRemota,
  ): Promise<'combinado' | 'conflicto' | 'luego'> {
    const remoto = await conSusVinculos(recibida, local);
    let combinacion: ReturnType<typeof combinar>;
    try {
      combinacion = combinar(local, local.base, remoto);
    } catch {
      return 'luego';
    }
    let combinada = combinacion?.version ?? null;
    // Se borró en los dos sitios: no hay nada que elegir. Pero antes se ha mirado si solo uno
    // había escrito: en la papelera se queda lo último, por si se arrepiente.
    if (combinada === null && estaBorrada(local) && estaBorrada(remoto)) {
      combinada = { ...versionDe(remoto), sobre: sobreConContenido(remoto.sobre, local.sobre) };
    }

    if (combinada === null) {
      await anotarConflicto(local, remoto);
      await almacen.guardar({
        ...local,
        estado: 'conflicto',
        revisionRemota: remoto.revision,
      });
      return 'conflicto';
    }

    const abiertos = await conflictosDe(local);
    const anterior = conElServidor(abiertos);
    if (anterior !== undefined) await almacen.eliminarConflicto(anterior.id);
    // Lo que falte por decidir con algo de aquí sigue sin decidirse.
    const siguePorDecidir = abiertos.length > (anterior === undefined ? 0 : 1);

    const yaEstaArriba =
      !siguePorDecidir &&
      combinacion?.seJunta !== true &&
      mismaVersion(combinada, remoto) &&
      // Los datos coinciden, pero lo escrito aún no ha llegado.
      (sinSobre.has(local.tipoEntidad) || !faltaElSobre(combinada, remoto));
    if (!yaEstaArriba && !siguePorDecidir) quedaPorSubir = true;
    await almacen.guardar({
      ...local,
      ...combinada,
      version: yaEstaArriba ? remoto.version : remoto.version + 1,
      revisionRemota: remoto.revision,
      estado: siguePorDecidir
        ? 'conflicto'
        : yaEstaArriba
          ? 'sincronizado'
          : estadoPorSubir({ ...combinada, revisionRemota: remoto.revision }),
      actualizadoEn: ahora(),
      base: yaEstaArriba ? undefined : versionDe(remoto),
    });
    return 'combinado';
  }

  /**
   * El estado que le toca a un registro al editarlo o retirarlo.
   *
   * Con un conflicto sin resolver sigue en conflicto: se puede seguir
   * escribiendo, pero subirlo antes de decidir pisaría la otra versión.
   */
  async function estadoTrasTocar(
    existente: RegistroLocal | null,
    eliminadoEn: string | null,
  ): Promise<EstadoSincronizacion> {
    const estado = estadoPorSubir({
      eliminadoEn,
      revisionRemota: existente?.revisionRemota ?? 0,
    });
    if (existente?.estado !== 'conflicto') return estado;
    return (await conflictosDe(existente)).length === 0 ? estado : 'conflicto';
  }

  /**
   * Guarda un cambio local. No toca la red: eso es lo que permite el offline.
   *
   * `marca` es cómo estaba lo que se cambia cuando se leyó. Con ella, si lo guardado ya
   * no es eso, no se pisa. Sin ella se guarda sin mirar: vale para quien lo acaba de leer.
   */
  async function guardarCambio(parametros: CambioLocal): Promise<RegistroLocal> {
    const { id } = parametros;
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
      estado: await estadoTrasTocar(existente, null),
      creadoEn: existente?.creadoEn ?? instante,
      actualizadoEn: instante,
      eliminadoEn: null,
      dispositivoId,
      base: baseAlEditar(existente),
    };

    const { marca } = parametros;
    const loQueSeLeyo =
      existente === null ||
      marca === undefined ||
      (marca !== null && mismaVersion(marca, versionDe(existente)));
    if (!loQueSeLeyo) return guardarSobreOtraVersion(registro, marca ?? undefined, existente);

    await almacen.guardar(registro);
    return registro;
  }

  /**
   * Guarda algo que se escribió sobre una versión que ya no es la guardada.
   *
   * Es lo mismo que pasa entre dos teléfonos, y se resuelve igual: `leida` es lo último
   * que las dos tuvieron en común. Lo escrito se queda siempre; si no se puede juntar con
   * lo que hay, lo que hay se guarda al lado hasta que la persona decida.
   */
  async function guardarSobreOtraVersion(
    escrito: RegistroLocal,
    leida: VersionRegistro | undefined,
    existente: RegistroLocal,
  ): Promise<RegistroLocal> {
    const guardada: VersionRemota = {
      ...versionDe(existente),
      version: existente.version,
      revision: existente.revisionRemota,
      actualizadoEn: existente.actualizadoEn,
    };

    // Lo que hay es lo del servidor: es un choque con él, y se sigue desde su versión.
    if (existente.estado === 'sincronizado' && existente.revisionRemota > 0) {
      if ((await resolverChoque({ ...escrito, base: leida }, guardada)) === 'luego') {
        // Aquí no hay un después: se dice, y lo escrito se queda en pantalla.
        throw new Error('Ahora no se puede abrir lo que había para juntarlo');
      }
      return (await almacen.obtener(escrito.tipoEntidad, escrito.id)) ?? escrito;
    }

    // Lo que hay también está sin subir. Para el servidor nada cambia: se sigue desde la
    // versión que él confirmó.
    const combinada = combinar(escrito, leida, guardada)?.version ?? null;
    if (combinada === null) await anotarConflicto(escrito, guardada, true);
    const registro: RegistroLocal =
      combinada === null
        ? { ...escrito, estado: 'conflicto' }
        : {
            ...escrito,
            ...combinada,
            estado: await estadoTrasTocar(existente, combinada.eliminadoEn),
          };
    await almacen.guardar(registro);
    return registro;
  }

  /**
   * Cambia solo unos datos de lo que haya ahora.
   *
   * Para lo que se anota al acabar algo que ha tardado, como subir un archivo: entretanto
   * han podido cambiar los demás, o haberse borrado, y entonces no hay nada que anotar.
   */
  async function guardarDatos(
    tipoEntidad: string,
    id: string,
    datos: Metadatos,
  ): Promise<RegistroLocal | null> {
    const existente = await almacen.obtener(tipoEntidad, id);
    if (existente === null || existente.eliminadoEn !== null) return null;
    const { sobre, metadatos } = existente;
    return guardarCambio({ id, tipoEntidad, sobre, metadatos: { ...metadatos, ...datos } });
  }

  /** Saca algo de la papelera, tal y como estaba. */
  async function guardarRestauracion(
    tipoEntidad: string,
    id: string,
  ): Promise<RegistroLocal | null> {
    const existente = await almacen.obtener(tipoEntidad, id);
    if (existente === null || existente.eliminadoEn === null) return null;
    return guardarCambio({ id, tipoEntidad, sobre: existente.sobre });
  }

  /**
   * Vuelve a intentar lo que el servidor rechazó.
   *
   * No toca lo que está en conflicto de verdad: eso espera una decisión.
   */
  async function guardarReintento(tipoEntidad: string, id: string): Promise<void> {
    const existente = await almacen.obtener(tipoEntidad, id);
    if (existente === null || existente.estado !== 'conflicto') return;
    if ((await conflictosDe(existente)).length > 0) return;
    await almacen.guardar({ ...existente, estado: estadoPorSubir(existente) });
  }

  /**
   * Borrado lógico. El registro sigue existiendo hasta que se purgue.
   *
   * `seFueCon` es lo que lo llevaba, si se borra por haber borrado aquello.
   */
  async function guardarEliminacion(
    tipoEntidad: string,
    id: string,
    seFueCon: string | null,
  ): Promise<RegistroLocal | null> {
    const existente = await almacen.obtener(tipoEntidad, id);
    if (existente === null) {
      return null;
    }
    const instante = ahora();
    const registro: RegistroLocal = {
      ...existente,
      estado: await estadoTrasTocar(existente, instante),
      eliminadoEn: instante,
      seFueCon,
      actualizadoEn: instante,
      version: versionAlEditar(existente),
      dispositivoId,
      base: baseAlEditar(existente),
    };
    await almacen.guardar(registro);
    return registro;
  }

  async function aplicarResultado(
    enviado: RegistroLocal,
    resultado: ResultadoCambio | undefined,
  ): Promise<'aceptado' | 'combinado' | 'conflicto' | 'rechazado' | 'sinRespuesta'> {
    // Se vuelve a leer: entre que salió y que contestan pueden pasar segundos,
    // y la persona ha podido seguir escribiendo.
    const registro = (await almacen.obtener(enviado.tipoEntidad, enviado.id)) ?? enviado;
    // Lo que está en conflicto no se envía: si ahora lo está, ha sido mientras viajaba.
    // Diga lo que diga el servidor, hasta que se decida no puede volver a salir.
    const siNoEsperaDecision = (estado: EstadoSincronizacion): EstadoSincronizacion =>
      registro.estado === 'conflicto' ? 'conflicto' : estado;

    if (resultado === undefined) {
      // El servidor no se pronunció: se reintenta más adelante.
      await almacen.guardar({ ...registro, estado: siNoEsperaDecision('pendiente') });
      return 'sinRespuesta';
    }

    if (resultado.estado === 'aceptado') {
      if (registro.estado === 'conflicto' || !esLaMismaEdicion(registro, enviado)) {
        // Llegó lo que se envió, pero ya hay algo más nuevo aquí. Se anota
        // sobre qué versión va y espera a la ronda siguiente.
        await almacen.guardar({
          ...registro,
          estado: siNoEsperaDecision(
            estadoPorSubir({ ...registro, revisionRemota: resultado.revision }),
          ),
          version: resultado.version + 1,
          revisionRemota: resultado.revision,
          base: versionDe(enviado),
        });
        return 'aceptado';
      }
      await almacen.guardar({
        ...registro,
        estado: 'sincronizado',
        version: resultado.version,
        revisionRemota: resultado.revision,
        // Los días de la papelera los cuenta el servidor, no este reloj.
        eliminadoEn: resultado.eliminadoEn ?? registro.eliminadoEn,
        base: undefined,
      });
      return 'aceptado';
    }

    if (resultado.estado === 'conflicto') {
      const desenlace = await resolverChoque(registro, {
        version: resultado.versionRemota,
        revision: resultado.revisionRemota,
        sobre: resultado.sobreRemoto,
        metadatos: resultado.metadatosRemotos,
        eliminadoEn: resultado.eliminadoRemotoEn,
        actualizadoEn: resultado.actualizadoRemotoEn,
      });
      return desenlace === 'luego' ? 'sinRespuesta' : desenlace;
    }

    if (resultado.estado === 'ausente') {
      const deNuevo = comoSiNuncaHubieraSubido(registro);
      await almacen.guardar({ ...deNuevo, estado: siNoEsperaDecision(deNuevo.estado) });
      if (registro.eliminadoEn === null) await devolverLoSuyo(registro);
      quedaPorSubir = true;
      return 'sinRespuesta';
    }

    // Rechazo: si es reintentable se deja pendiente para el siguiente
    // intento; si no, queda en conflicto para que no se pierda en silencio.
    await almacen.guardar({
      ...registro,
      estado: resultado.reintentable ? siNoEsperaDecision('pendiente') : 'conflicto',
    });
    return 'rechazado';
  }

  /**
   * Aplica un cambio bajado del servidor.
   *
   * Si el registro local tiene cambios sin enviar, no se pisa: se marca
   * conflicto. Esta es la regla que impide la pérdida silenciosa de datos.
   */
  async function guardarCambioEntrante(
    cambio: CambioEntrante,
  ): Promise<'aplicado' | 'conflicto' | 'ignorado'> {
    const local = await almacen.obtener(cambio.tipoEntidad, cambio.id);

    if (local !== null && local.revisionRemota >= cambio.revision) {
      const { sobre } = cambio;
      if (
        local.revisionRemota > cambio.revision ||
        sobre === null ||
        !faltaElSobre({ sobre }, local)
      ) {
        // Ya lo teníamos: repetir una descarga no debe cambiar nada.
        return 'ignorado';
      }
      // Lo bajó una versión de la aplicación que no sabía que esto tuviera algo escrito. Es
      // lo que ya había allí, así que cuenta también como lo que se tenía en común.
      await almacen.guardar({
        ...local,
        sobre,
        ...(local.base === undefined ? {} : { base: { ...local.base, sobre } }),
      });
      return 'aplicado';
    }

    if (cambio.operacion === 'purge') {
      // Con revisión 0 el servidor no lo conocía: no es de esto de lo que avisa.
      if (local === null || local.revisionRemota === 0) return 'ignorado';
      // Un adjunto no espera a su dueño para subir: puede haber llegado ya, y entonces su
      // revisión es posterior a cuando aquel se fue.
      const quedaAlgoSuyo = async (): Promise<boolean> =>
        [...(await loQueNoLlegoASubir(local)), ...(await adjuntosDe(local))].some(
          ({ eliminadoEn, revisionRemota }) =>
            eliminadoEn === null && (revisionRemota === 0 || revisionRemota > cambio.revision),
        );
      if (local.estado === 'sincronizado' && !(await quedaAlgoSuyo())) {
        await quitarDelTodo(local);
        return 'aplicado';
      }
      // Se borró en otro sitio hace un mes, y aquí se ha seguido escribiendo: en él, o en
      // algo que cuelga de él.
      // Lo escrito no se pierde: vuelve a subir como algo nuevo. Y si aquí se
      // borró después, su plazo cuenta desde que se borró aquí.
      const abiertos = await conflictosDe(local);
      const conflicto = conElServidor(abiertos);
      if (conflicto !== undefined) await almacen.eliminarConflicto(conflicto.id);
      const siguePorDecidir = abiertos.length > (conflicto === undefined ? 0 : 1);
      const deNuevo = comoSiNuncaHubieraSubido(local);
      await almacen.guardar(siguePorDecidir ? { ...deNuevo, estado: 'conflicto' } : deNuevo);
      if (local.eliminadoEn === null) await devolverLoSuyo(local, cambio.revision);
      quedaPorSubir = true;
      return 'aplicado';
    }

    // Con revisión 0 el servidor no lo ha tenido: es lo que se borró aquí antes de subirlo.
    // Consta al día porque no hay nada que decirle, pero lo que llega no viene de ello.
    const hayAlgoQueElNoSabe =
      local !== null && (local.estado !== 'sincronizado' || local.revisionRemota === 0);
    if (hayAlgoQueElNoSabe && cambio.sobre !== null) {
      // Vale también para lo que ya estaba en conflicto: hasta que la persona
      // decida, en pantalla sigue lo que escribió aquí. Cambiárselo por la
      // otra versión sería decidir por ella.
      const desenlace = await resolverChoque(local, {
        version: cambio.version,
        revision: cambio.revision,
        sobre: cambio.sobre,
        metadatos: cambio.metadatos,
        eliminadoEn: cambio.eliminadoEn,
        actualizadoEn: cambio.actualizadoEn,
      });
      // Si ya se estaba decidiendo también cuenta: la otra versión es otra, y quien la tenga
      // delante tiene que verla. La que ya se conocía se ha ignorado arriba.
      if (desenlace === 'luego') return 'ignorado';
      return desenlace === 'combinado' ? 'aplicado' : 'conflicto';
    }

    const instante = ahora();
    const eliminadoEn = cambio.eliminadoEn ?? (cambio.operacion === 'delete' ? instante : null);
    if (cambio.sobre === null) {
      // Sin contenido solo sirve para saber que algo que ya estaba aquí se
      // ha borrado.
      if (local === null || eliminadoEn === null) return 'ignorado';
      await almacen.guardar({
        ...local,
        estado: 'sincronizado',
        eliminadoEn,
        seFueCon: undefined,
        version: cambio.version,
        revisionRemota: cambio.revision,
        actualizadoEn: instante,
      });
      return 'aplicado';
    }

    await almacen.guardar({
      id: cambio.id,
      usuarioId,
      tipoEntidad: cambio.tipoEntidad,
      sobre: local === null ? cambio.sobre : sobreConContenido(cambio.sobre, local.sobre),
      metadatos: (await conSusVinculos(cambio, local)).metadatos,
      version: cambio.version,
      revisionRemota: cambio.revision,
      estado: 'sincronizado',
      creadoEn: laPrimera(local?.creadoEn, cambio.creadoEn) ?? instante,
      // No es de cuando nos hemos enterado: al estrenar teléfono, todo parecería de hoy.
      actualizadoEn: cambio.actualizadoEn ?? instante,
      // Lo que se borró en otro teléfono también va a la papelera de este: es
      // donde alguien lo buscará si cambia de móvil.
      eliminadoEn,
      dispositivoId: local?.dispositivoId ?? null,
    });
    return 'aplicado';
  }

  interface Recuento {
    enviados: number;
    recibidos: number;
    conflictos: number;
    rechazados: number;
  }

  const cambioDe = (registro: RegistroLocal, metadatos: Metadatos): CambioSaliente => ({
    id: registro.id,
    tipoEntidad: registro.tipoEntidad,
    operacion: operacionDe(registro),
    sobre: registro.sobre,
    metadatos,
    // El servidor compara contra la última versión que confirmamos, no
    // contra la local, que ya incluye los cambios sin enviar.
    versionBase: registro.version - 1,
    revisionBase: registro.revisionRemota,
    dispositivoId: registro.dispositivoId,
    creadoEn: registro.creadoEn,
  });

  /**
   * Lo que se le puede decir al servidor de este registro, o `null` si tiene que esperar.
   *
   * Nada puede nombrar a algo que él no tenga. Si aquello está por subir, va antes. Si no
   * va a subir —se borró aquí sin haber llegado nunca, o no se lo admiten—, lo que lo
   * nombra se manda sin decirlo cuando puede ir sin ello, y si no, espera.
   */
  async function loQueSePuedeDecir(
    registro: RegistroLocal,
    subirAntes: (otro: RegistroLocal) => Promise<void>,
  ): Promise<Metadatos | null> {
    if (registro.eliminadoEn !== null) return registro.metadatos;
    const metadatos: Record<string, ValorMetadato> = { ...registro.metadatos };
    for (const referencia of referenciasDe(registro.tipoEntidad)) {
      let otro = await nombrado(referencia, registro.metadatos);
      if (otro !== null && otro.revisionRemota === 0) {
        await subirAntes(otro);
        otro = await nombrado(referencia, registro.metadatos);
      }
      // Si aquí no está, no se sabe: puede que él sí lo tenga.
      if (otro === null || otro.revisionRemota > 0) continue;
      if (referencia.opcional !== true) return null;
      metadatos[referencia.columna] = null;
    }
    return metadatos;
  }

  /**
   * Manda un registro. Si le falta algo que nombra y puede ir sin ello, va sin ello.
   *
   * Lo que falta es de lo que aquí tampoco hay: un sermón que su iglesia retiró, o algo que
   * ya salió de la papelera. En este teléfono se sigue diciendo.
   */
  async function mandar(
    registro: RegistroLocal,
    metadatos: Metadatos,
  ): Promise<ResultadoCambio | undefined> {
    const [resultado] = await remoto.enviar([cambioDe(registro, metadatos)]);
    if (resultado?.estado !== 'rechazado' || resultado.motivo !== FALTA_LO_QUE_NOMBRA) {
      return resultado;
    }
    const opcionales = referenciasDe(registro.tipoEntidad).filter(
      ({ columna, opcional }) => opcional === true && (metadatos[columna] ?? null) !== null,
    );
    if (opcionales.length > 0) {
      const sinEllos = Object.fromEntries(opcionales.map(({ columna }) => [columna, null]));
      return mandar(registro, { ...metadatos, ...sinEllos });
    }
    // Si aquello está aquí es que se acaba de purgar allí: el aviso llega en esta ronda, y
    // con él se arregla. Si no, no se va a arreglar solo, y callarlo sería dejarlo sin
    // copia para siempre: que se vea en lo que hay por decidir.
    for (const referencia of referenciasDe(registro.tipoEntidad)) {
      if ((await nombrado(referencia, metadatos)) !== null) return resultado;
    }
    return { ...resultado, reintentable: false };
  }

  /** Envía todo lo que está sin subir. */
  async function subir(recuento: Recuento): Promise<void> {
    const yaVistos = new Set<string>();

    async function subirUno({ tipoEntidad, id }: RegistroLocal): Promise<void> {
      if (yaVistos.has(`${tipoEntidad}:${id}`)) return;
      yaVistos.add(`${tipoEntidad}:${id}`);
      // Como esté ahora: ha podido cambiar mientras viajaban los de antes.
      const registro = await almacen.obtener(tipoEntidad, id);
      if (registro === null) return;
      if (registro.estado === 'sincronizado' || registro.estado === 'conflicto') return;
      const metadatos = await loQueSePuedeDecir(registro, subirUno);
      if (metadatos === null) return;

      exigirQueSiga();
      const resultado = await mandar(registro, metadatos);
      const desenlace = await enTurnoDeLaRonda(async () => {
        const comoQueda = await aplicarResultado(registro, resultado);
        const queda = await almacen.obtener(tipoEntidad, id);
        const acabaDeLlegar = registro.revisionRemota === 0 && (queda?.revisionRemota ?? 0) > 0;
        if (acabaDeLlegar) await devolverVinculos(registro);
        return comoQueda;
      });
      if (desenlace === 'aceptado') recuento.enviados += 1;
      // Al combinar entra aquí algo del otro dispositivo.
      if (desenlace === 'combinado') recuento.recibidos += 1;
      if (desenlace === 'conflicto') recuento.conflictos += 1;
      if (desenlace === 'rechazado') recuento.rechazados += 1;
    }

    for (const registro of await almacen.pendientesDeEnvio()) await subirUno(registro);
  }

  /**
   * Quita de la papelera lo que ya nadie va a avisar de que hay que quitar.
   *
   * Lo que solo existió en este teléfono, a los treinta días: el servidor no
   * sabe nada de ello. Lo demás lo purga él, y avisa; quitarlo antes dejaría
   * sin rastro aquí algo que allí todavía existe. Pero un aviso se puede perder
   * —se escribía justo mientras purgaba—, y lo que alguien borró no puede
   * quedarse para siempre: pasado otro tanto, se quita igual.
   */
  async function vaciarPapeleraLocal(): Promise<void> {
    const instante = new Date(ahora()).getTime();
    for (const registro of await almacen.listarEliminados()) {
      if (registro.estado !== 'sincronizado' || registro.eliminadoEn === null) continue;
      const espera = registro.revisionRemota === 0 ? DIAS_DE_PAPELERA : 2 * DIAS_DE_PAPELERA;
      if (instante - new Date(registro.eliminadoEn).getTime() > espera * 86_400_000) {
        // Como hace el servidor: con algo se va lo que no puede estar sin ello.
        if (registro.revisionRemota === 0) {
          for (const suyo of await loQueNoLlegoASubir(registro)) await quitarDelTodo(suyo);
        }
        await quitarDelTodo(registro);
      }
    }
  }

  const alCambiarAlgo = new Set<() => void>();

  /**
   * Una ronda. Si cambia algo de lo que hay aquí, avisa al acabar.
   *
   * También si se corta a medias: lo que entró antes del corte ya está guardado, y sin
   * avisar no se vería hasta volver a abrir la aplicación.
   */
  async function ejecutarRonda(): Promise<ResumenSincronizacion> {
    const recuento: Recuento = { enviados: 0, recibidos: 0, conflictos: 0, rechazados: 0 };
    try {
      return await ejecutarCiclo(recuento);
    } finally {
      const { recibidos, conflictos, rechazados } = recuento;
      if (!parado && recibidos + conflictos + rechazados > 0) {
        alCambiarAlgo.forEach((avisar) => avisar());
      }
    }
  }

  /** Un ciclo completo, en el orden estricto del Documento 7. */
  async function ejecutarCiclo(recuento: Recuento): Promise<ResumenSincronizacion> {
    await subir(recuento);

    // Solo después de subir se descarga, para no sobrescribir lo propio con
    // una versión anterior del servidor.
    //
    // Se repite hasta que no queda nada. Con un solo lote por ronda, un
    // teléfono nuevo tardaría horas en tener el diario de años, y mientras
    // tanto parecería que falta. El cursor se guarda en cada lote: si se corta
    // a medias, la siguiente ronda sigue donde iba.
    let quedanCambios = true;
    while (quedanCambios) {
      const cursor = await almacen.leerCursorSincronizacion();
      exigirQueSiga();
      const descarga = await remoto.descargar({ desdeRevision: cursor, limite: tamanoLote });

      for (const cambio of descarga.cambios) {
        const desenlace = await enTurnoDeLaRonda(() => guardarCambioEntrante(cambio));
        if (desenlace === 'aplicado') recuento.recibidos += 1;
        if (desenlace === 'conflicto') recuento.conflictos += 1;
      }

      exigirQueSiga();
      await almacen.escribirCursorSincronizacion(descarga.revisionFinal);

      // Un lote sin llenar es el último. Y si el cursor no avanza se para
      // aunque venga lleno: pedir lo mismo otra vez no acabaría nunca.
      quedanCambios = descarga.cambios.length >= tamanoLote && descarga.revisionFinal > cursor;
    }
    await almacen.anotarQueSeTrajoTodo();

    if (quedaPorSubir) {
      quedaPorSubir = false;
      await subir(recuento);
    }
    await enTurnoDeLaRonda(vaciarPapeleraLocal);

    return {
      ...recuento,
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
   * Devuelve si se ha decidido. No se decide si la otra versión ya no es `versionRemota`,
   * que es la que se enseñó: llegó otra mientras elegía, y se perdería sin haberla visto.
   *
   * `fusionado` recibe el sobre resultante de combinar ambas versiones, que
   * prepara el módulo correspondiente porque solo él sabe descifrarlas.
   *
   * `conservar_ambas` deja en su sitio la del otro dispositivo y guarda la de
   * este como un registro nuevo. Su sobre llega ya preparado porque el
   * cifrado va atado al identificador y el de antes no valdría.
   */
  async function aplicarDecision(parametros: {
    readonly conflictoId: string;
    readonly versionRemota: number;
    readonly eleccion: EleccionConflicto;
    readonly sobreFusionado?: SobreCifrado;
    readonly copia?: { readonly id: string; readonly sobre: SobreCifrado };
  }): Promise<boolean> {
    const conflictos = await almacen.listarConflictos();
    const conflicto = conflictos.find((candidato) => candidato.id === parametros.conflictoId);
    // Ya no hay nada que decidir.
    if (conflicto === undefined) return true;

    const registro = await almacen.obtener(conflicto.tipoEntidad, conflicto.entidadId);
    if (registro === null) {
      await almacen.eliminarConflicto(parametros.conflictoId);
      return true;
    }
    if (conflicto.versionRemota !== parametros.versionRemota) return false;

    const instante = ahora();
    const remota: VersionRegistro = {
      sobre: sobreConContenido(conflicto.sobreRemoto, registro.sobre),
      metadatos: conflicto.metadatosRemotos ?? registro.metadatos,
      eliminadoEn: conflicto.eliminadoRemotoEn ?? null,
    };

    // La otra también es de aquí: el servidor no la tiene, y nada de lo suyo cambia.
    const otraDeAqui = conflicto.otraDeAqui === true;
    const siguePorDecidir = (await conflictosDe(registro)).length > 1;

    /**
     * Se envía partiendo de la última versión que confirmó el servidor, que en un choque
     * con él es la suya: el próximo envío ya no choca.
     */
    const subirPorEncima = (version: VersionRegistro): Promise<void> =>
      almacen.guardar({
        ...registro,
        ...version,
        version: otraDeAqui ? registro.version : conflicto.versionRemota + 1,
        estado: siguePorDecidir ? 'conflicto' : estadoPorSubir({ ...registro, ...version }),
        actualizadoEn: instante,
        base: otraDeAqui ? registro.base : remota,
      });

    if (parametros.eleccion === 'conservar_ambas') {
      if (parametros.copia === undefined) {
        throw new Error('Conservar las dos necesita la copia ya preparada');
      }
      // Primero la copia: si se cortara aquí, sobraría una y no faltaría.
      await guardarCambio({
        id: parametros.copia.id,
        tipoEntidad: registro.tipoEntidad,
        sobre: parametros.copia.sobre,
        metadatos: registro.metadatos,
      });
    }

    if (parametros.eleccion === 'conservar_remoto' && remota.eliminadoEn !== null) {
      // Aceptar que se borró. A la papelera va lo de este teléfono, que es lo
      // último que se escribió: si se arrepiente, que lo encuentre.
      await subirPorEncima({ ...versionDe(registro), eliminadoEn: remota.eliminadoEn });
    } else if (
      parametros.eleccion === 'conservar_remoto' ||
      parametros.eleccion === 'conservar_ambas'
    ) {
      if (otraDeAqui || siguePorDecidir) {
        await subirPorEncima(remota);
      } else {
        await almacen.guardar({
          ...registro,
          ...remota,
          version: conflicto.versionRemota,
          estado: 'sincronizado',
          actualizadoEn: instante,
          base: undefined,
        });
      }
    } else if (registro.eliminadoEn !== null) {
      // Mantenerlo borrado. A la papelera va la otra versión, por lo mismo.
      await subirPorEncima({ ...remota, eliminadoEn: registro.eliminadoEn });
    } else {
      await subirPorEncima({
        ...versionDe(registro),
        // Sin fusión preparada, el del registro y no el del conflicto: ha
        // podido seguir escribiendo.
        sobre:
          parametros.eleccion === 'fusionado' && parametros.sobreFusionado !== undefined
            ? parametros.sobreFusionado
            : registro.sobre,
      });
    }

    await almacen.eliminarConflicto(parametros.conflictoId);
    return true;
  }

  const alGuardarse = new Set<(escritura: EscrituraAqui) => void>();

  /** Lo que hace la persona, que es lo que deja algo por subir. */
  async function escribirAqui<T extends RegistroLocal | null | boolean | void>(
    de: EscrituraAqui['de'],
    tarea: () => Promise<T>,
  ): Promise<T> {
    const resultado = await enTurno(tarea);
    // Lo que se guarda justo al salir se guarda, pero ya no hay a quién decírselo.
    if (parado) return resultado;
    opciones.alQuedarPorSubir?.();
    const porDecidir = typeof resultado === 'object' && resultado?.estado === 'conflicto';
    alGuardarse.forEach((avisar) => avisar({ porDecidir, de }));
    return resultado;
  }

  return {
    /** Avisa cada vez que la persona guarda algo aquí. Devuelve cómo dejar de avisar. */
    alEscribir(avisar: (escritura: EscrituraAqui) => void): () => void {
      alGuardarse.add(avisar);
      return () => alGuardarse.delete(avisar);
    },
    /**
     * Avisa cada vez que una ronda cambia lo que hay aquí, o lo que hay por decidir.
     * Devuelve cómo dejar de avisar.
     */
    alLlegar(avisar: () => void): () => void {
      alCambiarAlgo.add(avisar);
      return () => alCambiarAlgo.delete(avisar);
    },
    registrarCambioLocal: ({
      id = generarUuid(),
      ...cambio
    }: Omit<CambioLocal, 'id'> & Partial<Pick<CambioLocal, 'id'>>) =>
      escribirAqui({ tipoEntidad: cambio.tipoEntidad, id }, () => guardarCambio({ ...cambio, id })),
    registrarDatosLocales: (tipoEntidad: string, id: string, datos: Metadatos) =>
      escribirAqui({ tipoEntidad, id }, () => guardarDatos(tipoEntidad, id, datos)),
    registrarEliminacionLocal: (
      tipoEntidad: string,
      id: string,
      { seFueCon = null }: { readonly seFueCon?: string | null } = {},
    ) => escribirAqui({ tipoEntidad, id }, () => guardarEliminacion(tipoEntidad, id, seFueCon)),
    registrarRestauracionLocal: (tipoEntidad: string, id: string) =>
      escribirAqui({ tipoEntidad, id }, () => guardarRestauracion(tipoEntidad, id)),
    registrarReintento: (tipoEntidad: string, id: string) =>
      escribirAqui({ tipoEntidad, id }, () => guardarReintento(tipoEntidad, id)),
    quedaPorSubir: async (): Promise<boolean> => {
      for (const registro of await almacen.pendientesDeEnvio()) {
        if (!(await seFueConOtro(registro))) return true;
      }
      return false;
    },
    sincronizar,
    /**
     * La sesión se ha cerrado. No pide nada más, y lo que esté en camino no se guarda.
     *
     * Quien entre después lleva otro motor. Este no vuelve a andar.
     */
    parar(): void {
      parado = true;
    },
    estaParado: (): boolean => parado,
    resolverConflicto: (parametros: Parameters<typeof aplicarDecision>[0]) =>
      escribirAqui(null, () => aplicarDecision(parametros)),
    conflictosPendientes: () => almacen.listarConflictos(),
    /** Lo que el servidor no ha querido y no tiene otra versión con la que elegir. */
    rechazadosPendientes: async (): Promise<readonly RegistroLocal[]> => {
      const conConflicto = new Set(
        (await almacen.listarConflictos()).map(
          (conflicto) => `${conflicto.tipoEntidad}:${conflicto.entidadId}`,
        ),
      );
      return (await almacen.listarDetenidos()).filter(
        (registro) => !conConflicto.has(`${registro.tipoEntidad}:${registro.id}`),
      );
    },
  };
}

export type MotorSincronizacion = ReturnType<typeof crearMotorSincronizacion>;

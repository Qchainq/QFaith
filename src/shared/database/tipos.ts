// Modelo de la base local.
//
// Todo registro sincronizable vive aquí con su sobre cifrado y su estado de
// sincronización. La base local guarda exactamente lo mismo que el servidor:
// nunca texto en claro (Documento 7, «la base de datos local permanece
// cifrada»).
import type { SobreCifrado } from '@shared/services/crypto/tipos';

/**
 * Valor que puede llevar un metadato.
 *
 * Admite objetos y listas porque algunas columnas del esquema son `jsonb`
 * —la configuración de repetición de un hábito, por ejemplo—. Sigue siendo
 * **todo lo que el servidor puede leer**: nada sensible entra aquí.
 */
export type ValorMetadato =
  | string
  | number
  | boolean
  | null
  | readonly ValorMetadato[]
  | { readonly [clave: string]: ValorMetadato };

export type Metadatos = Readonly<Record<string, ValorMetadato>>;

/** Los seis estados del Documento 7. */
export const ESTADOS_SINCRONIZACION = [
  'nuevo',
  'modificado',
  'sincronizado',
  'pendiente',
  'eliminado',
  'conflicto',
] as const;

export type EstadoSincronizacion = (typeof ESTADOS_SINCRONIZACION)[number];

export type OperacionSincronizacion = 'create' | 'update' | 'delete';

/** Lo que dice un registro, sin nada de cómo se sincroniza. */
export interface VersionRegistro {
  readonly sobre: SobreCifrado;
  readonly metadatos: Metadatos;
  readonly eliminadoEn: string | null;
}

/**
 * Cómo estaba un registro cuando se abrió el formulario que lo cambia.
 *
 * Entre abrirlo y guardar pueden pasar horas, y mientras tanto puede llegar otra
 * versión de otro teléfono. Quien guarda entrega la marca y el motor mira si lo
 * guardado sigue siendo eso. Si no lo es, junta las dos y, si no puede, las deja en
 * «por decidir»: ni se pisa lo que llegó ni se pierde lo escrito.
 *
 * `null` es que al abrirlo no había nada. No darla (`undefined`) es otra cosa: quien
 * acaba de leer lo que cambia, como al marcar una casilla, no la necesita.
 *
 * Se lee con `leerMarca`, **antes** que lo que se enseña. Los módulos la pasan del
 * formulario al motor sin mirarla.
 */
export type MarcaDeVersion = VersionRegistro | null;

/** Lo que se entrega para guardar algo que se leyó antes. */
export interface ConMarca {
  readonly marca?: MarcaDeVersion | undefined;
}

/** Lo que sale de un formulario: ahí la marca no se puede olvidar. */
export type DesdeFormulario<T extends ConMarca> = T & { readonly marca: MarcaDeVersion };

/** Cuánto espera algo en la papelera. El servidor impone el mismo plazo. */
export const DIAS_DE_PAPELERA = 30;

/** Fila tal y como se almacena en el dispositivo. */
export interface RegistroLocal {
  readonly id: string;
  readonly usuarioId: string;
  readonly tipoEntidad: string;
  readonly sobre: SobreCifrado;
  /** Metadatos no sensibles que el servidor sí necesita para indexar. */
  readonly metadatos: Metadatos;
  readonly version: number;
  /** Última revisión conocida del servidor para este registro. */
  readonly revisionRemota: number;
  readonly estado: EstadoSincronizacion;
  readonly creadoEn: string;
  readonly actualizadoEn: string;
  readonly eliminadoEn: string | null;
  /**
   * Con qué se fue a la papelera: el identificador de lo que lo llevaba, o `null` si se
   * quitó suelto. Falta si se borró en otro teléfono, que no lo cuenta.
   */
  readonly seFueCon?: string | null | undefined;
  readonly dispositivoId: string | null;
  /**
   * La última versión que confirmó el servidor, mientras haya cambios sin
   * subir. Es lo que permite saber quién cambió qué si otro dispositivo
   * escribe a la vez.
   */
  readonly base?: VersionRegistro | undefined;
}

/** Conflicto pendiente de decisión del usuario. */
export interface ConflictoLocal {
  readonly id: string;
  readonly usuarioId: string;
  readonly tipoEntidad: string;
  readonly entidadId: string;
  readonly versionLocal: number;
  readonly versionRemota: number;
  /** Ambas versiones se conservan cifradas hasta que el usuario decide. */
  readonly sobreLocal: SobreCifrado;
  readonly sobreRemoto: SobreCifrado;
  /** Los datos en claro de la otra versión. Falta en los guardados antes de existir. */
  readonly metadatosRemotos?: Metadatos;
  /** Cuándo se borró en el otro dispositivo. Falta si allí sigue existiendo. */
  readonly eliminadoRemotoEn?: string;
  /** Cuándo se tocó en el otro dispositivo. Falta en los guardados antes de existir. */
  readonly actualizadoRemotoEn?: string;
  /**
   * La otra versión también se escribió aquí y el servidor no la tiene: algo cambió lo
   * guardado mientras se corregía en un formulario. Falta si es la del servidor.
   */
  readonly otraDeAqui?: true;
  readonly creadoEn: string;
}

/**
 * Algo que se ha bajado para tenerlo sin conexión, como un plan de lectura.
 *
 * No es un `RegistroLocal`: no lo ha escrito nadie de aquí, no tiene versiones
 * ni se sube nunca. Va cifrado igual. El contenido es público, pero haberlo
 * bajado dice qué está leyendo esta persona. Las últimas lecturas de la Biblia y la
 * traducción elegida, que tampoco salen del teléfono, se guardan aquí por lo mismo.
 */
export interface Descarga {
  readonly tipo: string;
  readonly id: string;
  readonly sobre: SobreCifrado;
  readonly descargadoEn: string;
}

/**
 * Lo que se estaba escribiendo y todavía no se ha guardado.
 *
 * Tampoco es un registro: nadie ha decidido guardarlo, así que no pasa por el
 * motor ni se sube nunca. Va cifrado como lo que acabará siendo.
 */
export interface BorradorLocal {
  /** El tipo de contenido que se escribe. */
  readonly tipo: string;
  /** Qué formulario: el del registro que se edita, o el de uno nuevo. */
  readonly clave: string;
  readonly sobre: SobreCifrado;
  readonly guardadoEn: string;
}

/**
 * Puerto de persistencia local.
 *
 * Existe como interfaz para que la lógica de sincronización se pueda probar
 * sin un dispositivo: en las pruebas se usa la implementación en memoria y
 * en el dispositivo la de SQLite.
 */
export interface AlmacenLocal {
  guardar(registro: RegistroLocal): Promise<void>;
  obtener(tipoEntidad: string, id: string): Promise<RegistroLocal | null>;
  listar(
    tipoEntidad: string,
    opciones?: {
      readonly incluirEliminados?: boolean;
      /** Solo lo que se ha creado o cambiado desde ese día, `AAAA-MM-DD` en UTC. */
      readonly desde?: string;
    },
  ): Promise<readonly RegistroLocal[]>;
  /** Todo lo que está en la papelera, de cualquier tipo. Lo último, primero. */
  listarEliminados(): Promise<readonly RegistroLocal[]>;
  /** Lo que no se sube hasta que la persona decida algo. */
  listarDetenidos(): Promise<readonly RegistroLocal[]>;
  /**
   * Borra un registro **de verdad**, con su conflicto si lo tenía.
   *
   * Solo para lo que ya cumplió su plazo en la papelera. Lo que borra una
   * persona se marca, no se quita (invariante 6).
   */
  quitar(tipoEntidad: string, id: string): Promise<void>;
  /** Registros con cambios sin enviar, en el orden en que deben enviarse. */
  pendientesDeEnvio(): Promise<readonly RegistroLocal[]>;
  guardarConflicto(conflicto: ConflictoLocal): Promise<void>;
  listarConflictos(): Promise<readonly ConflictoLocal[]>;
  eliminarConflicto(id: string): Promise<void>;
  /** Última revisión del servidor que este dispositivo ya ha descargado. */
  leerCursorSincronizacion(): Promise<number>;
  escribirCursorSincronizacion(revision: number): Promise<void>;
  /**
   * Si alguna vez se ha llegado hasta el final de lo que hay en la nube. El cursor no lo
   * dice: avanza con cada lote, y la primera descarga se puede cortar entre dos.
   */
  seTrajoTodo(): Promise<boolean>;
  anotarQueSeTrajoTodo(): Promise<void>;
  /**
   * Una descarga nueva sustituye a la que hubiera de lo mismo. Las que van juntas
   * entran juntas: o todas, o ninguna.
   */
  guardarDescargas(descargas: readonly Descarga[]): Promise<void>;
  obtenerDescarga(tipo: string, id: string): Promise<Descarga | null>;
  listarDescargas(tipo: string): Promise<readonly Descarga[]>;
  /**
   * Las borra del todo, también juntas. Sin `id`, todas las de ese tipo. Se pueden
   * volver a bajar: no van a la papelera.
   */
  quitarDescargas(
    cuales: readonly { readonly tipo: string; readonly id?: string }[],
  ): Promise<void>;
  /** Sustituye al que hubiera del mismo formulario. */
  guardarBorrador(borrador: BorradorLocal): Promise<void>;
  obtenerBorrador(tipo: string, clave: string): Promise<BorradorLocal | null>;
  /** Cuáles hay, sin lo que llevan dentro. Los más recientes, primero. */
  listarBorradores(): Promise<readonly Omit<BorradorLocal, 'sobre'>[]>;
  /** Lo borra del todo: nunca llegó a ser contenido, no va a la papelera. */
  quitarBorrador(tipo: string, clave: string): Promise<void>;
  vaciar(): Promise<void>;
}

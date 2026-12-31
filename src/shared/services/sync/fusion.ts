// Combinar dos versiones del mismo registro sin preguntar a nadie.
//
// El Documento 7 pide intentarlo antes de molestar a la persona, y la mayoría
// de los choques no lo son: alguien marcó una oración como respondida en la
// tableta mientras corregía el texto en el teléfono. Se compara cada parte con
// **la última versión que confirmó el servidor**: si solo la tocó uno, vale la
// de quien la tocó. Si la tocaron los dos, aquí no se decide.
//
// No hace falta descifrar nada. El sobre se compara por su resumen, que lleva
// clave y solo coincide si lo escrito es lo mismo.
import type { Metadatos, ValorMetadato, VersionRegistro } from '@shared/database/tipos';
import type { SobreCifrado } from '@shared/services/crypto/tipos';

/**
 * Junta lo que la aplicación apunta dentro de lo cifrado y el resumen no cuenta: qué capítulos
 * van marcados en cada teléfono.
 *
 * Al combinar se queda el sobre de una de las dos, y lo que solo estaba apuntado en la otra se
 * iría sin que nadie lo supiera. Lo hace el módulo, que es quien sabe abrirlo, y ya está
 * decidido qué se escribió: `combinada` es cómo quedan. Devuelve el mismo sobre si no falta
 * nada, y lanza si ahora no se puede abrir.
 */
export interface JuntadorDeSobre {
  (versiones: {
    readonly id: string;
    /** La última que tuvieron en común, si la hubo. */
    readonly base: VersionRegistro | undefined;
    readonly local: VersionRegistro;
    readonly remota: VersionRegistro;
    readonly combinada: VersionRegistro;
  }): SobreCifrado;
  /**
   * ¿No lleva nada escrito por la persona, solo lo que se apunta? Lanza si ahora no se puede
   * abrir, como el juntador.
   */
  readonly sinNadaEscrito?: (id: string, sobre: SobreCifrado) => boolean;
}

/**
 * De qué partieron dos versiones que no tienen nada en común, si una no lleva nada escrito: de
 * ahí. Marcar un capítulo crea el día en blanco, y quien mientras tanto escribía en él no ha
 * cambiado nada de nadie. Preguntar con cuál se queda sería elegir entre lo suyo y una hoja vacía.
 */
export function deLaHojaEnBlanco(
  local: VersionRegistro,
  remota: VersionRegistro,
  sinNadaEscrito: (sobre: SobreCifrado) => boolean,
): VersionRegistro | undefined {
  if (estaBorrada(local) || estaBorrada(remota)) return undefined;
  const vacia = [remota, local].find(({ sobre }) => sinNadaEscrito(sobre));
  // Solo el sobre: de cuándo se leyó no se sabe qué había, y cada dato se decide por su lado.
  return vacia === undefined ? undefined : { sobre: vacia.sobre, metadatos: {}, eliminadoEn: null };
}

const INSTANTE = /^\d{4}-\d{2}-\d{2}T/;
const HORA_CON_SEGUNDOS = /^(\d{2}:\d{2}):\d{2}$/;

/**
 * El mismo dato, escrito siempre igual.
 *
 * El servidor lo devuelve a su manera: `08:00` vuelve como `08:00:00`, un
 * instante cambia la `Z` por `+00:00` y un `jsonb` reordena sus claves. Sin
 * esto parecería que otro dispositivo ha cambiado lo que nadie tocó.
 */
function canonico(valor: ValorMetadato | undefined): string {
  if (valor === undefined || valor === null) return 'null';
  if (typeof valor === 'string') {
    if (INSTANTE.test(valor)) {
      const instante = new Date(valor).getTime();
      if (!Number.isNaN(instante)) return `instante:${instante}`;
    }
    return JSON.stringify(valor.replace(HORA_CON_SEGUNDOS, '$1'));
  }
  if (Array.isArray(valor)) return `[${valor.map(canonico).join(',')}]`;
  if (typeof valor === 'object') {
    const pares = Object.entries(valor as Readonly<Record<string, ValorMetadato>>);
    return `{${pares
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([clave, hijo]) => `${JSON.stringify(clave)}:${canonico(hijo)}`)
      .join(',')}}`;
  }
  return JSON.stringify(valor);
}

const mismoValor = (a: ValorMetadato | undefined, b: ValorMetadato | undefined): boolean =>
  canonico(a) === canonico(b);

const sinSobre = (sobre: SobreCifrado): boolean => sobre.encryptedPayload === '';

/** ¿Se escribió lo mismo? Sin resumen, solo si es el mismo criptograma. */
const mismoSobre = (a: SobreCifrado, b: SobreCifrado): boolean =>
  a.encryptedPayload === b.encryptedPayload ||
  (a.contentHash !== '' && a.contentHash === b.contentHash);

function mismoContenido(a: VersionRegistro, b: VersionRegistro): boolean {
  // Solo las claves que están en los dos lados: la que falta en uno es una
  // columna que ese lado no maneja, no un dato borrado.
  return (
    mismoSobre(a.sobre, b.sobre) &&
    Object.keys(a.metadatos).every(
      (clave) => !(clave in b.metadatos) || mismoValor(a.metadatos[clave], b.metadatos[clave]),
    )
  );
}

export const estaBorrada = (version: VersionRegistro): boolean => version.eliminadoEn !== null;

/**
 * El sobre que viene del servidor, o el de aquí si allí no lo hay.
 *
 * Hay tablas sin sobre porque no tienen nada privado, y otras que lo tuvieron más tarde. De
 * ellas vuelve vacío, y eso no significa que alguien haya borrado el texto.
 */
export const sobreConContenido = (remoto: SobreCifrado, propio: SobreCifrado): SobreCifrado =>
  sinSobre(remoto) ? propio : remoto;

/** ¿Hay algo escrito aquí que allí no está? */
export const faltaElSobre = (
  aqui: Pick<VersionRegistro, 'sobre'>,
  alli: Pick<VersionRegistro, 'sobre'>,
): boolean => sinSobre(alli.sobre) && !sinSobre(aqui.sobre);

/** ¿Tiene ya el servidor justo esto? */
export const mismaVersion = (local: VersionRegistro, remota: VersionRegistro): boolean =>
  mismoContenido(local, { ...remota, sobre: sobreConContenido(remota.sobre, local.sobre) }) &&
  estaBorrada(local) === estaBorrada(remota);

const esNumero = (valor: ValorMetadato | undefined): valor is number => typeof valor === 'number';
const esTexto = (valor: ValorMetadato | undefined): valor is string => typeof valor === 'string';

const elPrimero = (a: ValorMetadato, b: ValorMetadato): ValorMetadato | null =>
  esTexto(a) && esTexto(b) ? (new Date(a) <= new Date(b) ? a : b) : null;

const loSubido = (a: ValorMetadato, b: ValorMetadato): ValorMetadato => (a === 'uploaded' ? a : b);

const elMayor = (a: ValorMetadato, b: ValorMetadato): ValorMetadato | null =>
  esNumero(a) && esNumero(b) ? Math.max(a, b) : null;

/**
 * Datos en los que elegir no tendría sentido para nadie.
 *
 * Quien marca el mismo hábito en el teléfono y en la tableta lo ha cumplido
 * una vez: preguntarle a qué hora sería ridículo. Y quien lee dos días de un
 * plan, cada uno en un sitio, va por el segundo, y lo empezó cuando lo empezó
 * antes.
 */
const SIN_PREGUNTAR: Readonly<Record<string, typeof elPrimero>> = {
  completed_at: elPrimero,
  answered_at: elPrimero,
  archived_at: elPrimero,
  started_at: elPrimero,
  current_day: elMayor,
  // Lo anota la aplicación al subir el archivo. Si uno lo sabe subido, lo está.
  upload_status: loSubido,
};

/**
 * Cuándo se hizo algo, si los dos lo empezaron sin saber el uno del otro.
 *
 * Quien marca un capítulo en la tableta y en el teléfono da la lectura por leída la ha leído.
 * Nadie ha dicho lo contrario: el que no lo tiene es que no llegó a acabarla allí. Con algo en
 * común sí se sabe quién lo quitó, y no se pasa por aquí.
 */
const LO_HECHO: ReadonlySet<string> = new Set(['completed_at']);

/** Lo que cambia solo, sin que nadie haya hecho nada. */
const SIN_AUTOR: ReadonlySet<string> = new Set(['upload_status']);

const sinLoQueNadieToca = (version: VersionRegistro): VersionRegistro => ({
  ...version,
  metadatos: Object.fromEntries(
    Object.entries(version.metadatos).filter(([clave]) => !SIN_AUTOR.has(clave)),
  ),
});

/**
 * La combinación de las dos, o `null` si tiene que decidir la persona.
 *
 * `base` es la última versión que ambos conocieron. Puede no haberla: los dos
 * crearon lo mismo sin saber el uno del otro. Entonces todo cuenta como
 * cambiado por los dos.
 */
export function fusionar(
  base: VersionRegistro | undefined,
  local: VersionRegistro,
  deFuera: VersionRegistro,
): VersionRegistro | null {
  const remota: VersionRegistro = {
    ...deFuera,
    sobre: sobreConContenido(deFuera.sobre, local.sobre),
  };
  const comoAntes = (version: VersionRegistro): boolean =>
    base !== undefined && mismoSobre(version.sobre, base.sobre);

  // ── Lo escrito ──
  let sobre: SobreCifrado;
  if (comoAntes(local) || mismoSobre(local.sobre, remota.sobre)) sobre = remota.sobre;
  else if (comoAntes(remota)) sobre = local.sobre;
  else return null;

  // ── Los datos, uno a uno ──
  const metadatos: Record<string, ValorMetadato> = { ...remota.metadatos };
  for (const [clave, valor] of Object.entries(local.metadatos)) {
    const remoto = remota.metadatos[clave];
    // Una columna que el servidor no devuelve: solo se sabe lo de aquí.
    if (remoto === undefined) {
      metadatos[clave] = valor;
      continue;
    }
    if (mismoValor(valor, remoto)) continue;
    if (base !== undefined && mismoValor(valor, base.metadatos[clave])) continue;
    if (base !== undefined && mismoValor(remoto, base.metadatos[clave])) {
      metadatos[clave] = valor;
      continue;
    }
    const acordado =
      base === undefined && LO_HECHO.has(clave) && (valor === null || remoto === null)
        ? (valor ?? remoto)
        : (SIN_PREGUNTAR[clave]?.(valor, remoto) ?? null);
    if (acordado === null) return null;
    metadatos[clave] = acordado;
  }

  // ── Si sigue existiendo ──
  const combinada = { sobre, metadatos: metadatos as Metadatos };
  if (estaBorrada(local) === estaBorrada(remota)) {
    return { ...combinada, eliminadoEn: remota.eliminadoEn };
  }
  if (base === undefined) return null;
  const [quienLoCambio, elOtro] =
    estaBorrada(local) === estaBorrada(base) ? [remota, local] : [local, remota];
  // Uno lo borró y el otro siguió escribiendo: borrarlo se llevaría lo que
  // acaba de escribir, y dejarlo desharía el borrado. Que decida.
  if (!mismoContenido(sinLoQueNadieToca(elOtro), base)) return null;
  return { ...combinada, eliminadoEn: quienLoCambio.eliminadoEn };
}

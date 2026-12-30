// Qué viene, qué ya se dio, y volver a darlo otro día.
import { ErrorApp } from '@shared/errores/erroresApp';
import { diaDe } from '@shared/i18n/fechas';
import { MAXIMO_DE_VECES, type Vez } from '@shared/services/contenido/predicacion';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import { aHora } from '@shared/services/notificaciones/programacion';

import type { ContenidoPredicacion, Predicacion } from '../models/predicacion';

/** Lo guardado. Si se quitó en otro teléfono, se dice: escribirlo lo traería de vuelta. */
export async function loQueHay(
  obtener: (id: string) => Promise<Predicacion | null>,
  id: string,
): Promise<Predicacion> {
  const vigente = await obtener(id);
  if (vigente !== null) return vigente;
  throw new ErrorApp({
    codigo: 'PREDICACION_AUSENTE',
    categoria: 'validacion',
    claveMensaje: 'notificaciones.apertura.noExiste',
    puedeReintentarse: false,
  });
}

type Cuando = Pick<Predicacion, 'fecha' | 'hora'>;
type ConVeces = Cuando & Pick<Predicacion, 'veces'>;

/** ¿Pasó su hora? Sin hora, es de todo el día: lo sigue siendo hasta la medianoche. */
export function yaPaso({ fecha, hora }: Cuando, ahora: Date): boolean {
  if (fecha === null) return false;
  const hoy = diaDe(ahora.toISOString());
  if (fecha !== hoy) return fecha < hoy;
  return hora !== null && hora <= aHora(ahora.getHours() * 60 + ahora.getMinutes());
}

/** El último día que se dio de los apuntados, sin los que trajo de la que se copió. */
export const ultimoDiaDado = (veces: readonly Vez[]): string | null =>
  veces.reduce<string | null>(
    (ultimo, { fecha, deAntes }) =>
      deAntes === true || (ultimo !== null && ultimo >= fecha) ? ultimo : fecha,
    null,
  );

/** Pasó su día, y ni de él ni de después se ha apuntado que se diera. */
export function pasoSinApuntar({ fecha, hora, veces }: ConVeces, ahora: Date): boolean {
  if (fecha === null || !yaPaso({ fecha, hora }, ahora)) return false;
  // Una de después también vale: se aplazó, y nadie volvió a ponerle el día.
  const ultimo = ultimoDiaDado(veces);
  return ultimo === null || ultimo < fecha;
}

/**
 * Cuándo se dio por última vez, o `null` si todavía no, o si va a darse de nuevo.
 *
 * Manda lo apuntado: haberla dado sin ponerle día, o antes de su hora, es haberla dado.
 */
export function cuandoSeDio({ fecha, hora, veces }: ConVeces, ahora: Date): Cuando | null {
  const ultimo = ultimoDiaDado(veces);
  if (ultimo !== null && (fecha === null || fecha < ultimo)) return { fecha: ultimo, hora: null };
  if (fecha === null) return null;
  return ultimo === fecha || yaPaso({ fecha, hora }, ahora) ? { fecha, hora } : null;
}

export const yaSeDio = (predicacion: ConVeces, ahora: Date): boolean =>
  cuandoSeDio(predicacion, ahora) !== null;

/**
 * Las veces que se ha dado, de la primera a la última.
 *
 * Cuenta también la que ya pasó aunque no se haya apuntado cómo fue: se dio igual.
 */
export function vecesDe(
  predicacion: Pick<Predicacion, 'id' | 'fecha' | 'hora' | 'lugar' | 'veces'>,
  ahora: Date,
): readonly Vez[] {
  const { id, fecha, lugar, veces } = predicacion;
  const todas =
    fecha !== null && pasoSinApuntar(predicacion, ahora)
      ? // Siempre la misma mientras no se apunte: dos teléfonos no pueden contarla dos veces.
        [...veces, { id: `${id}:${fecha}`.slice(0, 64), ...SIN_CONTAR, fecha, lugar }]
      : veces;
  return [...todas].sort((una, otra) => porTexto(una.fecha, otra.fecha));
}

/** De una vez que se dio, lo que se puede contar después. */
const SIN_CONTAR = { minutos: null, comoFue: '', cambiaria: '' } as const;

/**
 * Lo mismo para otro día: sin fecha, con los pasos por hacer y con su historia.
 *
 * Se lleva las veces que se dio, que es lo que hace falta para darla mejor. Los ensayos no:
 * eran para aquel día.
 */
export const paraOtraVez = (predicacion: Predicacion, ahora: Date): ContenidoPredicacion => ({
  ...predicacion,
  fecha: null,
  hora: null,
  aviso: null,
  pasos: predicacion.pasos.map(({ texto }) => ({ id: generarUuid(), texto, hecho: false })),
  diasDePasos: [],
  ensayos: [],
  veces: vecesDe(predicacion, ahora)
    .slice(-MAXIMO_DE_VECES)
    .map((una) => ({ ...una, deAntes: true as const })),
});

export interface Reparto {
  /** La más próxima, primero. */
  readonly vienen: readonly Predicacion[];
  /** Ideas. La última que se apuntó, primero. */
  readonly sinFecha: readonly Predicacion[];
  /** La más reciente, primero. */
  readonly yaDadas: readonly Predicacion[];
}

const porTexto = (uno: string, otro: string): number => (uno < otro ? -1 : uno > otro ? 1 : 0);
const cuandoEs = ({ fecha, hora }: Cuando): string => `${fecha ?? ''} ${hora ?? ''}`;

export function repartir(todas: readonly Predicacion[], ahora: Date): Reparto {
  // Con la misma hora, siempre en el mismo orden: el almacén no promete ninguno.
  const enOrden = [...todas].sort(
    (una, otra) =>
      porTexto(cuandoEs(una), cuandoEs(otra)) ||
      porTexto(una.creadoEn, otra.creadoEn) ||
      porTexto(una.id, otra.id),
  );
  const porDar = enOrden.filter((una) => !yaSeDio(una, ahora));
  return {
    vienen: porDar.filter(({ fecha }) => fecha !== null),
    sinFecha: porDar.filter(({ fecha }) => fecha === null).reverse(),
    // Por el día que se dio, que puede no ser el que tuviera puesto.
    yaDadas: enOrden
      .flatMap((una) => {
        const dada = cuandoSeDio(una, ahora);
        return dada === null ? [] : [{ una, dada: cuandoEs(dada) }];
      })
      .sort((una, otra) => porTexto(una.dada, otra.dada))
      .map(({ una }) => una)
      .reverse(),
  };
}

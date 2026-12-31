// Cómo se dice en Inicio lo próximo que hay.
import type { TFunction } from 'i18next';

import { claveDe, type Renglon } from '@modules/agenda/models/renglon';
import { loSiguiente } from '@modules/agenda/use-cases/reunirDias';
import { aHora, aMinutoDelDia } from '@shared/services/notificaciones/programacion';

export interface Siguiente {
  readonly renglon: Renglon;
  /** Cuánto falta. */
  readonly minutos: number;
}

/** Lo próximo de hoy que tiene hora, o `null` si ya no queda nada. */
export function siguienteDe(deHoy: readonly Renglon[], ahora: Date): Siguiente | null {
  const minuto = ahora.getHours() * 60 + ahora.getMinutes();
  const renglon = loSiguiente(deHoy, aHora(minuto));
  if (renglon === null) return null;
  const suyo = aMinutoDelDia(renglon.hora ?? '');
  return suyo === null ? null : { renglon, minutos: suyo - minuto };
}

export interface LoDeHoy {
  /** Lo que se enseña destacado. */
  readonly siguiente: Siguiente | null;
  /** Lo que se eligió para hoy, por su orden. Con algo aquí, `lista` no lleva nada. */
  readonly importan: readonly Renglon[];
  /** Lo demás que queda, o que se puede marcar. Unos pocos: entero está en la agenda. */
  readonly lista: readonly Renglon[];
  /** Lo que queda sin enseñar: se dice cuánto, para que nada se quede fuera sin que se note. */
  readonly mas: number;
  /** Tienen su sitio aparte, con hora o sin ella. */
  readonly habitos: readonly Renglon[];
}

const NINGUNA: ReadonlySet<string> = new Set();
const ACABA_EL_DIA = '24:00';

const pasaDeMedianoche = ({ hora, horaFin }: Renglon): boolean =>
  hora !== null && horaFin !== null && horaFin < hora;

/** Hasta qué hora de hoy dura. La vigilia de diez a dos y el retiro de varios días, hasta el final. */
function hastaCuando(renglon: Renglon): string {
  const { hora, horaFin, tramo } = renglon;
  const sigueManana = tramo !== null && tramo.cual < tramo.de;
  return sigueManana || pasaDeMedianoche(renglon)
    ? ACABA_EL_DIA
    : (horaFin ?? hora ?? ACABA_EL_DIA);
}

/** Lo de hoy, repartido como se ve en Inicio. */
export function loDeHoy(
  deHoy: readonly Renglon[],
  ahora: Date,
  /** La vigilia de diez a dos está solo en el día en que empieza, y a las doce y media sigue. */
  deAyer: readonly Renglon[] = [],
  {
    elegidas = [],
    yaEstan = NINGUNA,
    cuantas = 3,
  }: {
    /** Lo que más importa, si se eligió. */
    readonly elegidas?: readonly Renglon[];
    /** Las claves de lo que ya sale en el camino de hoy: dos veces parecerían dos cosas. */
    readonly yaEstan?: ReadonlySet<string>;
    /** De lo demás, cuántas se enseñan. */
    readonly cuantas?: number;
  } = {},
): LoDeHoy {
  // Los hábitos tienen su sitio en «Tu semana». Y lo que ya se pagó ya no espera a nadie.
  const cabe = (uno: Renglon): boolean =>
    uno.de !== 'habito' && uno.pagado !== true && !yaEstan.has(claveDe(uno));
  const habitos = deHoy.filter(({ de }) => de === 'habito');
  const resto = deHoy.filter(cabe);
  const claves = new Set(elegidas.map(claveDe));
  // La tarjeta no se marca: lo elegido que se marca va con su círculo, aunque sea lo próximo.
  const siguiente = siguienteDe(
    resto.filter((uno) => uno.hecho === null || !claves.has(claveDe(uno))),
    ahora,
  );
  const importan = elegidas.filter(
    (uno) => cabe(uno) && (siguiente === null || claveDe(uno) !== claveDe(siguiente.renglon)),
  );
  const minuto = aHora(ahora.getHours() * 60 + ahora.getMinutes());
  const deAnoche = deAyer.filter(
    (renglon) => cabe(renglon) && pasaDeMedianoche(renglon) && (renglon.horaFin ?? '') >= minuto,
  );
  const enTotal = [
    ...deAnoche,
    // Una cita que ya pasó no hace falta aquí. Una tarea sí, hecha o sin hacer: si al
    // marcarla desapareciera, no se podría corregir.
    ...resto.filter(
      (renglon) =>
        renglon !== siguiente?.renglon &&
        !claves.has(claveDe(renglon)) &&
        (renglon.hecho !== null || hastaCuando(renglon) >= minuto),
    ),
  ];
  // Tres cosas elegidas entre otras tres dejan de distinguirse: lo demás se cuenta.
  const lista = importan.length === 0 ? enTotal.slice(0, cuantas) : [];
  return { siguiente, importan, habitos, lista, mas: enTotal.length - lista.length };
}

const UNA_HORA = 60;

/** «En 50 minutos». Con más de una hora dice cuál es: contarla obligaría a hacer la suma. */
export function cuantoFalta(
  t: TFunction,
  { renglon, minutos }: Siguiente,
  /** Como la escribe el teléfono: de 24 horas o de 12. */
  legible: (hora: string) => string,
): string {
  if (minutos === 0) return t('inicio.ahora');
  return minutos < UNA_HORA
    ? t('inicio.enMinutos', { count: minutos })
    : t('inicio.aLas', { hora: legible(renglon.hora ?? '') });
}

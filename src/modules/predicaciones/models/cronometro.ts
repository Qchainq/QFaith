// El cronómetro del ensayo y del púlpito.
//
// No cuenta latidos: guarda marcas de tiempo, y lo que se lleva se calcula al mirarlo. Así
// da igual que el teléfono se duerma, que entre una llamada o que se cierre la aplicación:
// al volver, el tiempo ha seguido corriendo.
import { z } from 'zod';

import type { Ensayo } from '@shared/services/contenido/predicacion';

const instante = z.number().int().nonnegative();

export const esquemaCronometro = z.object({
  predicacionId: z.string().min(1),
  para: z.enum(['ensayo', 'pulpito']),
  /** Cuándo se empezó. De aquí salen el día y la hora. */
  empezo: instante,
  /** El bloque que se tiene delante. */
  bloqueId: z.string().min(1),
  /** Desde cuándo corre, o `null` si está en pausa. */
  desde: instante.nullable(),
  /** La última vez que se tocó. En pausa, desde cuándo lo está. */
  tocadoEn: instante,
  /** Lo de cada bloque hasta `desde`, en milisegundos. */
  llevaba: z.record(z.string(), instante),
});
export type Cronometro = Readonly<z.infer<typeof esquemaCronometro>>;

/** Un reloj que se retrasa no puede quitar lo que ya se llevaba. */
const enEsteBloque = ({ desde }: Cronometro, ahora: number): number =>
  desde === null ? 0 : Math.max(0, ahora - desde);

/** Apunta al bloque de delante lo que lleva, y sigue contando desde ahora. */
const alDia = (cronometro: Cronometro, ahora: number): Cronometro => ({
  ...cronometro,
  tocadoEn: ahora,
  desde: cronometro.desde === null ? null : ahora,
  llevaba: {
    ...cronometro.llevaba,
    [cronometro.bloqueId]: msDelBloque(cronometro, cronometro.bloqueId, ahora),
  },
});

export const empezar = (
  { predicacionId, para, bloqueId }: Pick<Cronometro, 'predicacionId' | 'para' | 'bloqueId'>,
  ahora: number,
): Cronometro => ({
  predicacionId,
  para,
  bloqueId,
  empezo: ahora,
  desde: ahora,
  tocadoEn: ahora,
  llevaba: {},
});

export const pausar = (cronometro: Cronometro, ahora: number): Cronometro =>
  cronometro.desde === null ? cronometro : { ...alDia(cronometro, ahora), desde: null };

export const seguir = (cronometro: Cronometro, ahora: number): Cronometro =>
  cronometro.desde === null ? { ...cronometro, desde: ahora, tocadoEn: ahora } : cronometro;

/** Pasa a otro bloque, siguiente, anterior o el que sea. Volver a uno le suma. */
export const irABloque = (cronometro: Cronometro, bloqueId: string, ahora: number): Cronometro =>
  bloqueId === cronometro.bloqueId ? cronometro : { ...alDia(cronometro, ahora), bloqueId };

/** Lo que se lleva en un bloque, sumando todas las veces que se ha pasado por él. */
export const msDelBloque = (cronometro: Cronometro, bloqueId: string, ahora: number): number =>
  (cronometro.llevaba[bloqueId] ?? 0) +
  (bloqueId === cronometro.bloqueId ? enEsteBloque(cronometro, ahora) : 0);

/** Lo que se lleva en total, sin las pausas. */
export const msEnTotal = (cronometro: Cronometro, ahora: number): number =>
  Object.values(cronometro.llevaba).reduce((suma, ms) => suma + ms, 0) +
  enEsteBloque(cronometro, ahora);

export const estaEnPausa = ({ desde }: Cronometro): boolean => desde === null;

const enSegundos = (ms: number): number => Math.floor(ms / 1000);

/** «12:05», y pasada la hora, «1:02:05». */
export function relojLegible(ms: number): string {
  const segundos = enSegundos(Math.max(0, ms));
  const con2 = (valor: number): string => String(valor).padStart(2, '0');
  const horas = Math.floor(segundos / 3600);
  const minutos = Math.floor(segundos / 60) % 60;
  const resto = con2(segundos % 60);
  return horas === 0 ? `${minutos}:${resto}` : `${horas}:${con2(minutos)}:${resto}`;
}

/** Lo que se guarda al acabar. Los segundos de las partes suman los del total, ni uno menos. */
export function comoEnsayo(cronometro: Cronometro, ahora: number): Ensayo {
  let ms = 0;
  const porBloque = Object.keys({ ...cronometro.llevaba, [cronometro.bloqueId]: 0 }).map((id) => {
    const antes = enSegundos(ms);
    ms += msDelBloque(cronometro, id, ahora);
    return { id, segundos: enSegundos(ms) - antes };
  });
  return {
    fecha: new Date(cronometro.empezo).toISOString(),
    segundos: enSegundos(msEnTotal(cronometro, ahora)),
    porBloque,
  };
}

/** Nadie predica tanto. Lo que lleve más se dejó abierto. */
const HORAS_COMO_MUCHO = 5;

/** ¿Tiene sentido volver a él? Lo que se quedó corriendo ayer no se retoma. */
export const sigueEnMarcha = ({ tocadoEn, desde, empezo }: Cronometro, ahora: number): boolean =>
  ahora - (desde === null ? tocadoEn : empezo) < HORAS_COMO_MUCHO * 3_600_000;

/** Lo que se puede tardar en pasar de parte, y seguir hablando. */
const SIN_TOCARLO_MS = 3_600_000;

/** Se estaba delante de la gente hace un momento: al abrir la aplicación se vuelve ahí. */
export const seEstabaDando = (cronometro: Cronometro, ahora: number): boolean =>
  cronometro.para === 'pulpito' &&
  ahora - cronometro.tocadoEn < SIN_TOCARLO_MS &&
  sigueEnMarcha(cronometro, ahora);

/** Salir sin preguntar, si casi no se había empezado. */
export const alSalirPregunta = (cronometro: Cronometro, ahora: number): boolean =>
  msEnTotal(cronometro, ahora) > 60_000;

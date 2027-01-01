// Lo que se tiene con alguien visto desde ahora: lo que viene y lo último que hubo.
//
// **De quien no hay nada, no se dice nada.** Ni «sin contacto» ni cuántos días hace: esto
// ayuda a acordarse de las personas, no lleva la cuenta de nadie (invariante 12).
import {
  acabaEl,
  diasDeMas,
  serieDe,
  type Apunte,
  type Ocasion,
} from '@modules/agenda/models/apunte';
import type { Encuentro } from '@modules/agenda/models/encuentro';
import {
  diasEnQueCae,
  diasEntre,
  proximasVeces,
  proximaVez,
  serieDelCumple,
} from '@modules/agenda/models/repeticion';
import { moverDia } from '@shared/i18n/calendario';

import type { Persona } from '../models/persona';
import type { LoSuyo, Reparto } from './repartir';
import type { QuienEs } from './quienEs';

/** El día y la hora donde está el teléfono. */
export interface Momento {
  readonly hoy: string;
  /** `HH:MM`. */
  readonly hora: string;
}

/** Hasta cuándo algo está al caer: lo de esta semana. */
export const DIAS_DE_PRONTO = 7;

/** ¿Pasó ya esa vez? Lo que no dice a qué hora acaba, al acabar el día o cuando empezó. */
function haPasado({ apunte, dia }: Ocasion, { hoy, hora }: Momento): boolean {
  const ultimo = acabaEl({ apunte, dia });
  if (ultimo !== hoy) return ultimo < hoy;
  const acaba = apunte.horaFin ?? (ultimo === dia ? apunte.hora : null);
  return acaba !== null && acaba < hora;
}

/** La próxima vez que no ha pasado. Lo que empezó ayer y sigue hoy cuenta. */
function suProxima(apunte: Apunte, momento: Momento): string | null {
  const desde = moverDia(momento.hoy, -diasDeMas(apunte));
  const veces = proximasVeces(serieDe(apunte), desde, 2);
  return veces.find((dia) => !haPasado({ apunte, dia }, momento)) ?? null;
}

const HACIA_ATRAS = 40;

/** La última vez que ya pasó, también de la que sigue repitiéndose. */
export function suUltima(apunte: Apunte, momento: Momento): string | null {
  const { fecha, repeticion } = apunte;
  if (fecha === null) return null;
  if (repeticion === null) return haPasado({ apunte, dia: fecha }, momento) ? fecha : null;
  const { hasta } = repeticion;
  const tope = hasta !== null && hasta < momento.hoy ? hasta : momento.hoy;
  // Casi siempre está cerca. Se mira cada vez más atrás, y no todo desde la primera.
  for (let atras = HACIA_ATRAS; ; atras *= HACIA_ATRAS) {
    const desde = moverDia(tope, -atras);
    const ultima = diasEnQueCae(serieDe(apunte), desde, tope)
      .filter((dia) => haPasado({ apunte, dia }, momento))
      .at(-1);
    if (ultima !== undefined) return ultima;
    if (desde <= fecha) return null;
  }
}

const porCuando = (uno: Ocasion, otro: Ocasion): number =>
  uno.dia.localeCompare(otro.dia) ||
  (uno.apunte.hora ?? '').localeCompare(otro.apunte.hora ?? '') ||
  uno.apunte.id.localeCompare(otro.apunte.id);

export interface Citas {
  /** De cada una, su próxima vez. La más cercana, primero. */
  readonly proximas: readonly Ocasion[];
  /** Las que ya no tienen próxima vez. La más reciente, primero. */
  readonly pasadas: readonly Ocasion[];
}

/** Cada cita sale una vez: la de todos los martes no llena la ficha de martes. */
export function citasDe({ citas }: Pick<LoSuyo, 'citas'>, momento: Momento): Citas {
  const proximas: Ocasion[] = [];
  const pasadas: Ocasion[] = [];
  for (const apunte of citas) {
    const proxima = suProxima(apunte, momento);
    if (proxima !== null) proximas.push({ apunte, dia: proxima });
    else {
      const ultima = suUltima(apunte, momento);
      if (ultima !== null) pasadas.push({ apunte, dia: ultima });
    }
  }
  return {
    proximas: proximas.sort(porCuando),
    pasadas: pasadas.sort((uno, otro) => porCuando(otro, uno)),
  };
}

/** ¿Se habló ya? Lo que se prepara para una reunión que no ha llegado todavía no. */
const seHablo = ({ dia, apunteId, notas, puntos }: Encuentro, hoy: string): boolean =>
  dia <= hoy && (apunteId === '' || notas.trim() !== '' || puntos.some(({ hecho }) => hecho));

/** Lo que se habló con ella, de lo más reciente a lo más antiguo. */
export const charlasDe = (
  { encuentros }: Pick<LoSuyo, 'encuentros'>,
  hoy: string,
): readonly Encuentro[] =>
  encuentros
    .filter((encuentro) => seHablo(encuentro, hoy))
    .sort(
      (uno, otro) => otro.dia.localeCompare(uno.dia) || otro.creadoEn.localeCompare(uno.creadoEn),
    );

/** Lo que se dice de alguien en la lista. */
export type LoQueSeDice =
  | {
      readonly que: 'cita';
      readonly titulo: string;
      readonly dia: string;
      /** `null` si no la tiene, o si ya pasó. */
      readonly hora: string | null;
    }
  | { readonly que: 'cumple'; readonly dia: string }
  | { readonly que: 'charla'; readonly dia: string };

const CON_ALGUIEN = /^(.+)\s+(?:con|with)\s+(.+)$/i;

/**
 * El título, para seguir una frase en la ficha de alguien: de «Café con Marta», en la de
 * Marta queda «café».
 *
 * No se toca la mayúscula de una sigla ni la de un nombre conocido: «Ana y Luis».
 */
export function tituloEnFrase(
  titulo: string,
  { id }: Pick<Persona, 'id'>,
  quienEs: QuienEs<Persona>,
): string {
  const [, que, conQuien = ''] = CON_ALGUIEN.exec(titulo.trim()) ?? [];
  const suyo = quienEs(conQuien).some((persona) => persona.id === id);
  const queda = (suyo ? que : undefined) ?? titulo.trim();
  const [primera = '', segunda = ''] = queda;
  const deUnaPalabra = segunda !== segunda.toLocaleUpperCase();
  const esUnNombre = quienEs(queda.split(/[\s,]/)[0] ?? '').length > 0;
  return deUnaPalabra && !esUnNombre
    ? primera.toLocaleLowerCase() + queda.slice(primera.length)
    : queda;
}

/** Con su hora solo si está por venir: de lo que pasó, basta el día. */
function decirCita(
  { apunte, dia }: Ocasion,
  titulo: string,
  { hoy }: Momento,
  porVenir: boolean,
): LoQueSeDice {
  // De lo que dura varios días y empezó antes, que es hoy.
  const enCurso = porVenir && dia < hoy;
  return {
    que: 'cita',
    titulo,
    dia: enCurso ? hoy : dia,
    hora: porVenir && !enCurso ? apunte.hora : null,
  };
}

interface Dicho {
  readonly dice: LoQueSeDice | null;
  /** Para poner delante a quien tiene algo esta semana. Vacío si no lo tiene. */
  readonly turno: string;
}

function loDe(persona: Persona, reparto: Reparto, momento: Momento): Dicho {
  const suyo = reparto.de(persona.id);
  const { proximas, pasadas } = citasDe(suyo, momento);
  const enFrase = ({ apunte }: Ocasion): string =>
    tituloEnFrase(apunte.titulo, persona, reparto.quienEs);

  const [proxima] = proximas;
  const cita = proxima === undefined ? null : decirCita(proxima, enFrase(proxima), momento, true);
  const cumple =
    persona.cumple === null ? null : proximaVez(serieDelCumple(persona.cumple), momento.hoy);
  // El de dentro de diez meses ya se dirá cuando llegue.
  const cumplePronto =
    cumple !== null && diasEntre(momento.hoy, cumple) < DIAS_DE_PRONTO ? cumple : null;
  const viene: LoQueSeDice | null =
    cumplePronto !== null && (cita === null || cumplePronto <= cita.dia)
      ? { que: 'cumple', dia: cumplePronto }
      : cita;
  if (viene !== null) {
    const hora = viene.que === 'cita' ? (viene.hora ?? '') : '';
    const pronto = diasEntre(momento.hoy, viene.dia) < DIAS_DE_PRONTO;
    return { dice: viene, turno: pronto ? `${viene.dia} ${hora}` : '' };
  }

  const [charla] = charlasDe(suyo, momento.hoy);
  const [pasada] = pasadas;
  // Del mismo día, que hablaron dice más que la cita en que lo hicieron.
  if (charla !== undefined && (pasada === undefined || charla.dia >= pasada.dia)) {
    return { dice: { que: 'charla', dia: charla.dia }, turno: '' };
  }
  return {
    dice: pasada === undefined ? null : decirCita(pasada, enFrase(pasada), momento, false),
    turno: '',
  };
}

export interface EnLaLista {
  readonly persona: Persona;
  readonly dice: LoQueSeDice | null;
  /** Hay algo con ella esta semana. */
  readonly pronto: boolean;
}

/** Primero con quien hay algo esta semana, por cuándo es. Después, por el nombre. */
export function enOrden(
  personas: readonly Persona[],
  reparto: Reparto,
  momento: Momento,
): readonly EnLaLista[] {
  return personas
    .map((persona) => ({ persona, ...loDe(persona, reparto, momento) }))
    .sort((uno, otro) => {
      if ((uno.turno === '') !== (otro.turno === '')) return uno.turno === '' ? 1 : -1;
      return (
        uno.turno.localeCompare(otro.turno) ||
        uno.persona.nombre.localeCompare(otro.persona.nombre) ||
        uno.persona.id.localeCompare(otro.persona.id)
      );
    })
    .map(({ persona, dice, turno }) => ({ persona, dice, pronto: turno !== '' }));
}

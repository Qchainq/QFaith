// Lo que quedó pendiente entre los dos: lo que se le encargó y lo que quedó de parte de quien
// acompaña.
//
// **No se guarda en ningún sitio más que en la agenda.** Aquí se leen las mismas tareas, así que
// marcarla allí o aquí es lo mismo, y no hay dos listas que se contradigan. De ninguna se dice
// cuánto hace que está (invariante 12).
import type { Apunte } from '@modules/agenda/models/apunte';
import { claveDeFormulario } from '@modules/agenda/models/clave';
import type { Encuentro } from '@modules/agenda/models/encuentro';
import { reunirTareas } from '@modules/agenda/use-cases/reunirDias';
import { diaDe } from '@shared/i18n/fechas';

import type { LoSuyo } from './repartir';

export interface CompromisoCon {
  readonly id: string;
  readonly titulo: string;
  /** El día que tiene puesto, o el de la vez que toca. Vacío si ninguno. */
  readonly dia: string;
  readonly hora: string | null;
  readonly hecho: boolean;
  /** Ella ha dicho que ya lo hizo, y en la agenda sigue sin marcar. */
  readonly diceQueYa: boolean;
}

export interface CompromisosCon {
  readonly suyos: readonly CompromisoCon[];
  readonly deTuParte: readonly CompromisoCon[];
}

/** Ella y, como mucho, otra persona: una pareja. Con más, es una reunión. */
const A_SOLAS = 2;

/**
 * Si lo que se habló fue con ella, y no en una reunión en la que estaba. Lo que uno se lleva de
 * la reunión del equipo es del equipo.
 */
export const fueConElla = ({ personas }: Pick<Encuentro, 'personas'>): boolean =>
  personas.length <= A_SOLAS;

/** Lo que es con ella, sin lo de los grupos en los que está. Lo que se le encargó es suyo. */
export const soloConElla = (suyo: LoSuyo): LoSuyo => ({
  ...suyo,
  citas: suyo.citas.filter(fueConElla),
  tareas: suyo.tareas.filter(fueConElla),
  encuentros: suyo.encuentros.filter(fueConElla),
});

/** Lo que uno se llevó de lo que hablaron. No nombra a nadie: solo se sabe por el encuentro. */
function acuerdosPropios(
  { encuentros }: Pick<LoSuyo, 'encuentros'>,
  apuntes: readonly Apunte[],
): readonly Apunte[] {
  const suyos = new Set(encuentros.filter(fueConElla).map(({ id }) => id));
  return suyos.size === 0
    ? []
    : apuntes.filter(
        ({ clase, encargadaA, acuerdoDe }) =>
          clase === 'tarea' && encargadaA === '' && suyos.has(acuerdoDe),
      );
}

const unaVez = (apuntes: readonly Apunte[]): readonly Apunte[] => [
  ...new Map(apuntes.map((apunte) => [apunte.id, apunte])).values(),
];

export function compromisosCon(
  suyo: Pick<LoSuyo, 'encargos' | 'tareas' | 'encuentros'>,
  apuntes: readonly Apunte[],
  /** Los que ella dice que ya hizo. Vacío si no participa. */
  dichos: readonly string[],
  hoy: string,
): CompromisosCon {
  const dice = new Set(dichos);
  const reunir = (cuales: readonly Apunte[]): readonly CompromisoCon[] => {
    const { deAntes, paraHoy, masAdelante, sinDia, encargadas, hechas } = reunirTareas(
      { apuntes: cuales },
      hoy,
    );
    const marcadasHoy = new Set(
      cuales
        .filter(({ completadaEn }) => completadaEn !== null && diaDe(completadaEn) === hoy)
        .map(({ id }) => id),
    );
    return (
      [
        ...[deAntes, paraHoy, masAdelante, sinDia, encargadas].flat(),
        // Las de hoy se quedan donde estaban: quien se equivocó al marcarla la tiene ahí.
        ...hechas.filter(({ id }) => marcadasHoy.has(id)),
      ]
        .map(({ id, titulo, dia, hora, hecho }) => ({
          id,
          titulo,
          dia,
          hora,
          hecho: hecho === true,
          diceQueYa: hecho !== true && dice.has(id),
        }))
        // Lo que tiene día, por su día. Lo demás, detrás.
        .sort(
          (uno, otro) =>
            Number(uno.dia === '') - Number(otro.dia === '') ||
            uno.dia.localeCompare(otro.dia) ||
            uno.id.localeCompare(otro.id),
        )
    );
  };
  return {
    suyos: reunir(suyo.encargos),
    deTuParte: reunir(unaVez([...suyo.tareas, ...acuerdosPropios(suyo, apuntes)])),
  };
}

export const claveDelCompromiso = ({ id, dia }: Pick<CompromisoCon, 'id' | 'dia'>): string =>
  claveDeFormulario({ id, dia });

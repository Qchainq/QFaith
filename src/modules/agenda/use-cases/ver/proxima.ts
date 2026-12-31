// Cuándo se vuelve a ver a quien tiene algo a medias, para llevar lo hablado a esa reunión.
import { crearReconocer, seguido } from '@modules/personas/use-cases/quienEs';
import { moverDia } from '@shared/i18n/calendario';
import type { Paso } from '@shared/services/contenido/lider';

import { seRepite, serieDe, type Apunte } from '../../models/apunte';
import type { Encuentro } from '../../models/encuentro';
import { proximaVez } from '../../models/repeticion';
import { crearRaizDe, loDeLaCita, type DeQue } from '../encuentros';
import type { Compromiso } from '../organizar/compromisos';
import type { Ahora } from '../organizar/huecos';
import { enMinutos } from '../organizar/ratos';

/** Una vez que todavía no ha pasado. */
export interface Proxima {
  readonly de: DeQue;
  readonly hora: string | null;
}

/** Lo que dura una cita que no dice cuándo acaba. */
const LO_QUE_DURA = 60;

/** ¿Ya acabó la de hoy? La que está en marcha todavía sirve para hablarlo. */
function yaAcabo({ hora, horaFin }: Apunte, ahora: number): boolean {
  if (hora === null) return false;
  const empieza = enMinutos(hora);
  const acaba = horaFin === null ? empieza + LO_QUE_DURA : enMinutos(horaFin);
  // Si acaba «antes» de empezar, es de madrugada.
  return acaba > empieza && acaba <= ahora;
}

function cuandoVuelve(cita: Apunte, { hoy, ahora }: Ahora): string | null {
  const desde = yaAcabo(cita, ahora) ? moverDia(hoy, 1) : hoy;
  if (seRepite(cita)) return proximaVez(serieDe(cita), desde);
  return cita.fecha !== null && cita.fecha >= desde ? cita.fecha : null;
}

/** Con quién hay que verse para hablarlo. */
const conQuienes = ({ apunte: { encargadaA }, de }: Compromiso): readonly string[] =>
  encargadaA === '' ? (de?.personas ?? []) : [encargadaA];

/**
 * Las próximas veces que se puede hablar de algo: con esas personas, o en la misma reunión de la
 * que salió. La más cercana, primero.
 */
export type ProximasDe = (compromiso: Compromiso) => readonly Proxima[];

export function crearProximas(
  apuntes: readonly Apunte[],
  /** Cómo se llaman las personas que se acompañan: «Marta» es Marta Ruiz. */
  conocidos: readonly string[],
  cuando: Ahora,
): ProximasDe {
  const raizDe = crearRaizDe(apuntes);
  const reconocer = crearReconocer(
    conocidos.map((nombre) => ({ id: seguido(nombre), nombre, nombresDeAntes: [] })),
  );
  const esQuien = (escrito: string): string => {
    const { suyas } = reconocer(escrito);
    return suyas.length === 1 ? (suyas[0]?.id ?? '') : seguido(escrito);
  };
  const vienen = apuntes
    .flatMap((cita) => {
      if (cita.clase !== 'cita' || cita.bloque !== null) return [];
      const dia = cuandoVuelve(cita, cuando);
      return dia === null
        ? []
        : [
            {
              raiz: raizDe(cita.id),
              quienes: new Set(cita.personas.map(esQuien)),
              proxima: { de: loDeLaCita(cita, dia, []).de, hora: cita.hora },
            },
          ];
    })
    .sort(
      ({ proxima: uno }, { proxima: otro }) =>
        uno.de.dia.localeCompare(otro.de.dia) || (uno.hora ?? '').localeCompare(otro.hora ?? ''),
    );
  return (compromiso) => {
    const { de } = compromiso;
    const quienes = conQuienes(compromiso).map(esQuien);
    const raiz = de === null || de.apunteId === '' ? null : raizDe(de.apunteId);
    return vienen
      .filter((una) => una.raiz === raiz || quienes.some((quien) => una.quienes.has(quien)))
      .map(({ proxima }) => proxima)
      .filter(
        ({ de: { apunteId, dia } }) =>
          // A la misma de la que salió no se lleva.
          de === null || apunteId !== de.apunteId || dia !== de.dia,
      );
  };
}

/** El punto que se lleva. Con el identificador de la tarea: llevado dos veces, es uno. */
export const comoPunto = ({ apunte: { id, titulo } }: Compromiso): Paso => ({
  id,
  texto: titulo,
  hecho: false,
});

/** Dónde se va a hablar ya de cada tarea, por su identificador. */
export function dondeSeHabla(
  encuentros: readonly Encuentro[],
  hoy: string,
): ReadonlyMap<string, Encuentro> {
  const donde = new Map<string, Encuentro>();
  for (const encuentro of encuentros) {
    if (encuentro.dia < hoy) continue;
    for (const { id, hecho } of encuentro.puntos) {
      const antes = donde.get(id);
      if (!hecho && (antes === undefined || encuentro.dia < antes.dia)) donde.set(id, encuentro);
    }
  }
  return donde;
}

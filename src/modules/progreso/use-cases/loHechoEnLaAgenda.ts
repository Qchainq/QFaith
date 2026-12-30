// Lo de la agenda que ya pasó y se puede contar: los ratos con alguien y las tareas hechas.
//
// Una cita no se marca como hecha. Se da por hecha cuando ha pasado su hora, y si no la hubo
// se quita, que es lo que se hace con ella en la agenda.
import { acabaEl, diasDeMas, seRepite, serieDe, type Apunte } from '@modules/agenda/models/apunte';
import { diasEnQueCae } from '@modules/agenda/models/repeticion';
import { moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import { horaDe } from '@shared/i18n/horas';

export interface LoHechoEnLaAgenda {
  /** El día en que acabó cada cita con alguien. Uno por cada vez. */
  readonly encuentros: readonly string[];
  /** El día en que se hizo cada tarea propia. */
  readonly tareas: readonly string[];
}

/**
 * Los días en que acabó, si ya acabó. Sin hora no se sabe hasta que pasa el día entero.
 */
function vecesQuePaso(cita: Apunte, desde: string, ahora: Date): readonly string[] {
  const instante = ahora.toISOString();
  const hoy = diaDe(instante);
  const hora = cita.horaFin ?? cita.hora;
  return diasEnQueCae(serieDe(cita), moverDia(desde, -diasDeMas(cita)), hoy)
    .map((dia) => acabaEl({ apunte: cita, dia }))
    .filter(
      (dia) =>
        dia >= desde && (dia < hoy || (dia === hoy && hora !== null && hora <= horaDe(instante))),
    );
}

function vecesQueSeHizo(tarea: Apunte): readonly string[] {
  // De las que se repiten se sabe a qué día se le puso la marca, y no cuándo se puso.
  if (seRepite(tarea)) return tarea.hechas;
  return tarea.completadaEn === null ? [] : [diaDe(tarea.completadaEn)];
}

/** Lo hecho desde ese día hasta ahora mismo. */
export function loHechoEnLaAgenda(
  apuntes: readonly Apunte[],
  desde: string,
  ahora: Date,
): LoHechoEnLaAgenda {
  const hoy = diaDe(ahora.toISOString());
  return {
    encuentros: apuntes
      .filter(({ clase, personas }) => clase === 'cita' && personas.length > 0)
      .flatMap((cita) => vecesQuePaso(cita, desde, ahora)),
    tareas: apuntes
      // Lo que tiene otra persona lo hizo ella.
      .filter(({ clase, encargadaA }) => clase === 'tarea' && encargadaA === '')
      .flatMap(vecesQueSeHizo)
      .filter((dia) => dia >= desde && dia <= hoy),
  };
}

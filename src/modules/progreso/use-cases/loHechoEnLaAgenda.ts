// Lo de la agenda que ya pasó y se puede contar: los ratos con alguien y las tareas hechas.
//
// Una cita no se marca como hecha. Se da por hecha cuando ha pasado su hora, y si no la hubo
// se quita, que es lo que se hace con ella en la agenda.
import { acabaEl, diasDeMas, seRepite, serieDe, type Apunte } from '@modules/agenda/models/apunte';
import { diasEnQueCae } from '@modules/agenda/models/repeticion';
import { moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import { horaDe } from '@shared/i18n/horas';

import { entreDias, type Hecho } from '../models/progreso';

const conSuNombre = ({ id, titulo }: Apunte): Pick<Hecho, 'de' | 'nombre'> => ({
  de: { tipo: 'agenda_items', id },
  nombre: titulo,
});

/** El día en que acabó cada vez, si ya acabó. Sin hora no se sabe hasta que pasa el día entero. */
function vecesQuePaso(cita: Apunte, desde: string | null, ahora: Date): readonly Hecho[] {
  const instante = ahora.toISOString();
  const hoy = diaDe(instante);
  const hora = cita.horaFin ?? cita.hora;
  // Una que dura varios días pudo empezar antes de lo que se cuenta. Sin límite, desde la primera.
  const empiezan = moverDia(desde ?? cita.fecha ?? hoy, -diasDeMas(cita));
  return diasEnQueCae(serieDe(cita), empiezan, hoy)
    .map((dia) => acabaEl({ apunte: cita, dia }))
    .filter((dia) => dia < hoy || (dia === hoy && hora !== null && hora <= horaDe(instante)))
    .map((dia) => ({
      que: 'encuentros',
      dia,
      cuando: hora === null ? dia : `${dia}T${hora}`,
      ...conSuNombre(cita),
    }));
}

function vecesQueSeHizo(tarea: Apunte): readonly Hecho[] {
  // De las que se repiten se sabe a qué día se le puso la marca, y no cuándo se puso.
  const cuando = seRepite(tarea)
    ? tarea.hechas
    : tarea.completadaEn === null
      ? []
      : [tarea.completadaEn];
  return cuando.map((uno) => ({
    que: 'tareas',
    dia: diaDe(uno),
    cuando: uno,
    ...conSuNombre(tarea),
  }));
}

/** Lo hecho desde ese día hasta ahora mismo. Con `null`, todo. */
export function loHechoEnLaAgenda(
  apuntes: readonly Apunte[],
  desde: string | null,
  ahora: Date,
): readonly Hecho[] {
  const hechos = apuntes.flatMap((apunte) => {
    if (apunte.clase === 'cita') {
      return apunte.personas.length === 0 ? [] : vecesQuePaso(apunte, desde, ahora);
    }
    // Lo que tiene otra persona lo hizo ella.
    return apunte.clase === 'tarea' && apunte.encargadaA === '' ? vecesQueSeHizo(apunte) : [];
  });
  return entreDias(hechos, desde, diaDe(ahora.toISOString()));
}

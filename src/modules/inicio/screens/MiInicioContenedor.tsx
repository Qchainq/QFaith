// Contenedor de «Mi Inicio». Lo que se elige va con la persona a sus otros teléfonos, cifrado;
// si sus personas salen en Inicio es solo de este.
import { useSalenEnInicio } from '@modules/personas/hooks/useSalenEnInicio';

import { useMiExperiencia } from '../hooks/useMiExperiencia';
import { PantallaMiInicio, type PropsPantallaMiInicio } from './PantallaMiInicio';

export function MiInicioContenedor({
  alAbrirAccesos,
}: Pick<PropsPantallaMiInicio, 'alAbrirAccesos'>) {
  const mia = useMiExperiencia();
  const enInicio = useSalenEnInicio();
  return (
    <PantallaMiInicio
      elegida={mia.elegida}
      propuesta={mia.experiencia}
      pasos={mia.pasos}
      ritmo={mia.inicio.ritmo}
      // A quien no acompaña a nadie, esto no le diría nada.
      personas={mia.personas === 0 ? null : enInicio.salen}
      cargando={mia.cargando}
      sinCargar={mia.sinCargar}
      fallo={mia.fallo ?? enInicio.fallo}
      alCambiar={mia.cambiar}
      alCambiarPersonas={enInicio.cambiar}
      alAbrirAccesos={alAbrirAccesos}
    />
  );
}

// Borrar un plan. Si es de una lectura en grupo, se pregunta además si se sale de ella.
//
// Son dos cosas: el plan está en este teléfono, y lo que se compartió, en el grupo. Borrar lo
// primero no quita lo segundo, y quien borra tiene que saberlo antes, no descubrirlo después.
import { useTranslation } from 'react-i18next';

import { BotonConPregunta } from '@shared/components/BotonConPregunta';

export interface PropsBorrarElPlan {
  /** Con este plan se participa en una lectura en grupo. */
  readonly delGrupo: boolean;
  readonly deshabilitado: boolean;
  /** Con `true`, saliendo antes de la lectura. */
  readonly alBorrar: (saliendo: boolean) => void;
}

export function BorrarElPlan({ delGrupo, deshabilitado, alBorrar }: PropsBorrarElPlan) {
  const { t } = useTranslation();
  const comun = { etiqueta: t('planes.propio.ajustar.borrar'), deshabilitado };
  if (!delGrupo) {
    return (
      <BotonConPregunta
        {...comun}
        pregunta={t('planes.propio.ajustar.borrarPregunta')}
        confirmar={t('planes.propio.ajustar.borrarConfirmar')}
        alConfirmar={() => alBorrar(false)}
      />
    );
  }
  return (
    <BotonConPregunta
      {...comun}
      pregunta={t('planes.propio.ajustar.borrarDelGrupo.pregunta')}
      confirmar={t('planes.propio.ajustar.borrarDelGrupo.salir')}
      alConfirmar={() => alBorrar(true)}
      oTambien={{
        etiqueta: t('planes.propio.ajustar.borrarDelGrupo.solo'),
        alPulsar: () => alBorrar(false),
      }}
    />
  );
}

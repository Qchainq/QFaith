// La pestaña de la Biblia, con la lectura de los planes dentro.
//
// Es el único sitio donde se juntan: la Biblia no sabe qué es un plan, y así sigue pudiendo
// abrirse sola.
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { elDiaDe, useAhora } from '@modules/agenda/hooks/useAhora';
import type { AlAcabar } from '@modules/biblia/models/alAcabar';
import type { PropsBibliaContenedor } from '@modules/biblia/screens/BibliaContenedor';
import { PantallaBiblia } from '@modules/biblia/screens/PantallaBiblia';
import { AlAcabarElCapitulo } from '@modules/planes/components/AlAcabarElCapitulo';
import { usePlanesConRecorrido } from '@modules/planes/hooks/usePlanes';
import { claveDeDia } from '@modules/planes/models/plan';
import { lecturaDelCapitulo } from '@modules/planes/use-cases/lecturaDelCapitulo';

export interface PropsPestanaBiblia extends Omit<PropsBibliaContenedor, 'alAcabar'> {
  /**
   * Abre un plan por dentro, por su inscripción, o uno de sus días (`claveDeDia`). Si se vino de
   * él, `deEl`: al cerrarlo se ha de volver a donde llevaba, y no aquí.
   */
  readonly alAbrirPlan: (clave: string, deEl: boolean) => void;
}

export function PestanaBiblia({ alAbrirPlan, ...suyas }: PropsPestanaBiblia) {
  const { t } = useTranslation();
  const hoy = elDiaDe(useAhora());
  // Sin saber todavía qué planes hay, se lee igual: el final llega cuando se sepa.
  const planes = usePlanesConRecorrido(hoy).datos;

  const alAcabar = useCallback<AlAcabar>(
    (capitulo, pedida) => {
      const lectura = lecturaDelCapitulo(planes ?? [], capitulo, { hoy, pedida });
      if (lectura === null) return null;
      const { inscripcionId, numero, cual, paradas, deHoy, guiada } = lectura;
      const de = paradas.length;
      const donde = { numero, cual, de };
      const cuantas = de > 1 ? 'varios' : 'uno';
      return {
        rotulo: deHoy
          ? t(`planes.enLaBiblia.deHoy.${cuantas}`, donde)
          : t(`planes.enLaBiblia.otra.${cuantas}`, donde),
        pie: ({ alDarPorLeido, alIr, alCerrar }) => (
          <AlAcabarElCapitulo
            lectura={lectura}
            hoy={hoy}
            alDarPorLeido={alDarPorLeido}
            alSeguir={({ libro, capitulo: otro, versiculo }) =>
              alIr({ libro, capitulo: otro }, versiculo ?? undefined)
            }
            // También quien llegó por la Biblia va a su plan: es donde se ve lo que viene.
            alAcabar={() => {
              alCerrar?.();
              // De un día guiado queda pensar, orar y hacer algo: se vuelve a él.
              alAbrirPlan(
                guiada ? claveDeDia(inscripcionId, numero) : inscripcionId,
                alCerrar !== null,
              );
            }}
          />
        ),
      };
    },
    [planes, hoy, t, alAbrirPlan],
  );

  return <PantallaBiblia {...suyas} alAcabar={alAcabar} />;
}

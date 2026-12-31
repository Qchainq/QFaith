// Preparar la próxima conversación, y llevar lo elegido a los puntos por tratar de su cita.
import type { Acompanamiento } from '@modules/acompanamiento/models/hojas';
import { suyoDe } from '@modules/acompanamiento/use-cases/enElCamino';
import type { LoDeUnaPersona } from '@modules/acompanamiento/use-cases/reunir';
import { useTraerPuntos } from '@modules/agenda/hooks/useEncuentros';
import { loDeLaCita } from '@modules/agenda/use-cases/encuentros';

import { PantallaPreparar, type PropsPantallaPreparar } from './PantallaPreparar';

export interface PropsPrepararContenedor extends Omit<
  PropsPantallaPreparar,
  'proceso' | 'hoja' | 'alLlevar'
> {
  readonly lo: LoDeUnaPersona;
  readonly enMarcha: readonly Acompanamiento[];
}

export function PrepararContenedor({ lo, enMarcha, ...pantalla }: PropsPrepararContenedor) {
  const { encuentros } = pantalla;
  const traer = useTraerPuntos();
  return (
    <PantallaPreparar
      {...pantalla}
      // De su acompañamiento pasa solo esto: las notas protegidas ni siquiera llegan.
      proceso={lo.proceso}
      hoja={suyoDe(enMarcha, lo.vinculo)?.hoja ?? null}
      alLlevar={async ({ apunte, dia }, puntos) => {
        await traer.mutateAsync({ de: loDeLaCita(apunte, dia, encuentros).de, puntos });
      }}
    />
  );
}

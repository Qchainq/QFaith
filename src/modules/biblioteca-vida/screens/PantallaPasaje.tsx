// Un pasaje al que se vuelve, y dónde se citó. Pantalla pura.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import type { Sitio } from '@shared/components/sitio';
import { Superficie } from '@shared/components/Superficie';
import { referenciaLegible, type Referencia } from '@shared/services/contenido/referencia';

import { ListaDePiezas, type ConPiezas } from '../components/ListaDePiezas';
import type { PasajeQueVuelve } from '../use-cases/vistas';

export interface PropsPantallaPasaje extends ConPiezas {
  readonly cual: PasajeQueVuelve;
  /** Lo que dice, para leerlo aquí mismo. */
  readonly texto?: ReactNode;
  readonly fallo?: string | null;
  readonly sitio?: Sitio;
  readonly pie?: ReactNode;
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
  readonly alVolver: () => void;
}

export function PantallaPasaje({
  cual: { pasaje, piezas },
  texto,
  fallo = null,
  sitio,
  pie,
  alLeer,
  alVolver,
  ...conPiezas
}: PropsPantallaPasaje) {
  const { t } = useTranslation();
  return (
    <PantallaBase
      titulo={referenciaLegible(t, pasaje)}
      descripcion={t('biblioteca.textos', { count: piezas.length })}
      fallo={fallo}
      alVolver={alVolver}
      pie={pie}
    >
      <Desplazable separacion="lg" sitio={sitio}>
        <Superficie separacion="sm">
          {texto}
          {alLeer === undefined ? null : (
            <Boton
              variante="texto"
              compacto
              icono="biblia"
              etiqueta={t('biblioteca.pasajes.leer')}
              onPress={() => alLeer(pasaje)}
            />
          )}
        </Superficie>
        <Seccion titulo={t('biblioteca.pasajes.donde')}>
          <ListaDePiezas piezas={piezas} {...conPiezas} />
        </Seccion>
      </Desplazable>
    </PantallaBase>
  );
}

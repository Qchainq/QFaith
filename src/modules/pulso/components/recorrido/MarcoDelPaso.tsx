// Lo que rodea a cada parte del rato: por cuál se va, volver a la de antes y dejarlo.
//
// La primera lleva en grande lo que se ha respondido. Las demás, solo su nombre: lo que se
// viene a mirar es lo de dentro.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Tramos } from '@shared/components/Tramos';
import { useTema } from '@shared/theme/ProveedorTema';

import type { PasoDelPulso } from '../../models/recorrido';

/** Por cuál se va, de cuántas. `null` si se ha abierto suelta. */
export interface PorCualSeVa {
  readonly cual: number;
  readonly de: number;
}

export function PorDondeSeVa({ cual, de }: PorCualSeVa) {
  const { t } = useTranslation();
  return (
    <Tramos
      etiqueta={t('pulso.recorrido.cual', { cual, de })}
      total={de}
      hechos={cual - 1}
      actual={cual}
    />
  );
}

export interface PropsMarcoDelPaso {
  readonly paso: PasoDelPulso;
  readonly porCual: PorCualSeVa | null;
  /** `null` en la primera: desde ahí se sale. */
  readonly alAtras: (() => void) | null;
  /** `null` si no hay a dónde salir. */
  readonly alCerrar: (() => void) | null;
  /** En grande, en vez del nombre de la parte. */
  readonly titulo?: string;
  readonly pintada?: ReactNode;
  readonly fallo?: string | null;
  readonly pie: ReactNode;
  readonly children: ReactNode;
}

export function MarcoDelPaso({
  paso,
  porCual,
  alAtras,
  alCerrar,
  titulo,
  pintada,
  fallo = null,
  pie,
  children,
}: PropsMarcoDelPaso) {
  const { t } = useTranslation();
  const { colores, tono } = useTema();
  return (
    <PantallaBase
      titulo={titulo ?? t(`pulso.etiquetas.${paso}`)}
      sinPestanas
      seCierra={alAtras === null}
      {...(alAtras === null ? {} : { alVolver: alAtras })}
      {...(alAtras === null || alCerrar === null
        ? {}
        : {
            botones: [
              { icono: 'cerrar', etiqueta: t('comun.cerrar'), alPulsar: alCerrar, saca: true },
            ],
          })}
      {...(pintada === undefined
        ? {
            tituloEnLaFila: 'pequeno',
            bajoElTitulo: porCual === null ? undefined : <PorDondeSeVa {...porCual} />,
          }
        : { propia: { pintada, color: colores.tonos[tono].cabecera } })}
      fallo={fallo}
      pie={pie}
    >
      {/* Con la clave: cada parte empieza por arriba. */}
      <Desplazable key={paso} separacion="lg">
        {children}
      </Desplazable>
    </PantallaBase>
  );
}

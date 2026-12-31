// Los planes ya escritos que se pueden empezar, por temas y plegados.
//
// Abierto hay uno solo: el primero, si todavía no se sigue ninguno. Así se ve qué es un plan sin
// tener que tocar nada, y lo demás se recorre de un vistazo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Tramo } from '@shared/components/Desplazable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { DiaPlan, Plan } from '../models/plan';
import { planesPorTema } from '../models/temas';
import { TarjetaDePlanNuevo } from './TarjetaDePlanNuevo';

export interface PropsCatalogoDePlanes {
  readonly planes: readonly Plan[];
  /** Los primeros días de cada uno, por plan. */
  readonly primerosDias: ReadonlyMap<string, readonly DiaPlan[]>;
  /** Todavía no se sigue ninguno: el primero se enseña abierto. */
  readonly conElPrimeroAbierto: boolean;
  readonly empezando: boolean;
  readonly alEmpezar: (planId: string) => void;
}

export function CatalogoDePlanes({
  planes,
  primerosDias,
  conElPrimeroAbierto,
  empezando,
  alEmpezar,
}: PropsCatalogoDePlanes) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  // `undefined`: aún no se ha tocado ninguno.
  const [tocado, setTocado] = useState<string | null | undefined>(undefined);
  const temas = planesPorTema(planes);
  const elPrimero = conElPrimeroAbierto ? (temas[0]?.planes[0]?.id ?? null) : null;
  const abierto = tocado === undefined ? elPrimero : tocado;

  return (
    <Tramo style={{ gap: espaciado.lg }}>
      {temas.map(({ tema, planes: suyos }) => (
        <Tramo key={tema} style={{ gap: espaciado.sm + espaciado.xs }}>
          {/* Uno solo no es una lista que haya que ordenar. */}
          {temas.length === 1 ? null : (
            <Texto nivel="subtitulo" accessibilityRole="header">
              {t(`planes.temas.${tema}`)}
            </Texto>
          )}
          <Tramo>
            <GrupoFilas>
              {suyos.map((plan) => (
                <TarjetaDePlanNuevo
                  key={plan.id}
                  plan={plan}
                  dias={primerosDias.get(plan.id) ?? []}
                  abierta={plan.id === abierto}
                  empezando={empezando}
                  alAlternar={() => setTocado(plan.id === abierto ? null : plan.id)}
                  alEmpezar={() => alEmpezar(plan.id)}
                />
              ))}
            </GrupoFilas>
          </Tramo>
        </Tramo>
      ))}
    </Tramo>
  );
}

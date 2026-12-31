// La semana del plan por la que se va: su objetivo y sus días.
//
// Es la del plan, y no la del calendario: siete días de lectura, tarde lo que tarde cada quien.
import { useTranslation } from 'react-i18next';

import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';

import type { SemanaPorDentro } from '../../use-cases/loGuiado';
import { FilaDeLectura } from '../FilaDeLectura';
import { ObjetivoDeLaSemana } from './ObjetivoDeLaSemana';

export interface PropsSemanaGuiada {
  readonly semana: SemanaPorDentro;
  /** El día por el que se va. `null` en pausa o terminado. */
  readonly ahora: number | null;
  readonly alAbrir: (numero: number) => void;
  readonly alMarcarObjetivo: (semana: number, cumplido: boolean) => void;
}

export function SemanaGuiada({ semana, ahora, alAbrir, alMarcarObjetivo }: PropsSemanaGuiada) {
  const { t } = useTranslation();
  const { cual, de, titulo, dias } = semana;
  return (
    <Seccion titulo={de === 1 ? titulo : t('planes.guiado.semanaDe', { cual, de, titulo })}>
      <ObjetivoDeLaSemana
        semana={semana}
        alMarcar={(cumplido) => alMarcarObjetivo(cual, cumplido)}
      />
      <GrupoFilas>
        {dias.map(({ numero, titulo: nombre, leido, practica }) => (
          <FilaDeLectura
            key={numero}
            nombre={nombre}
            detalle={[
              t('planes.posicion.sinTotal', { dia: numero }),
              ...(practica === 'hecha' ? [t('planes.guiado.practica.enLaLista')] : []),
            ].join(' · ')}
            leida={leido}
            ahora={numero === ahora}
            alAbrir={() => alAbrir(numero)}
          />
        ))}
      </GrupoFilas>
    </Seccion>
  );
}

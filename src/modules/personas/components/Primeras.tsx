// Una parte de la ficha: las primeras a la vista, y las demás cuando se piden.
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';

const DE_ENTRADA = 3;
/** Las que se añaden cada vez: pintar cien de golpe se notaría. */
const DE_UNA_VEZ = 10;

export interface PropsPrimeras<T> {
  /** Ya traducido por quien llama. */
  readonly titulo: string;
  readonly todas: readonly T[];
  /** Una `Fila`, con su `key`. */
  readonly pintar: (una: T) => ReactNode;
}

/** Sin ninguna, no se pinta ni el título. */
export function Primeras<T>({ titulo, todas, pintar }: PropsPrimeras<T>) {
  const { t } = useTranslation();
  const [cuantas, setCuantas] = useState(DE_ENTRADA);
  if (todas.length === 0) return null;
  return (
    <Seccion titulo={titulo}>
      <GrupoFilas>{todas.slice(0, cuantas).map(pintar)}</GrupoFilas>
      {todas.length <= cuantas ? null : (
        <Boton
          variante="texto"
          etiqueta={t('personas.verMas')}
          accessibilityLabel={t('personas.verMasDe', { que: titulo })}
          onPress={() => setCuantas((antes) => antes + DE_UNA_VEZ)}
        />
      )}
    </Seccion>
  );
}

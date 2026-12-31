// Una parte de la pantalla: las primeras a la vista, y las demás cuando se piden.
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion, type PropsSeccion } from '@shared/components/Seccion';

const LAS_DE_SIEMPRE = 3;
/** Las que se añaden cada vez: pintar cien de golpe se notaría. */
const DE_UNA_VEZ = 10;

export interface PropsPrimeras<T> {
  /** Ya traducido por quien llama. */
  readonly titulo: string;
  readonly accion?: PropsSeccion['accion'] | undefined;
  readonly todas: readonly T[];
  readonly deEntrada?: number;
  /** Lo que se dice de una que ya no está, donde estaba: más arriba no se vería. */
  readonly enSuLugar?: { readonly lugar: number; readonly aviso: ReactNode } | undefined;
  /** Una `Fila`, con su `key`. */
  readonly pintar: (una: T) => ReactNode;
}

/** Sin ninguna, no se pinta ni el título. */
export function Primeras<T>({
  titulo,
  accion,
  todas,
  deEntrada = LAS_DE_SIEMPRE,
  enSuLugar,
  pintar,
}: PropsPrimeras<T>) {
  const { t } = useTranslation();
  const [cuantas, setCuantas] = useState(deEntrada);
  if (todas.length === 0) return null;
  const lugar = Math.min(enSuLugar?.lugar ?? 0, cuantas);
  return (
    <Seccion titulo={titulo} {...(accion === undefined ? {} : { accion })}>
      <GrupoFilas>
        {[
          ...todas.slice(0, lugar).map(pintar),
          ...(enSuLugar === undefined ? [] : [enSuLugar.aviso]),
          ...todas.slice(lugar, cuantas).map(pintar),
        ]}
      </GrupoFilas>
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

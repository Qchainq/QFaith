// Una de la lista: qué es, cuándo es y cuánto le falta.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BarraDeProgreso } from '@shared/components/BarraDeProgreso';
import { Fila } from '@shared/components/Fila';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Predicacion } from '../models/predicacion';
import { useLoQueFalta } from './loQueFalta';

export interface PropsFilaDePredicacion {
  readonly predicacion: Predicacion;
  /** Ya escrito por quien llama, o `null` si no tiene fecha. */
  readonly cuando: string | null;
  /** De la que ya se dio no se dice lo que faltaba. */
  readonly yaDada?: boolean;
  readonly alAbrir: () => void;
}

export function FilaDePredicacion({
  predicacion: { titulo, lugar, pasos },
  cuando,
  yaDada = false,
  alAbrir,
}: PropsFilaDePredicacion) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const loQueFalta = useLoQueFalta()(pasos);
  const detalle = [cuando, yaDada ? lugar : loQueFalta?.texto]
    .filter((parte) => parte !== null && parte !== undefined && parte !== '')
    .join(' · ');
  return (
    <View>
      <Fila
        icono="predicacion"
        tinte="azul"
        titulo={titulo}
        {...(detalle === '' ? {} : { detalle })}
        alPulsar={alAbrir}
      />
      {yaDada || loQueFalta === null ? null : (
        <View style={{ paddingBottom: espaciado.md }}>
          <BarraDeProgreso
            etiqueta={t('predicaciones.pasos.deCual', { titulo })}
            parte={loQueFalta.parte}
          />
        </View>
      )}
    </View>
  );
}

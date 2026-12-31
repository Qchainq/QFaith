// Lo que se junta apartando siempre lo mismo. Sin intereses: es lo que habría puesto la persona.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Opciones } from '@shared/components/Opciones';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDinero } from '../../hooks/useDinero';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { loQueSeJunta, RITMOS, unaCantidad, type Ritmo } from '../../use-cases/ejemplos';
import { CampoDinero } from '../CampoDinero';
import { Resultado } from './Resultado';

/** En meses. */
const PLAZOS = [6, 12, 60] as const;

export function CuentaDelAhorro() {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { aLaVista } = useDinero();
  const { moneda } = useEnFinanzas().finanzas.ajustes;
  const [aporte, setAporte] = useState<number | null>(unaCantidad(moneda) / 20);
  const [ritmo, setRitmo] = useState<Ritmo>('mes');
  return (
    <Superficie separacion="md">
      <Texto nivel="boton" accessibilityRole="header">
        {t('finanzas.mayordomia.juntar.titulo')}
      </Texto>
      <CampoDinero
        etiqueta={t('finanzas.mayordomia.juntar.aporte')}
        ayuda={t('finanzas.mayordomia.compuesto.deEjemplo')}
        valor={aporte}
        moneda={moneda}
        alCambiar={setAporte}
      />
      <Opciones
        titulo={t('finanzas.mayordomia.juntar.ritmo')}
        opciones={RITMOS.map((valor) => ({ valor, etiqueta: t(`finanzas.cuando.${valor}`) }))}
        valor={ritmo}
        alElegir={setRitmo}
      />
      <View style={{ gap: espaciado.sm }}>
        {PLAZOS.map((meses) => (
          <Resultado
            key={meses}
            nombre={
              meses < 12
                ? t('finanzas.mayordomia.juntar.meses', { count: meses })
                : t('finanzas.mayordomia.juntar.anos', { count: meses / 12 })
            }
            valor={aLaVista(loQueSeJunta(aporte ?? 0, ritmo, meses), moneda)}
          />
        ))}
      </View>
      <Texto nivel="nota" tono="secundario">
        {t('finanzas.mayordomia.juntar.nota')}
      </Texto>
    </Superficie>
  );
}

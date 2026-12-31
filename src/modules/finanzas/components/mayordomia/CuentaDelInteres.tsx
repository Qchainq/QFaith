// El interés compuesto, con los números de quien lo lee: cuánto pondría, y cuánto darían los
// intereses. Es para entender cómo funciona. No propone una tasa ni promete nada.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { CampoTexto } from '@shared/components/CampoTexto';
import { Opciones } from '@shared/components/Opciones';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDinero } from '../../hooks/useDinero';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { conIntereses, unaCantidad } from '../../use-cases/ejemplos';
import { leerTasa } from '../../use-cases/formularioDeDeuda';
import { CampoDinero } from '../CampoDinero';
import { Resultado } from './Resultado';

const ANOS = ['1', '5', '10', '20'] as const;

export function CuentaDelInteres() {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { moneda } = useEnFinanzas().finanzas.ajustes;
  const [inicial, setInicial] = useState<number | null>(null);
  const [aporte, setAporte] = useState<number | null>(unaCantidad(moneda) / 10);
  const [tasa, setTasa] = useState('5');
  const [anos, setAnos] = useState<(typeof ANOS)[number]>('10');
  const leida = leerTasa(tasa);
  return (
    <Superficie separacion="md">
      <View style={{ gap: espaciado.xs }}>
        <Texto nivel="boton" accessibilityRole="header">
          {t('finanzas.mayordomia.compuesto.titulo')}
        </Texto>
        <Texto nivel="nota" tono="secundario">
          {t('finanzas.mayordomia.compuesto.deEjemplo')}
        </Texto>
      </View>
      <CampoDinero
        opcional
        etiqueta={t('finanzas.mayordomia.compuesto.inicial')}
        valor={inicial}
        moneda={moneda}
        alCambiar={setInicial}
      />
      <CampoDinero
        etiqueta={t('finanzas.mayordomia.compuesto.aporte')}
        valor={aporte}
        moneda={moneda}
        alCambiar={setAporte}
      />
      <CampoTexto
        etiqueta={t('finanzas.mayordomia.compuesto.tasa')}
        value={tasa}
        onChangeText={setTasa}
        keyboardType="decimal-pad"
        maxLength={7}
        {...(leida === undefined ? { error: t('finanzas.mayordomia.compuesto.tasaRara') } : {})}
      />
      <Opciones
        titulo={t('finanzas.mayordomia.compuesto.anos')}
        opciones={ANOS.map((valor) => ({
          valor,
          etiqueta: t('finanzas.mayordomia.compuesto.anosValor', { count: Number(valor) }),
        }))}
        valor={anos}
        alElegir={setAnos}
      />
      {leida === undefined ? null : (
        <LoQueDa
          inicial={inicial ?? 0}
          aporte={aporte ?? 0}
          tasa={leida ?? 0}
          anos={Number(anos)}
        />
      )}
      <Texto nivel="nota" tono="secundario">
        {t('finanzas.mayordomia.compuesto.nota')}
      </Texto>
    </Superficie>
  );
}

function LoQueDa({
  anos,
  ...lo
}: {
  readonly inicial: number;
  readonly aporte: number;
  readonly tasa: number;
  readonly anos: number;
}) {
  const { t } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  const { aLaVista } = useDinero();
  const { moneda } = useEnFinanzas().finanzas.ajustes;
  const { puesto, intereses, total } = conIntereses(lo, anos);
  return (
    <View style={{ gap: espaciado.sm }} accessibilityLiveRegion="polite">
      <Resultado
        nombre={t('finanzas.mayordomia.compuesto.tendrias')}
        valor={aLaVista(total, moneda)}
      />
      {/* Lo dicen las dos líneas de debajo, con su nombre y su cifra. */}
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          flexDirection: 'row',
          gap: 2,
          height: 14,
          borderRadius: radios.completo,
          overflow: 'hidden',
          backgroundColor: colores.separador,
        }}
      >
        {total === 0 ? null : (
          <>
            <View style={{ flex: puesto, backgroundColor: colores.tintes.oliva.vivo }} />
            <View style={{ flex: intereses, backgroundColor: colores.tintes.dorado.vivo }} />
          </>
        )}
      </View>
      <Resultado
        tinte="oliva"
        nombre={t('finanzas.mayordomia.compuesto.puesto')}
        valor={aLaVista(puesto, moneda)}
      />
      <Resultado
        tinte="dorado"
        nombre={t('finanzas.mayordomia.compuesto.intereses')}
        valor={aLaVista(intereses, moneda)}
      />
    </View>
  );
}

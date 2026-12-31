// El mes, dicho en dos o tres frases. Explican; no felicitan ni riñen.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { Moneda } from '@shared/i18n/dinero';
import { fechaLegible } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDinero } from '../../hooks/useDinero';
import { useNombres } from '../../hooks/useNombres';
import type { ComoEstaElMes, Comparacion } from '../../use-cases/informes';
import type { Totales } from '../../use-cases/periodo';

export interface PropsEnPocasPalabras {
  readonly totales: Totales;
  readonly comparacion: Comparacion | null;
  readonly estado: ComoEstaElMes;
  readonly hoy: string;
  readonly moneda: Moneda;
}

export function EnPocasPalabras({
  totales: { ingresos, gastos },
  comparacion,
  estado,
  hoy,
  moneda,
}: PropsEnPocasPalabras) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const { dinero } = useDinero();
  const { deCategoria } = useNombres();

  const queda = ingresos - gastos;
  const cual = estado.enCurso ? 'ahora' : 'paso';
  const frases: string[] = [
    ingresos === 0
      ? t(`finanzas.informes.frases.sinIngresos.${cual}`, { gastos: dinero(gastos, moneda) })
      : queda === 0
        ? t('finanzas.informes.frases.igual')
        : t(`finanzas.informes.frases.${queda > 0 ? 'entroMas' : 'salioMas'}.${cual}`, {
            valor: dinero(Math.abs(queda), moneda),
          }),
  ];
  if (comparacion !== null) {
    const { mismosDias, gastos: cambio, bajo, subio } = comparacion;
    const como = mismosDias ? 'mismosDias' : 'entero';
    frases.push(
      cambio === 0
        ? t(`finanzas.informes.frases.comoAntes.${como}`)
        : t(`finanzas.informes.frases.${cambio < 0 ? 'gastasteMenos' : 'gastasteMas'}.${como}`, {
            valor: dinero(Math.abs(cambio), moneda),
          }),
    );
    if (bajo !== null) {
      frases.push(
        t('finanzas.informes.frases.menosEn', {
          categoria: deCategoria(bajo.categoria),
          valor: dinero(bajo.cuanto, moneda),
        }),
      );
    }
    if (subio !== null) {
      frases.push(
        t('finanzas.informes.frases.masEn', {
          categoria: deCategoria(subio.categoria),
          valor: dinero(subio.cuanto, moneda),
        }),
      );
    }
  }

  const aMedias = [
    ...(estado.enCurso ? [t('finanzas.informes.enCurso', { dia: Number(hoy.slice(8, 10)) })] : []),
    ...(estado.desde === null
      ? []
      : [t('finanzas.informes.desdeEl', { dia: fechaLegible(estado.desde, i18n.language) })]),
  ];
  return (
    <Superficie separacion="sm">
      <View style={{ gap: espaciado.sm }}>
        {frases.map((frase) => (
          <Texto key={frase}>{frase}</Texto>
        ))}
      </View>
      {aMedias.map((frase) => (
        <Texto key={frase} nivel="nota" tono="secundario">
          {frase}
        </Texto>
      ))}
    </Superficie>
  );
}

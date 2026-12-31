// La tasa de interés, como la dé quien prestó: al año o al mes. Y al lado, la misma dicha de la otra
// manera, que es como se ve si una es más cara que otra.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { CampoTexto } from '@shared/components/CampoTexto';
import { Segmentos } from '@shared/components/Segmentos';
import { useTema } from '@shared/theme/ProveedorTema';

import { TASAS, type CadaCuantoLaTasa } from '../../models/finanzas';
import { escribirTasa, leerTasa } from '../../use-cases/formularioDeDeuda';
import { tasaAnual, tasaDelMes } from '../../use-cases/interes';

export interface PropsCampoDeTasa {
  /** Tal como se teclea. */
  readonly tasa: string;
  readonly es: CadaCuantoLaTasa;
  readonly alCambiar: (cambio: {
    readonly tasa?: string;
    readonly tasaEs?: CadaCuantoLaTasa;
  }) => void;
}

/** La otra forma de decir la misma. `null` si no hay ninguna que decir. */
export function laOtraTasa(
  tasa: number | null,
  es: CadaCuantoLaTasa,
  idioma: string,
): { readonly es: CadaCuantoLaTasa; readonly tasa: string } | null {
  if (tasa === null || tasa === 0) return null;
  return es === 'anual'
    ? { es: 'mensual', tasa: escribirTasa(tasaDelMes(tasa, es) * 100, idioma) }
    : { es: 'anual', tasa: escribirTasa(tasaAnual({ tasa, tasaEs: es }) ?? 0, idioma) };
}

export function CampoDeTasa({ tasa, es, alCambiar }: PropsCampoDeTasa) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const leida = leerTasa(tasa);
  const otra = laOtraTasa(leida ?? null, es, i18n.language);
  return (
    <View style={{ gap: espaciado.sm }}>
      <CampoTexto
        etiqueta={t('finanzas.deudas.escribir.tasa')}
        opcional
        value={tasa}
        onChangeText={(escrita) => alCambiar({ tasa: escrita })}
        keyboardType="decimal-pad"
        maxLength={8}
        ayuda={
          otra === null
            ? t('finanzas.deudas.escribir.tasaAyuda')
            : t(`finanzas.deudas.una.equivale.${otra.es}`, { tasa: otra.tasa })
        }
        {...(leida === undefined ? { error: t('finanzas.deudas.errores.tasaRara') } : {})}
      />
      <Segmentos
        nombre={t('finanzas.deudas.escribir.tasaEs')}
        opciones={TASAS.map((valor) => ({ valor, etiqueta: t(`finanzas.tasas.${valor}`) }))}
        valor={es}
        alElegir={(tasaEs) => alCambiar({ tasaEs })}
      />
    </View>
  );
}

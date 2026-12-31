// Una vez de algo que vuelve: cuándo toca, y qué se puede decir de ella.
//
// De la que pasó se dice que no consta, no que se debe: muchas veces ya está pagada y solo falta
// apuntarla.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDiaDicho } from '../../hooks/useDiaDicho';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import type { Vez } from '../../use-cases/pagos';
import { Cifra } from '../Cifra';

export interface PropsLaVez {
  readonly vez: Vez;
  /** Se está guardando algo: no se toca dos veces. */
  readonly trabajando: boolean;
  readonly alPagar: () => void;
  /** `false`: esa vez vuelve a contar. */
  readonly alSaltar: (saltar: boolean) => void;
}

export function LaVez({ vez, trabajando, alPagar, alSaltar }: PropsLaVez) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { ir } = useEnFinanzas();
  const { enFrase: dicho } = useDiaDicho();
  const { estado, compromiso, dia, valor, movimiento } = vez;
  const { de, moneda, varia } = compromiso;
  const porHacer = estado === 'vencida' || estado === 'pendiente';
  // Pagada con una cuenta de otra moneda, la cifra es la que salió de ella.
  const suMoneda = movimiento?.moneda ?? moneda;
  return (
    <Superficie relleno="lg" separacion="md">
      <View style={{ gap: espaciado.xs }}>
        <Texto nivel="subtitulo" serif accessibilityLiveRegion="polite">
          {t(`finanzas.pagos.fila.${estado}.${de}`, { dia: dicho(movimiento?.dia ?? dia) })}
        </Texto>
        {valor === null ? (
          porHacer ? (
            <Texto tono="secundario">{t('finanzas.pagos.vez.sinSaber')}</Texto>
          ) : null
        ) : (
          <>
            <Cifra valor={valor} moneda={suMoneda} nivel="tituloPrincipal" serif />
            {varia && porHacer ? (
              <Texto nivel="nota" tono="secundario">
                {t('finanzas.pagos.vez.masOMenos')}
              </Texto>
            ) : null}
          </>
        )}
      </View>
      {estado === 'vencida' ? (
        <Texto nivel="nota" tono="secundario">
          {t(`finanzas.pagos.vez.noConsta.${de}`)}
        </Texto>
      ) : null}
      {porHacer ? (
        <>
          <Boton
            icono="hecho"
            etiqueta={t(`finanzas.pagos.vez.ya.${de}`)}
            deshabilitado={trabajando}
            onPress={alPagar}
          />
          <Boton
            variante="texto"
            etiqueta={t('finanzas.pagos.vez.noHubo')}
            deshabilitado={trabajando}
            onPress={() => alSaltar(true)}
          />
        </>
      ) : null}
      {estado === 'saltada' ? (
        <Boton
          variante="secundario"
          icono="atrasar"
          etiqueta={t('finanzas.pagos.vez.siHubo')}
          deshabilitado={trabajando}
          onPress={() => alSaltar(false)}
        />
      ) : null}
      {movimiento === null ? null : (
        <Boton
          variante="secundario"
          iconoFinal="seguir"
          etiqueta={t('finanzas.pagos.vez.verMovimiento')}
          onPress={() => ir({ nombre: 'movimiento', id: movimiento.id })}
        />
      )}
    </Superficie>
  );
}

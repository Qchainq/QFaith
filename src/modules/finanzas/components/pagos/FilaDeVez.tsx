// Una vez en una lista, con lo que casi siempre se quiere hacer con ella: decir que ya está.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BotonDeIcono } from '@shared/components/BotonDeIcono';
import { Fila } from '@shared/components/Fila';

import { useDiaDicho } from '../../hooks/useDiaDicho';
import { useDinero } from '../../hooks/useDinero';
import type { Vista } from '../../models/vistas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import type { Vez } from '../../use-cases/pagos';
import { aspectoDeCompromiso } from './aspectoDeVez';

/** Donde se ve entera: cada cosa en lo suyo. */
export function vistaDeVez({ compromiso: { de, id }, dia }: Vez): Vista {
  if (de === 'cuota') return { nombre: 'deuda', id, dia };
  if (de === 'aporte') return { nombre: 'ahorro', id, dia };
  return { nombre: 'pago', id, dia };
}

export interface PropsFilaDeVez {
  readonly vez: Vez;
  /** Sin ella, solo se abre. */
  readonly alPagar?: () => void;
  /** Dentro del suyo: el nombre ya se sabe, y lo que distingue a cada una es el día. */
  readonly sinNombre?: boolean;
  /** En lugar de abrirla en otra pantalla. */
  readonly alAbrir?: () => void;
}

export function FilaDeVez({ vez, alPagar, sinNombre = false, alAbrir }: PropsFilaDeVez) {
  const { t } = useTranslation();
  const { ir } = useEnFinanzas();
  const { dinero } = useDinero();
  const { enFrase: dicho } = useDiaDicho();
  const { compromiso, dia, estado, valor, movimiento } = vez;
  const { de, moneda, nombre } = compromiso;
  const cuando = t(`finanzas.pagos.fila.${estado}.${de}`, { dia: dicho(movimiento?.dia ?? dia) });
  const fila = (
    <Fila
      {...aspectoDeCompromiso(compromiso)}
      titulo={sinNombre ? cuando : nombre}
      {...(sinNombre ? {} : { detalle: cuando, detalleEnElNombre: true })}
      {...(estado === 'saltada'
        ? {}
        : {
            valor:
              valor === null
                ? t('finanzas.pagos.fila.sinSaber')
                : dinero(valor, movimiento?.moneda ?? moneda),
          })}
      alPulsar={alAbrir ?? (() => ir(vistaDeVez(vez)))}
    />
  );
  if (alPagar === undefined || movimiento !== null) return fila;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ flex: 1 }}>{fila}</View>
      <BotonDeIcono
        destacado
        icono="hecho"
        etiqueta={t('finanzas.pagos.fila.yaEsta', { que: nombre })}
        alPulsar={alPagar}
      />
    </View>
  );
}

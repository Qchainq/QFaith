// Una deuda en la lista: a quién, cuánto queda y cuánto se ha avanzado.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BarraDeProgreso } from '@shared/components/BarraDeProgreso';
import { Fila } from '@shared/components/Fila';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDiaDicho } from '../../hooks/useDiaDicho';
import { useDinero } from '../../hooks/useDinero';
import type { Deuda } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import type { ComoVaUnaDeuda } from '../../use-cases/comoVaLaDeuda';
import { aPorCiento } from '../../use-cases/porMoneda';
import { ASPECTO_DE_DEUDA } from '../aspecto';

export function FilaDeDeuda({ deuda, va }: { readonly deuda: Deuda; readonly va: ComoVaUnaDeuda }) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { ir } = useEnFinanzas();
  const { dinero } = useDinero();
  const { enFrase: dicho } = useDiaDicho();
  const { estado, saldo, parte, veces } = va;

  const atras = veces.vencidas[0];
  const cuando =
    atras !== undefined
      ? t('finanzas.deudas.fila.cuotaAtras', { dia: dicho(atras.dia) })
      : veces.proxima !== null
        ? t('finanzas.deudas.fila.proxima', { dia: dicho(veces.proxima.dia) })
        : t(`finanzas.clasesDeDeuda.${deuda.tipo}`);
  // «0 % pagado» ni anima ni dice nada: el avance sale cuando lo hay.
  const conAvance = parte !== null && parte > 0 && saldo > 0;
  const avance = conAvance ? t('finanzas.deudas.fila.avance', { por: aPorCiento(parte) }) : null;
  return (
    <View style={{ paddingBottom: conAvance ? espaciado.sm : 0 }}>
      <Fila
        {...ASPECTO_DE_DEUDA[deuda.tipo]}
        titulo={deuda.acreedor}
        detalle={
          saldo === 0
            ? t(`finanzas.deudas.estado.${estado}`)
            : [cuando, avance].filter((uno) => uno !== null).join(' · ')
        }
        detalleEnElNombre
        {...(saldo === 0 ? {} : { valor: dinero(saldo, deuda.moneda) })}
        alPulsar={() => ir({ nombre: 'deuda', id: deuda.id })}
      />
      {!conAvance ? null : (
        <BarraDeProgreso
          fina
          etiqueta={t('finanzas.deudas.una.avance', { nombre: deuda.acreedor })}
          parte={parte}
        />
      )}
    </View>
  );
}

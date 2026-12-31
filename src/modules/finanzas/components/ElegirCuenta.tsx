// De qué cuenta sale o a cuál llega. En un gasto, también con qué tarjeta se pagó.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Ficha, Fichas } from '@shared/components/Ficha';
import { Rotulo } from '@shared/components/Rotulo';
import type { Moneda } from '@shared/i18n/dinero';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Cuenta, Deuda } from '../models/finanzas';
import { useEnFinanzas } from '../services/contextoFinanzas';
import { ASPECTO_DE_CUENTA } from './aspecto';

export interface PropsElegirCuenta {
  /** Ya traducido: «De dónde sale», «A dónde llega». */
  readonly titulo: string;
  readonly valor: string | null;
  readonly alElegir: (cuenta: Cuenta | null) => void;
  /** Las que no: la otra de un traspaso. */
  readonly menos?: string | null;
  /** Solo las de esta moneda. */
  readonly moneda?: Moneda;
  /** Se puede dejar sin decir. */
  readonly opcional?: boolean;
  /** Las tarjetas con las que se puede comprar. */
  readonly tarjetas?: {
    readonly valor: string | null;
    readonly alElegir: (tarjeta: Deuda) => void;
  };
}

export function ElegirCuenta({
  titulo,
  valor,
  alElegir,
  menos,
  moneda,
  opcional = false,
  tarjetas,
}: PropsElegirCuenta) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { finanzas } = useEnFinanzas();
  const deLaMoneda = (una: { readonly moneda: Moneda }) =>
    moneda === undefined || una.moneda === moneda;
  // Con dos listas iguales en la pantalla no se oiría de cuál es cada una.
  const nombre = (una: string): string => (menos === undefined ? una : `${titulo}: ${una}`);
  const cuentas = finanzas.cuentas.filter(
    // La que ya está puesta se ve aunque se haya cerrado.
    (una) => una.id === valor || (!una.cerrada && una.id !== menos && deLaMoneda(una)),
  );
  const plasticos =
    tarjetas === undefined
      ? []
      : finanzas.deudas.filter(
          (una) => una.id === tarjetas.valor || (una.tipo === 'tarjeta' && deLaMoneda(una)),
        );
  const conTarjeta = tarjetas !== undefined && tarjetas.valor !== null;
  return (
    <View style={{ gap: espaciado.sm }}>
      <Rotulo texto={titulo} opcional={opcional} />
      <Fichas>
        {cuentas.map((una) => (
          <Ficha
            key={una.id}
            etiqueta={una.nombre}
            nombre={nombre(una.nombre)}
            icono={ASPECTO_DE_CUENTA[una.tipo].icono}
            elegida={una.id === valor}
            alPulsar={() => alElegir(una)}
          />
        ))}
        {plasticos.map((una) => (
          <Ficha
            key={una.id}
            etiqueta={una.acreedor}
            icono="tarjeta"
            elegida={una.id === tarjetas?.valor}
            alPulsar={() => tarjetas?.alElegir(una)}
          />
        ))}
        {opcional ? (
          <Ficha
            etiqueta={t('finanzas.elegir.sinCuenta')}
            elegida={valor === null && !conTarjeta}
            alPulsar={() => alElegir(null)}
          />
        ) : null}
      </Fichas>
    </View>
  );
}

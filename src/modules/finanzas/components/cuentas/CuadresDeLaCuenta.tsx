// Cuándo se comparó la cuenta con lo que había de verdad, y cómo salió.
//
// Es lo que separa «está apuntado» de «coincide con el banco»: aquí nada se da por comprobado.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Texto } from '@shared/components/Texto';
import { fechaBreve } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDiaDicho } from '../../hooks/useDiaDicho';
import { useDinero } from '../../hooks/useDinero';
import type { Cuenta } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { ultimoCuadre } from '../../use-cases/lasCuentas';

/** Más atrás ya no ayuda a encontrar nada. */
const A_LA_VISTA = 6;

export function CuadresDeLaCuenta({ cuenta }: { readonly cuenta: Cuenta }) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const { hoy, ir } = useEnFinanzas();
  const { dinero } = useDinero();
  const { enFrase } = useDiaDicho();
  const [abiertos, setAbiertos] = useState(false);
  const { id, moneda, cuadres, cerrada } = cuenta;
  const ultimo = ultimoCuadre(cuenta);
  const deAntes = [...cuadres].reverse().slice(0, A_LA_VISTA);

  return (
    <View style={{ gap: espaciado.sm, marginTop: espaciado.sm }}>
      <Texto nivel="nota" tono="secundario">
        {t('finanzas.cuentas.loApuntado')}{' '}
        {ultimo === null
          ? t('finanzas.cuentas.una.sinCuadrar')
          : t('finanzas.cuentas.una.cuadrada', { dia: enFrase(ultimo.dia) })}
      </Texto>
      {cerrada ? null : (
        <Boton
          variante="secundario"
          icono="comparar"
          etiqueta={t('finanzas.cuentas.una.cuadrar')}
          onPress={() => ir({ nombre: 'cuadrar', id })}
        />
      )}
      {cuadres.length < 2 ? null : (
        <Boton
          variante="texto"
          etiqueta={t(`finanzas.cuentas.una.${abiertos ? 'ocultarCuadres' : 'verCuadres'}`)}
          onPress={() => setAbiertos(!abiertos)}
        />
      )}
      {abiertos
        ? deAntes.map(({ cuando: instante, dia, diferencia }) => (
            <Texto key={instante} nivel="nota">
              {`${fechaBreve(dia, i18n.language, hoy)} · ${
                diferencia === 0
                  ? t('finanzas.cuentas.cuadrar.igual')
                  : t(`finanzas.cuentas.cuadrar.${diferencia < 0 ? 'faltaba' : 'sobraba'}`, {
                      cuanto: dinero(Math.abs(diferencia), moneda),
                    })
              }`}
            </Texto>
          ))
        : null}
    </View>
  );
}

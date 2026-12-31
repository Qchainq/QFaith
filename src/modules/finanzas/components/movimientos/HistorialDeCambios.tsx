// Cómo estaba un movimiento antes de cada cambio. Lo que se corrige no borra lo que se dijo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Boton } from '@shared/components/Boton';
import { Seccion } from '@shared/components/Seccion';
import { diaDe, fechaBreve, fechaLegible } from '@shared/i18n/fechas';

import { useDinero } from '../../hooks/useDinero';
import { useNombres } from '../../hooks/useNombres';
import type { Movimiento } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';

/** Los demás se piden: lo normal es que haya uno. */
const A_LA_VISTA = 2;

export function HistorialDeCambios({ movimiento }: { readonly movimiento: Movimiento }) {
  const { t, i18n } = useTranslation();
  const { hoy } = useEnFinanzas();
  const { dinero } = useDinero();
  const { deCategoria, deCuenta } = useNombres();
  const [todos, setTodos] = useState(false);
  const { cambios, moneda, creadoEn } = movimiento;
  if (cambios.length === 0) return null;
  const vistos = [...cambios].reverse().slice(0, todos ? undefined : A_LA_VISTA);
  return (
    <Seccion
      titulo={t('finanzas.movimientos.uno.historial')}
      descripcion={t('finanzas.movimientos.uno.apuntadoEl', {
        dia: fechaLegible(diaDe(creadoEn), i18n.language),
      })}
    >
      <GrupoFilas>
        {vistos.map(({ cuando, tipo, valor, dia, categoria, cuenta }) => (
          <Fila
            key={cuando}
            icono="historial"
            titulo={t('finanzas.movimientos.uno.cambiadoEl', {
              dia: fechaBreve(diaDe(cuando), i18n.language, hoy),
            })}
            detalle={t('finanzas.movimientos.uno.antes', {
              como: [
                t(`finanzas.tipos.${tipo}`),
                dinero(valor, moneda),
                fechaBreve(dia, i18n.language, hoy),
                categoria === null ? null : deCategoria(categoria),
                deCuenta(cuenta),
              ]
                .filter((parte) => parte !== null)
                .join(' · '),
            })}
          />
        ))}
      </GrupoFilas>
      {cambios.length <= A_LA_VISTA || todos ? null : (
        <Boton
          variante="texto"
          etiqueta={t('finanzas.movimientos.uno.masCambios')}
          onPress={() => setTodos(true)}
        />
      )}
    </Seccion>
  );
}

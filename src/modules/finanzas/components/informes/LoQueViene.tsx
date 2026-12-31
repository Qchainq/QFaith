// Lo que hay que pagar en los próximos treinta días, contado en una línea y con lo primero que toca.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';
import type { Moneda } from '@shared/i18n/dinero';
import { fechaBreve } from '@shared/i18n/fechas';

import { useDinero } from '../../hooks/useDinero';
import { vistaDe } from '../../models/vistas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { claveDeVez, porPagar } from '../../use-cases/pagos';
import { aspectoDeCompromiso } from '../pagos/aspectoDeVez';

const A_LA_VISTA = 3;

export function LoQueViene({ moneda }: { readonly moneda: Moneda }) {
  const { t, i18n } = useTranslation();
  const { finanzas, libro, hoy, ir } = useEnFinanzas();
  const { dinero } = useDinero();
  const veces = useMemo(() => {
    const { vencidas, pendientes } = porPagar(finanzas, libro, hoy);
    return [...vencidas, ...pendientes].filter(({ compromiso }) => compromiso.moneda === moneda);
  }, [finanzas, libro, hoy, moneda]);
  const suma = veces.reduce((total, { valor }) => total + (valor ?? 0), 0);
  const sinValor = veces.filter(({ valor }) => valor === null).length;

  return (
    <Seccion
      titulo={t('finanzas.informes.viene.titulo')}
      descripcion={
        veces.length === 0
          ? t('finanzas.informes.viene.nada')
          : [
              t('finanzas.informes.viene.suma', {
                count: veces.length,
                valor: dinero(suma, moneda),
              }),
              ...(sinValor === 0
                ? []
                : [t('finanzas.informes.viene.sinValor', { count: sinValor })]),
            ].join(' ')
      }
      accion={{
        etiqueta: t('finanzas.informes.ver'),
        nombre: t('finanzas.informes.viene.ver'),
        alPulsar: () => ir({ nombre: 'pagos' }),
      }}
    >
      {veces.length === 0 ? null : (
        <GrupoFilas>
          {veces.slice(0, A_LA_VISTA).map(({ compromiso, dia, estado, valor }) => (
            <Fila
              key={claveDeVez(compromiso.id, dia)}
              {...aspectoDeCompromiso(compromiso)}
              titulo={compromiso.nombre}
              detalle={t(`finanzas.informes.viene.${estado === 'vencida' ? 'era' : 'para'}`, {
                dia: fechaBreve(dia, i18n.language, hoy),
              })}
              detalleEnElNombre
              {...(valor === null ? {} : { valor: dinero(valor, moneda) })}
              alPulsar={() => ir(vistaDe(compromiso.id, finanzas, dia))}
            />
          ))}
        </GrupoFilas>
      )}
    </Seccion>
  );
}

// El presupuesto del mes al lado de lo que ha pasado.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { enumerar } from '@shared/i18n/enumerar';

import { useDinero } from '../../hooks/useDinero';
import { useNombres } from '../../hooks/useNombres';
import { claveDe } from '../../models/clave';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { presupuestoDelMes } from '../../use-cases/presupuesto';
import { MedidorDeGasto } from '../presupuesto/MedidorDeGasto';

export function LoPrevistoYLoReal({ mes }: { readonly mes: string }) {
  const { t, i18n } = useTranslation();
  const { finanzas, libro, hoy, ir } = useEnFinanzas();
  const { dinero } = useDinero();
  const { deCategoria } = useNombres();
  const suyo = useMemo(() => presupuestoDelMes(finanzas, libro, mes), [finanzas, libro, mes]);
  const titulo = t('finanzas.informes.previsto.titulo');

  if (suyo === null || suyo.presupuestado === 0) {
    // Hacer ahora el de un mes que ya acabó no serviría de nada.
    return mes < hoy.slice(0, 7) ? null : (
      <Seccion titulo={titulo}>
        <GrupoFilas>
          <Fila
            icono="presupuesto"
            tinte="oliva"
            titulo={t('finanzas.informes.previsto.sinEl')}
            detalle={t('finanzas.informes.previsto.sinElDetalle')}
            alPulsar={() => ir({ nombre: 'escribir', clave: claveDe('presupuesto', { id: mes }) })}
          />
        </GrupoFilas>
      </Seccion>
    );
  }
  const { moneda, presupuestado, gastado, queda, lineas } = suyo;
  const pasadas = lineas.filter(
    ({ va, presupuestado: previsto }) => va === 'pasado' && previsto !== null,
  );
  return (
    <Seccion
      titulo={titulo}
      accion={{
        etiqueta: t('finanzas.informes.ver'),
        nombre: t('finanzas.informes.previsto.ver'),
        alPulsar: () => ir({ nombre: 'presupuesto', mes }),
      }}
    >
      <Superficie separacion="sm">
        <Texto>
          {t('finanzas.presupuesto.llevas', {
            gastado: dinero(gastado, moneda),
            total: dinero(presupuestado, moneda),
          })}
        </Texto>
        {presupuestado === 0 ? null : <MedidorDeGasto parte={gastado / presupuestado} alta />}
        <Texto nivel="nota" tono="secundario">
          {t(`finanzas.informes.previsto.${queda < 0 ? 'deMas' : 'queda'}`, {
            valor: dinero(Math.abs(queda), moneda),
          })}
        </Texto>
        {pasadas.length === 0 ? null : (
          <Texto nivel="nota" tono="secundario">
            {t('finanzas.informes.previsto.pasadas', {
              cuales: enumerar(
                pasadas.map(({ categoria }) => deCategoria(categoria)),
                i18n.language,
              ),
            })}
          </Texto>
        )}
      </Superficie>
    </Seccion>
  );
}

// Lo primero: cuánto queda para gastar, y los dos botones con los que se apunta todo.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BarraDeProgreso } from '@shared/components/BarraDeProgreso';
import { Boton } from '@shared/components/Boton';
import { Pareja } from '@shared/components/Pareja';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDinero } from '../../hooks/useDinero';
import { claveDe } from '../../models/clave';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import type { PresupuestoDelMes } from '../../use-cases/presupuesto';
import type { Resumen } from '../../use-cases/resumen';
import { Cifra } from '../Cifra';
import { Dato } from './Dato';

export function Portada({ resumen }: { readonly resumen: Resumen }) {
  const { t, i18n } = useTranslation();
  const { hoy, ir } = useEnFinanzas();
  const { primero, hay, moneda } = resumen;
  const nombreDelMes = useMemo(
    () =>
      new Intl.DateTimeFormat(i18n.language, { month: 'long', timeZone: 'UTC' }).format(
        new Date(`${hoy.slice(0, 7)}-01T00:00:00.000Z`),
      ),
    [hoy, i18n.language],
  );
  const apuntar = (como: 'gasto' | 'ingreso'): void =>
    ir({ nombre: 'escribir', clave: claveDe('movimiento', { como }) });

  return (
    <Superficie separacion="md">
      {primero.que === 'presupuesto' ? (
        <DelPresupuesto del={primero.del} mes={nombreDelMes} />
      ) : primero.que === 'nada' ? (
        <Texto>{t('finanzas.resumen.sinNada')}</Texto>
      ) : (
        <View>
          <Texto nivel="nota" tono="secundario">
            {t(`finanzas.resumen.${primero.que}`, { mes: nombreDelMes })}
          </Texto>
          <Cifra valor={primero.valor} moneda={moneda} nivel="portada" serif />
          <Texto nivel="pie" tono="secundario">
            {t(`finanzas.resumen.${primero.que}Explica`)}
          </Texto>
        </View>
      )}
      {primero.que === 'presupuesto' && hay.conCuentas ? (
        <Dato
          nombre={t('finanzas.resumen.disponible')}
          valor={hay.disponible}
          moneda={moneda}
          alPulsar={() => ir({ nombre: 'cuentas' })}
        />
      ) : null}
      <Pareja>
        <Boton icono="sale" etiqueta={t('finanzas.tipos.gasto')} onPress={() => apuntar('gasto')} />
        <Boton
          variante="secundario"
          icono="entra"
          etiqueta={t('finanzas.tipos.ingreso')}
          onPress={() => apuntar('ingreso')}
        />
      </Pareja>
    </Superficie>
  );
}

function DelPresupuesto({
  del: { queda, gastado, presupuestado, conLoAhorrado, moneda },
  mes,
}: {
  readonly del: PresupuestoDelMes;
  readonly mes: string;
}) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { dinero } = useDinero();
  const deCuanto = t('finanzas.resumen.gastadoDe', {
    gastado: dinero(gastado, moneda),
    total: dinero(presupuestado, moneda),
  });
  return (
    <View style={{ gap: espaciado.sm }}>
      <View>
        <Texto nivel="nota" tono="secundario">
          {t(`finanzas.resumen.${queda < 0 ? 'porEncima' : 'queda'}`, { mes })}
        </Texto>
        <Cifra valor={Math.abs(queda)} moneda={moneda} nivel="portada" serif />
      </View>
      <BarraDeProgreso
        etiqueta={deCuanto}
        parte={presupuestado === 0 ? 1 : Math.min(1, Math.max(0, gastado / presupuestado))}
      />
      <Texto nivel="nota" tono="secundario">
        {deCuanto}
        {conLoAhorrado === 0
          ? ''
          : ` ${t('finanzas.resumen.aparteAhorrado', { cuanto: dinero(conLoAhorrado, moneda) })}`}
      </Texto>
    </View>
  );
}

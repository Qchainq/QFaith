// El mes entero de un vistazo, y cómo va al lado de los de antes. Cada parte lleva a su pantalla.
//
// Cuenta lo apuntado, no lo que hay en el banco. Lo que no está entero se dice, y las monedas no se
// suman nunca: se mira una cada vez.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import type { Moneda } from '@shared/i18n/dinero';

import { AhorrosYDeudas } from '../../components/informes/AhorrosYDeudas';
import { EnPocasPalabras } from '../../components/informes/EnPocasPalabras';
import { EnQueSeFue } from '../../components/informes/EnQueSeFue';
import { EntroYSalio } from '../../components/informes/EntroYSalio';
import { ExportarMovimientos } from '../../components/informes/ExportarMovimientos';
import { LoPrevistoYLoReal } from '../../components/informes/LoPrevistoYLoReal';
import { LoQueViene } from '../../components/informes/LoQueViene';
import { SelectorDeMes } from '../../components/SelectorDeMes';
import { useDinero } from '../../hooks/useDinero';
import { useMesDeLaVista } from '../../hooks/useMesDeLaVista';
import { claveDe } from '../../models/clave';
import { ProveedorFinanzas, useEnFinanzas } from '../../services/contextoFinanzas';
import { comoEstaElMes, compararConElDeAntes } from '../../use-cases/informes';
import { periodoDeMes, totalesDe } from '../../use-cases/periodo';

export function PantallaInformes({ mes: pedido }: { readonly mes?: string }) {
  const { t } = useTranslation();
  const { mes, cambiarDeMes, loDeAqui } = useMesDeLaVista('informes', pedido);
  const { finanzas, monedas, ilegibles, hoy, ir, volver, sitioDe } = loDeAqui;
  const [moneda, setMoneda] = useState<Moneda>(finanzas.ajustes.moneda);

  return (
    <ProveedorFinanzas value={loDeAqui}>
      <PantallaBase titulo={t('finanzas.informes.titulo')} alVolver={volver}>
        <Desplazable separacion="ml" sitio={sitioDe('informes')}>
          {ilegibles === 0 ? null : (
            <Aviso texto={t('finanzas.informes.ilegibles', { count: ilegibles })} />
          )}
          {finanzas.movimientos.length === 0 ? (
            <EstadoVacio
              loTuyo
              icono="comparar"
              tinte="oliva"
              titulo={t('finanzas.informes.vacio.titulo')}
              mensaje={t('finanzas.informes.vacio.mensaje')}
            >
              <Boton
                icono="anadir"
                etiqueta={t('finanzas.informes.vacio.apuntar')}
                onPress={() =>
                  ir({ nombre: 'escribir', clave: claveDe('movimiento', { como: 'gasto' }) })
                }
              />
            </EstadoVacio>
          ) : (
            <>
              <SelectorDeMes mes={mes} alCambiar={cambiarDeMes} hasta={hoy.slice(0, 7)} />
              {monedas.length < 2 ? null : (
                <Opciones
                  titulo={t('finanzas.informes.moneda')}
                  opciones={monedas.map((una) => ({ valor: una, etiqueta: una }))}
                  valor={moneda}
                  alElegir={setMoneda}
                />
              )}
              <DelMes mes={mes} moneda={moneda} alElegir={cambiarDeMes} />
              <ExportarMovimientos mes={mes} />
            </>
          )}
          <NotaPrivada texto={t('finanzas.informes.segunLoApuntado')} />
        </Desplazable>
      </PantallaBase>
    </ProveedorFinanzas>
  );
}

function DelMes({
  mes,
  moneda,
  alElegir,
}: {
  readonly mes: string;
  readonly moneda: Moneda;
  readonly alElegir: (mes: string) => void;
}) {
  const { t } = useTranslation();
  const { finanzas, libro, hoy, ir } = useEnFinanzas();
  const { dinero } = useDinero();
  const { totales, comparacion, estado } = useMemo(
    () => ({
      totales: totalesDe(finanzas, libro, periodoDeMes(mes), moneda),
      comparacion: compararConElDeAntes(finanzas, libro, mes, hoy, moneda),
      estado: comoEstaElMes(finanzas, mes, hoy),
    }),
    [finanzas, libro, mes, hoy, moneda],
  );
  const { ingresos, gastos, porCategoria, dado, apartado } = totales;

  return (
    <>
      {ingresos === 0 && gastos === 0 ? (
        <Aviso texto={t('finanzas.informes.mesSinNada')} />
      ) : (
        <EnPocasPalabras {...{ totales, comparacion, estado, hoy, moneda }} />
      )}
      <EntroYSalio mes={mes} moneda={moneda} totales={totales} alElegir={alElegir} />
      {porCategoria.size === 0 ? null : (
        <Seccion
          titulo={t('finanzas.informes.enQueSeFue.titulo')}
          accion={{
            etiqueta: t('finanzas.informes.ver'),
            nombre: t('finanzas.informes.enQueSeFue.ver'),
            alPulsar: () => ir({ nombre: 'movimientos', filtro: { mes } }),
          }}
        >
          <EnQueSeFue porCategoria={porCategoria} moneda={moneda} mes={mes} />
        </Seccion>
      )}
      {/* El presupuesto va en su moneda: en las demás no hay ninguno. */}
      {moneda === finanzas.ajustes.moneda ? <LoPrevistoYLoReal mes={mes} /> : null}
      <Seccion titulo={t('finanzas.generosidad.titulo')}>
        <GrupoFilas>
          <Fila
            icono="servicio"
            tinte="arcilla"
            titulo={t('finanzas.informes.dado.titulo')}
            detalle={t('finanzas.informes.dado.detalle')}
            {...(dado === 0 ? {} : { valor: dinero(dado, moneda) })}
            alPulsar={() => ir({ nombre: 'generosidad' })}
          />
        </GrupoFilas>
      </Seccion>
      <AhorrosYDeudas mes={mes} moneda={moneda} apartado={apartado} alElegir={alElegir} />
      {/* Lo que viene es desde hoy. Mirando un mes de antes no dice nada. */}
      {hoy.startsWith(mes) ? <LoQueViene moneda={moneda} /> : null}
    </>
  );
}

// Las deudas: cuánto se debe, cuánto se va cada mes en cuotas, y por dónde salir.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { TarjetaDestacada } from '@shared/components/TarjetaDestacada';
import { Texto } from '@shared/components/Texto';

import { FilaDeDeuda } from '../../components/deudas/FilaDeDeuda';
import { CifrasPorMoneda } from '../../components/pagos/CifrasPorMoneda';
import { FilaDeVez } from '../../components/pagos/FilaDeVez';
import { Ilegibles } from '../../components/pagos/Ilegibles';
import { useDinero } from '../../hooks/useDinero';
import { useMesDelFin } from '../../hooks/useMesDelFin';
import { claveDe } from '../../models/clave';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { comoVaLaDeuda, extraEn, planDe } from '../../use-cases/comoVaLaDeuda';
import { alMes } from '../../use-cases/interes';
import { porMoneda } from '../../use-cases/porMoneda';

export function PantallaDeudas() {
  const { t } = useTranslation();
  const elMes = useMesDelFin();
  const { finanzas, libro, hoy, ir, volver, afuera, sitioDe } = useEnFinanzas();
  const { dinero } = useDinero();
  const { moneda: suya, metodo } = finanzas.ajustes;

  const todas = useMemo(
    () =>
      finanzas.deudas.map((deuda) => ({
        deuda,
        va: comoVaLaDeuda(deuda, finanzas, libro, hoy),
      })),
    [finanzas, libro, hoy],
  );
  // La más pequeña primero, que es la que antes se quita de en medio.
  const porPagar = todas
    .filter(({ va }) => va.saldo > 0)
    .sort((una, otra) => una.va.saldo - otra.va.saldo);
  const sinDeber = todas.filter(({ va }) => va.saldo === 0);
  const deben = porMoneda(
    porPagar.map(({ deuda, va }) => ({ moneda: deuda.moneda, valor: va.saldo })),
    suya,
  );
  const alMesEn = porMoneda(
    porPagar.flatMap(({ deuda }) =>
      deuda.cuota === null
        ? []
        : [{ moneda: deuda.moneda, valor: alMes(deuda.cuota, deuda.cuando) }],
    ),
    suya,
  );
  const proxima = porPagar
    .flatMap(({ va: { veces } }) => veces.vencidas[0] ?? veces.proxima ?? [])
    .sort((una, otra) => una.dia.localeCompare(otra.dia))[0];

  const alEscribir = (): void => ir({ nombre: 'escribir', clave: claveDe('deuda') });
  const elPlan = (): string => {
    if (metodo === null) return t('finanzas.deudas.lista.planSinElegir');
    const moneda = deben[0]?.moneda ?? suya;
    const { meses } = planDe(finanzas, libro, moneda, extraEn(finanzas.ajustes, moneda))[metodo];
    const nombre = t(`finanzas.deudas.plan.${metodo}.nombre`);
    return meses === null
      ? nombre
      : t('finanzas.deudas.lista.planElegido', {
          nombre,
          mes: elMes(meses),
        });
  };

  return (
    <PantallaBase
      titulo={t('finanzas.deudas.titulo')}
      alVolver={volver}
      botones={[{ icono: 'anadir', etiqueta: t('finanzas.deudas.anadir'), alPulsar: alEscribir }]}
    >
      <Desplazable separacion="ml" sitio={sitioDe('deudas')}>
        <Ilegibles />
        {todas.length === 0 ? (
          <EstadoVacio
            icono="tarjeta"
            tinte="oliva"
            titulo={t('finanzas.deudas.vacio.titulo')}
            mensaje={t('finanzas.deudas.vacio.mensaje')}
            loTuyo
          >
            <Boton icono="anadir" etiqueta={t('finanzas.deudas.anadir')} onPress={alEscribir} />
          </EstadoVacio>
        ) : (
          <>
            <Superficie relleno="lg" separacion="sm">
              <Texto nivel="nota" tono="secundario">
                {t('finanzas.deudas.lista.debes')}
              </Texto>
              {deben.length === 0 ? (
                <Texto nivel="tituloSecundario" serif>
                  {t('finanzas.deudas.lista.nadaPorPagar')}
                </Texto>
              ) : (
                <CifrasPorMoneda sumas={deben} />
              )}
              {alMesEn.length === 0 ? null : (
                <Texto nivel="nota" tono="secundario">
                  {t('finanzas.deudas.lista.enCuotas', {
                    valor: alMesEn.map(({ suma, moneda }) => dinero(suma, moneda)).join(' · '),
                  })}
                </Texto>
              )}
            </Superficie>

            {proxima === undefined ? null : (
              <Seccion titulo={t('finanzas.deudas.lista.proximaCuota')}>
                <GrupoFilas>
                  <FilaDeVez vez={proxima} />
                </GrupoFilas>
              </Seccion>
            )}

            {porPagar.length === 0 ? null : (
              <TarjetaDestacada
                titulo={t('finanzas.deudas.lista.plan')}
                detalle={elPlan()}
                alPulsar={() => ir({ nombre: 'planDeDeudas' })}
              />
            )}

            {porPagar.length === 0 ? null : (
              <Seccion titulo={t('finanzas.deudas.lista.porPagar')}>
                <GrupoFilas>
                  {porPagar.map(({ deuda, va }) => (
                    <FilaDeDeuda key={deuda.id} deuda={deuda} va={va} />
                  ))}
                </GrupoFilas>
              </Seccion>
            )}

            {sinDeber.length === 0 ? null : (
              <Seccion titulo={t('finanzas.deudas.lista.sinDeber')}>
                <GrupoFilas>
                  {sinDeber.map(({ deuda, va }) => (
                    <FilaDeDeuda key={deuda.id} deuda={deuda} va={va} />
                  ))}
                </GrupoFilas>
              </Seccion>
            )}
          </>
        )}
        <Seccion titulo={t('finanzas.deudas.lista.paraElCamino')}>
          <GrupoFilas>
            <Fila
              icono="lectura"
              tinte="marino"
              titulo={t('finanzas.deudas.lista.leccion')}
              detalle={t('finanzas.deudas.lista.leccionDetalle')}
              alPulsar={() => ir({ nombre: 'tema', tema: 'deudas' })}
            />
            {porPagar.length === 0 ? null : (
              <Fila
                icono="oracion"
                tinte="arcilla"
                titulo={t('finanzas.deudas.lista.orar')}
                detalle={t('finanzas.deudas.lista.orarDetalle')}
                alPulsar={() => afuera({ a: 'oracion' })}
              />
            )}
          </GrupoFilas>
        </Seccion>
      </Desplazable>
    </PantallaBase>
  );
}

// Los ahorros: para qué es cada uno, cuánto lleva y cuánto le falta.
import { useTranslation } from 'react-i18next';

import { AvisoPulsable } from '@shared/components/AvisoPulsable';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';

import { FilaDeAhorro } from '../../components/ahorros/FilaDeAhorro';
import { ParaAprender } from '../../components/ahorros/ParaAprender';
import { CifrasPorMoneda } from '../../components/pagos/CifrasPorMoneda';
import { FilaDeVez } from '../../components/pagos/FilaDeVez';
import { Ilegibles } from '../../components/pagos/Ilegibles';
import { useDinero } from '../../hooks/useDinero';
import { claveDe } from '../../models/clave';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { compromisoDe, historiaDe } from '../../use-cases/historiaDeVeces';
import { alMes } from '../../use-cases/interes';
import { porMoneda } from '../../use-cases/porMoneda';

export function PantallaAhorros() {
  const { t } = useTranslation();
  const { finanzas, libro, hoy, ir, volver, sitioDe } = useEnFinanzas();
  const { dinero } = useDinero();
  const { ahorros, movimientos } = finanzas;
  const { moneda: suya } = finanzas.ajustes;

  const abiertos = ahorros.filter(({ cerrado }) => !cerrado);
  const cerrados = ahorros.filter(({ cerrado }) => cerrado);
  const total = porMoneda(
    abiertos.map(({ id, moneda }) => ({ moneda, valor: libro.ahorros.get(id) ?? 0 })),
    suya,
  );
  const alMesEn = porMoneda(
    abiertos.flatMap(({ aporte, cuando, moneda }) =>
      aporte === null ? [] : [{ moneda, valor: alMes(aporte, cuando) }],
    ),
    suya,
  );
  const proxima = abiertos
    .flatMap(({ id }) => {
      const compromiso = compromisoDe(finanzas, libro, id);
      if (compromiso === null) return [];
      const { vencidas, proxima: siguiente } = historiaDe(compromiso, movimientos, hoy);
      return vencidas[0] ?? siguiente ?? [];
    })
    .sort((uno, otro) => uno.dia.localeCompare(otro.dia))[0];

  const alEscribir = (como: 'emergencia' | null) => (): void =>
    ir({ nombre: 'escribir', clave: claveDe('ahorro', { como }) });

  return (
    <PantallaBase
      titulo={t('finanzas.ahorros.titulo')}
      alVolver={volver}
      botones={[
        {
          icono: 'anadir',
          etiqueta: t('finanzas.ahorros.anadir'),
          alPulsar: alEscribir(null),
        },
      ]}
    >
      <Desplazable separacion="ml" sitio={sitioDe('ahorros')}>
        <Ilegibles />
        {ahorros.length === 0 ? (
          <EstadoVacio
            icono="brote"
            tinte="oliva"
            titulo={t('finanzas.ahorros.vacio.titulo')}
            mensaje={t('finanzas.ahorros.vacio.mensaje')}
            loTuyo
          >
            <Boton
              icono="seguridad"
              etiqueta={t('finanzas.ahorros.empezarPorEmergencia')}
              onPress={alEscribir('emergencia')}
            />
            <Boton
              variante="texto"
              etiqueta={t('finanzas.ahorros.otroMotivo')}
              onPress={alEscribir(null)}
            />
          </EstadoVacio>
        ) : (
          <>
            {abiertos.length === 0 ? null : (
              <>
                <Superficie relleno="lg" separacion="sm">
                  <Texto nivel="nota" tono="secundario">
                    {t('finanzas.ahorros.lista.llevas')}
                  </Texto>
                  <CifrasPorMoneda sumas={total} />
                  {alMesEn.length === 0 ? null : (
                    <Texto nivel="nota" tono="secundario">
                      {t('finanzas.ahorros.lista.alMes', {
                        valor: alMesEn.map((una) => dinero(una.suma, una.moneda)).join(' · '),
                      })}
                    </Texto>
                  )}
                </Superficie>
                {proxima === undefined ? null : (
                  <Seccion titulo={t('finanzas.ahorros.lista.proximo')}>
                    <GrupoFilas>
                      <FilaDeVez vez={proxima} />
                    </GrupoFilas>
                  </Seccion>
                )}
                <Seccion titulo={t('finanzas.ahorros.lista.enMarcha')}>
                  <GrupoFilas>
                    {abiertos.map((uno) => (
                      <FilaDeAhorro key={uno.id} ahorro={uno} />
                    ))}
                  </GrupoFilas>
                </Seccion>
              </>
            )}
            {ahorros.some(({ para }) => para === 'emergencia') ? null : (
              <AvisoPulsable
                icono="seguridad"
                tinte="oliva"
                texto={t('finanzas.ahorros.sinEmergencia')}
                alPulsar={alEscribir('emergencia')}
              />
            )}
            {cerrados.length === 0 ? null : (
              <Seccion titulo={t('finanzas.ahorros.lista.cerrados')}>
                <GrupoFilas>
                  {cerrados.map((uno) => (
                    <FilaDeAhorro key={uno.id} ahorro={uno} />
                  ))}
                </GrupoFilas>
              </Seccion>
            )}
          </>
        )}
        <ParaAprender />
      </Desplazable>
    </PantallaBase>
  );
}

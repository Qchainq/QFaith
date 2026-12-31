// La portada de las finanzas. De arriba abajo: cuánto queda, qué conviene hacer ahora, cómo va el
// mes, lo que viene, lo que se tiene, una palabra para hoy, y el resto del módulo.
//
// Lo que aún no tiene nada no sale: una fila de ceros no le dice nada a quien empieza, y un «$0» en
// generosidad podría sonar a reproche.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { falloDeLoUltimo } from '@shared/errores/fallos';

import { Ilegibles } from '../../components/pagos/Ilegibles';
import { Datos } from '../../components/resumen/Dato';
import { LoQueViene } from '../../components/resumen/LoQueViene';
import { OtrasMonedas } from '../../components/resumen/OtrasMonedas';
import { PalabraDeHoy } from '../../components/resumen/PalabraDeHoy';
import { Portada } from '../../components/resumen/Portada';
import { SiguientePaso } from '../../components/resumen/SiguientePaso';
import { TodasLasPartes } from '../../components/resumen/TodasLasPartes';
import { useCambiarAjustes } from '../../hooks/useFinanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { resumir } from '../../use-cases/resumen';

export function PantallaResumen() {
  const { t } = useTranslation();
  const { finanzas, libro, hoy, monedas, ir, sitioDe } = useEnFinanzas();
  const cambiarAjustes = useCambiarAjustes();
  const resumen = useMemo(
    () => resumir(finanzas, libro, hoy, monedas),
    [finanzas, libro, hoy, monedas],
  );
  const { mes, hay, moneda } = resumen;
  const { tapadas } = finanzas.ajustes;
  const conMes = mes.ingresos !== 0 || mes.gastos !== 0;
  const conAhorros = hay.ahorros !== 0 || finanzas.ahorros.some(({ cerrado }) => !cerrado);
  const conDeudas = hay.deudas !== 0;
  /** Una cifra, y la parte en la que se ve de dónde sale. */
  const dato = (
    que: 'ingresos' | 'gastos' | 'generosidad' | 'ahorros' | 'deudas' | 'patrimonio',
    valor: number,
    donde: 'informes' | 'generosidad' | 'ahorros' | 'deudas' | 'cuentas',
  ) => ({
    nombre: t(`finanzas.resumen.${que}`),
    valor,
    moneda,
    alPulsar: () => ir({ nombre: donde }),
  });

  return (
    <PantallaBase
      cabeceraSeVa
      titulo={t('finanzas.titulo')}
      descripcion={t('finanzas.lema')}
      fallo={falloDeLoUltimo([cambiarAjustes, 'errores.cambio'])}
      botones={[
        {
          icono: tapadas ? 'ver' : 'ocultar',
          etiqueta: t(`finanzas.resumen.${tapadas ? 'destapar' : 'tapar'}`),
          alPulsar: () => cambiarAjustes.mutate((los) => ({ ...los, tapadas: !tapadas })),
        },
        {
          icono: 'configuracion',
          etiqueta: t('finanzas.resumen.partes.ajustes'),
          alPulsar: () => ir({ nombre: 'ajustes' }),
        },
      ]}
    >
      <Desplazable separacion="lg" sitio={sitioDe('resumen')}>
        <Ilegibles />
        <Portada resumen={resumen} />
        <SiguientePaso />
        {conMes ? (
          <Seccion titulo={t('finanzas.resumen.esteMes')}>
            <Datos
              datos={[
                dato('ingresos', mes.ingresos, 'informes'),
                dato('gastos', mes.gastos, 'informes'),
                ...(mes.generosidad === 0
                  ? []
                  : [dato('generosidad', mes.generosidad, 'generosidad')]),
              ]}
            />
          </Seccion>
        ) : null}
        <LoQueViene />
        {conAhorros || conDeudas || hay.conCuentas ? (
          <Seccion titulo={t('finanzas.resumen.loQueTienes')}>
            <Datos
              datos={[
                ...(conAhorros ? [dato('ahorros', hay.ahorros, 'ahorros')] : []),
                ...(conDeudas ? [dato('deudas', hay.deudas, 'deudas')] : []),
                dato('patrimonio', hay.patrimonio, 'cuentas'),
              ]}
            />
            <Texto nivel="pie" tono="secundario">
              {t('finanzas.resumen.patrimonioExplica')}
            </Texto>
          </Seccion>
        ) : null}
        <OtrasMonedas otras={resumen.otras} />
        <PalabraDeHoy />
        <TodasLasPartes />
      </Desplazable>
    </PantallaBase>
  );
}

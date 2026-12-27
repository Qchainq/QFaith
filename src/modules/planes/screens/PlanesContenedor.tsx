// Contenedor de los planes de lectura.
//
// Junta las dos mitades del módulo: el catálogo, que es de todos, y el
// seguimiento, que es de cada uno. La pantalla no sabe que vienen de sitios
// distintos y no tiene por qué saberlo.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';

import {
  useCambiarEstadoPlan,
  useCompletarDia,
  useDiasDelPlan,
  useDiasLeidos,
  useEmpezarPlan,
  useMisPlanes,
  usePlanesDisponibles,
  useProgreso,
} from '../hooks/usePlanes';
import { PantallaDiaPlan } from './PantallaDiaPlan';
import { PantallaPlanes, type InscripcionConPlan } from './PantallaPlanes';

type Vista = { readonly nombre: 'lista' } | { readonly nombre: 'dia'; readonly id: string };

export function PlanesContenedor() {
  const { t, i18n } = useTranslation();
  const [vista, setVista] = useState<Vista>({ nombre: 'lista' });

  const catalogo = usePlanesDisponibles(i18n.language);
  const mios = useMisPlanes();
  const leidos = useDiasLeidos();
  const empezar = useEmpezarPlan();
  const completar = useCompletarDia();
  const cambiarEstado = useCambiarEstadoPlan();

  const abierta =
    vista.nombre === 'dia' ? ((mios.data ?? []).find((i) => i.id === vista.id) ?? null) : null;

  const progreso = useProgreso(abierta?.id ?? '');
  const dias = useDiasDelPlan(abierta?.planId ?? '');

  const planPorId = useMemo(
    () => new Map((catalogo.data ?? []).map((plan) => [plan.id, plan])),
    [catalogo.data],
  );

  if (abierta !== null) {
    const plan = planPorId.get(abierta.planId) ?? null;
    const delDia = (dias.data ?? []).find((d) => d.numero === abierta.diaActual) ?? null;
    const volver = (): void => {
      completar.reset();
      setVista({ nombre: 'lista' });
    };

    // Abrir el día sin saber qué se escribió en él enseñaría el campo vacío, y
    // guardarlo borraría lo que había.
    const sinCargar = cargaFallida(dias, progreso);
    if (sinCargar !== null) {
      return <PantallaConError titulo={t('planes.titulo')} carga={sinCargar} alVolver={volver} />;
    }

    const leido = (progreso.data ?? []).find((d) => d.numero === abierta.diaActual) ?? null;

    return (
      <PantallaDiaPlan
        dia={delDia}
        leido={leido}
        cargando={dias.isPending || progreso.isPending}
        guardando={completar.isPending}
        fallo={falloDeLoUltimo([completar, 'errores.guardar'])}
        alVolver={volver}
        alMarcarLeido={(reflexion) => {
          completar.mutate({
            inscripcionId: abierta.id,
            numero: abierta.diaActual,
            // Sin el catálogo cuentan los días que se han traído. Tomar el de hoy
            // por el último daría el plan por terminado al marcarlo.
            totalDias: plan?.dias ?? Math.max(...(dias.data ?? []).map((d) => d.numero)),
            reflexion,
          });
        }}
      />
    );
  }

  // Los días leídos también: sin ellos se diría «0 días leídos» a quien lleva veinte.
  const sinCargar = cargaFallida(mios, leidos);
  if (sinCargar !== null) {
    return <PantallaConError titulo={t('planes.titulo')} carga={sinCargar} />;
  }

  const entradas: readonly InscripcionConPlan[] = (mios.data ?? []).map((inscripcion) => ({
    inscripcion,
    plan: planPorId.get(inscripcion.planId) ?? null,
    diasLeidos: leidos.data?.get(inscripcion.id) ?? 0,
  }));

  return (
    <PantallaPlanes
      mios={entradas}
      catalogo={catalogo.data ?? []}
      cargando={mios.isPending}
      sinCatalogo={cargaFallida(catalogo)}
      fallo={falloDeLoUltimo([empezar, 'errores.cambio'], [cambiarEstado, 'errores.cambio'])}
      empezando={empezar.isPending}
      alEmpezar={(planId) => empezar.mutate(planId)}
      alAbrir={(id) => {
        empezar.reset();
        cambiarEstado.reset();
        setVista({ nombre: 'dia', id });
      }}
      alCambiarEstado={(inscripcionId, accion) => cambiarEstado.mutate({ inscripcionId, accion })}
    />
  );
}

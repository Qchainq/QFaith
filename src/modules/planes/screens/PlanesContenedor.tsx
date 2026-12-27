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
  useDiasLeidos,
  useEmpezarPlan,
  useMisPlanes,
  usePlanesDisponibles,
  usePlanesGuardados,
  useProgreso,
  useTraerMisPlanes,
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
  const guardados = usePlanesGuardados();
  const descarga = useTraerMisPlanes();

  const abierta =
    vista.nombre === 'dia' ? ((mios.data ?? []).find((i) => i.id === vista.id) ?? null) : null;

  const progreso = useProgreso(abierta?.id ?? '');

  const planPorId = useMemo(
    () => new Map((catalogo.data ?? []).map((plan) => [plan.id, plan])),
    [catalogo.data],
  );

  if (abierta !== null) {
    // Se lee siempre lo que hay en el teléfono. La red solo cuenta si falta.
    const copia = guardados.data?.get(abierta.planId);
    const delDia = copia?.dias.find((d) => d.numero === abierta.diaActual) ?? null;
    const volver = (): void => {
      completar.reset();
      setVista({ nombre: 'lista' });
    };

    // Abrir el día sin saber qué se escribió en él enseñaría el campo vacío, y
    // guardarlo borraría lo que había.
    const sinCargar = cargaFallida(guardados, progreso, ...(copia === undefined ? [descarga] : []));
    if (sinCargar !== null) {
      return <PantallaConError titulo={t('planes.titulo')} carga={sinCargar} alVolver={volver} />;
    }

    const leido = (progreso.data ?? []).find((d) => d.numero === abierta.diaActual) ?? null;

    return (
      <PantallaDiaPlan
        dia={delDia}
        leido={leido}
        cargando={
          guardados.isPending || progreso.isPending || (copia === undefined && descarga.isPending)
        }
        guardando={completar.isPending}
        fallo={falloDeLoUltimo([completar, 'errores.guardar'])}
        alVolver={volver}
        alMarcarLeido={(reflexion) => {
          if (copia === undefined) return;
          completar.mutate({
            inscripcionId: abierta.id,
            numero: abierta.diaActual,
            totalDias: copia.plan.dias,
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
    // El catálogo es el del idioma de ahora, y hace falta red para verlo. Un plan
    // recién empezado, en cambio, aún puede no haber terminado de bajar.
    plan:
      guardados.data?.get(inscripcion.planId)?.plan ?? planPorId.get(inscripcion.planId) ?? null,
    diasLeidos: leidos.data?.get(inscripcion.id) ?? 0,
  }));

  return (
    <PantallaPlanes
      mios={entradas}
      catalogo={catalogo.data ?? null}
      cargando={mios.isPending || guardados.isPending}
      bajando={descarga.isPending}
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

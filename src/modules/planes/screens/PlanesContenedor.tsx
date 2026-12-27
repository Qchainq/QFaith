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
  useReescribirReflexion,
  useRepetirPlan,
  useTraerMisPlanes,
} from '../hooks/usePlanes';
import { PantallaDiaPlan } from './PantallaDiaPlan';
import { PantallaPlanes, type InscripcionConPlan } from './PantallaPlanes';

type Vista =
  | { readonly nombre: 'lista' }
  | {
      readonly nombre: 'dia';
      readonly id: string;
      /** `null` es el día por el que va: al marcarlo, se pasa solo al siguiente. */
      readonly numero: number | null;
    };

export function PlanesContenedor() {
  const { t, i18n } = useTranslation();
  const [vista, setVista] = useState<Vista>({ nombre: 'lista' });

  const catalogo = usePlanesDisponibles(i18n.language);
  const mios = useMisPlanes();
  const leidos = useDiasLeidos();
  const empezar = useEmpezarPlan();
  const repetir = useRepetirPlan();
  const completar = useCompletarDia();
  const reescribir = useReescribirReflexion();
  const cambiarEstado = useCambiarEstadoPlan();
  const guardados = usePlanesGuardados();
  const descarga = useTraerMisPlanes();

  const deLaLista = (id: string) => (mios.data ?? []).find((i) => i.id === id) ?? null;
  const abierta = vista.nombre === 'dia' ? deLaLista(vista.id) : null;

  const progreso = useProgreso(abierta?.id ?? '');

  const planPorId = useMemo(
    () => new Map((catalogo.data ?? []).map((plan) => [plan.id, plan])),
    [catalogo.data],
  );

  if (vista.nombre === 'dia' && abierta !== null) {
    const numero = vista.numero ?? abierta.diaActual;
    // Se lee siempre lo que hay en el teléfono. La red solo cuenta si falta.
    const copia = guardados.data?.get(abierta.planId);
    const delDia = copia?.dias.find((d) => d.numero === numero) ?? null;
    const ir = (a: Vista): void => {
      completar.reset();
      reescribir.reset();
      setVista(a);
    };
    const volver = (): void => ir({ nombre: 'lista' });
    // Hasta el día por el que se va, y no más allá: el plan se abre leyéndolo.
    const irAlDia = (otro: number) => (): void =>
      ir({ ...vista, numero: otro === abierta.diaActual ? null : otro });

    // Abrir el día sin saber qué se escribió en él enseñaría el campo vacío, y
    // guardarlo borraría lo que había.
    const sinCargar = cargaFallida(guardados, progreso, ...(copia === undefined ? [descarga] : []));
    if (sinCargar !== null) {
      return <PantallaConError titulo={t('planes.titulo')} carga={sinCargar} alVolver={volver} />;
    }

    const leido = (progreso.data ?? []).find((d) => d.numero === numero) ?? null;

    return (
      <PantallaDiaPlan
        numero={numero}
        totalDias={copia?.plan.dias ?? null}
        dia={delDia}
        leido={leido}
        cargando={
          guardados.isPending || progreso.isPending || (copia === undefined && descarga.isPending)
        }
        guardando={completar.isPending || reescribir.isPending}
        fallo={falloDeLoUltimo([completar, 'errores.guardar'], [reescribir, 'errores.guardar'])}
        alVolver={volver}
        alAnterior={numero > 1 ? irAlDia(numero - 1) : null}
        alSiguiente={numero < abierta.diaActual ? irAlDia(numero + 1) : null}
        alMarcarLeido={(reflexion) => {
          if (copia === undefined) return;
          completar.mutate({
            inscripcionId: abierta.id,
            numero,
            totalDias: copia.plan.dias,
            reflexion,
          });
        }}
        alReescribir={(reflexion) =>
          reescribir.mutate({ inscripcionId: abierta.id, numero, reflexion })
        }
      />
    );
  }

  // Los días leídos también: sin ellos se diría «0 días leídos» a quien lleva veinte.
  const sinCargar = cargaFallida(mios, leidos);
  if (sinCargar !== null) {
    return <PantallaConError titulo={t('planes.titulo')} carga={sinCargar} />;
  }

  const entradas: readonly InscripcionConPlan[] = (mios.data ?? []).map(
    (inscripcion, i, todas) => ({
      inscripcion,
      // Se repite desde la última vuelta: con otra más reciente, es esa la que
      // cuenta. Y de un plan retirado ya no quedan días que leer.
      sePuedeRepetir:
        inscripcion.estado === 'completed' &&
        todas.findIndex(({ planId }) => planId === inscripcion.planId) === i &&
        guardados.data?.get(inscripcion.planId)?.dias.length !== 0,
      // El catálogo es el del idioma de ahora, y hace falta red para verlo. Un plan
      // recién empezado, en cambio, aún puede no haber terminado de bajar.
      plan:
        guardados.data?.get(inscripcion.planId)?.plan ?? planPorId.get(inscripcion.planId) ?? null,
      diasLeidos: leidos.data?.get(inscripcion.id) ?? 0,
    }),
  );

  return (
    <PantallaPlanes
      mios={entradas}
      catalogo={catalogo.data ?? null}
      cargando={mios.isPending || guardados.isPending}
      bajando={descarga.isPending}
      sinCatalogo={cargaFallida(catalogo)}
      fallo={falloDeLoUltimo(
        [empezar, 'errores.cambio'],
        [repetir, 'errores.cambio'],
        [cambiarEstado, 'errores.cambio'],
      )}
      empezando={empezar.isPending || repetir.isPending}
      alEmpezar={(planId) => empezar.mutate(planId)}
      alRepetir={(id) =>
        repetir.mutate(id, {
          onSuccess: (nueva) => setVista({ nombre: 'dia', id: nueva.id, numero: null }),
        })
      }
      alAbrir={(id) => {
        empezar.reset();
        repetir.reset();
        cambiarEstado.reset();
        // Uno terminado se relee desde el principio.
        setVista({
          nombre: 'dia',
          id,
          numero: deLaLista(id)?.estado === 'completed' ? 1 : null,
        });
      }}
      alCambiarEstado={(inscripcionId, accion) => cambiarEstado.mutate({ inscripcionId, accion })}
    />
  );
}

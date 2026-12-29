// Contenedor de los planes de lectura.
//
// Junta las dos mitades del módulo: el catálogo, que es de todos, y el
// seguimiento, que es de cada uno. La pantalla no sabe que vienen de sitios
// distintos y no tiene por qué saberlo.
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import type { PorSeguir } from '@shared/navigation/tipos';
import type { Referencia } from '@shared/services/contenido/referencia';

import {
  useCambiarEstadoPlan,
  useCompletarDia,
  useDiasLeidos,
  useEmpezarPlan,
  useMisPlanes,
  usePlanesDisponibles,
  usePlanesGuardados,
  usePrimerosDias,
  useProgreso,
  useReescribirReflexion,
  useRepetirPlan,
  useTraerMisPlanes,
} from '../hooks/usePlanes';
import {
  claveDeDia,
  diaDeClave,
  diasAtras,
  esquemaFormularioDia,
  type FormularioDia,
} from '../models/plan';
import type { InscripcionConPlan } from '../components/TarjetaDePlan';
import { PantallaDiaPlan } from './PantallaDiaPlan';
import { PantallaPlanes } from './PantallaPlanes';

type Vista =
  | { readonly nombre: 'lista' }
  | {
      readonly nombre: 'dia';
      readonly id: string;
      /** `null` es el día por el que va. */
      readonly numero: number | null;
    };

export interface PropsPlanesContenedor {
  /** Lo que se quiere abrir al llegar: algo a medias, o encontrado al buscar. */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  /** Abre un pasaje en la Biblia. Al cerrarlo se vuelve aquí, que sigue igual. */
  readonly alLeer?: (pasaje: Referencia) => void;
}

export function PlanesContenedor({ porSeguir, alRegresar, alLeer }: PropsPlanesContenedor = {}) {
  const { t, i18n } = useTranslation();
  const [vista, setVista] = useState<Vista>({ nombre: 'lista' });
  const sitio = useRef(0);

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

  // Sin saber cuáles se siguen se pedirían de más.
  const sinEmpezar =
    mios.data === undefined
      ? []
      : (catalogo.data ?? [])
          .map(({ id }) => id)
          .filter((id) => !mios.data.some(({ planId }) => planId === id));
  const primerosDias = usePrimerosDias(sinEmpezar);

  const deLaLista = (id: string) => (mios.data ?? []).find((i) => i.id === id) ?? null;
  const abierta = vista.nombre === 'dia' ? deLaLista(vista.id) : null;

  // Hasta saber por dónde va cada plan no se sabe si ese día es el de ahora.
  usePorSeguir(mios.data === undefined ? undefined : porSeguir, (clave) => {
    const { inscripcionId: id, numero } = diaDeClave(clave);
    // Llegar aquí siempre es desde Inicio, con la lista delante.
    setVista({ nombre: 'dia', id, numero: deLaLista(id)?.diaActual === numero ? null : numero });
  });
  useRegresar(porSeguir, vista.nombre === 'lista', alRegresar);

  const progreso = useProgreso(vista.nombre === 'dia' ? vista.id : '');

  const planPorId = useMemo(
    () => new Map((catalogo.data ?? []).map((plan) => [plan.id, plan])),
    [catalogo.data],
  );

  // El plan ha podido irse mientras se escribía sobre él, desde otro teléfono. Se
  // abre igual: hay que poder ver lo escrito.
  const numero = vista.nombre === 'dia' ? (vista.numero ?? abierta?.diaActual ?? null) : null;
  if (vista.nombre === 'dia' && numero !== null) {
    // Se lee siempre lo que hay en el teléfono. La red solo cuenta si falta.
    const copia = abierta === null ? undefined : guardados.data?.get(abierta.planId);
    const faltaElPlan = abierta !== null && copia === undefined;
    const delDia = copia?.dias.find((d) => d.numero === numero) ?? null;
    const volver = (): void => setVista({ nombre: 'lista' });
    // Hasta el día por el que se va, y no más allá: el plan se abre leyéndolo.
    const irAlDia = (otro: number) => (): void =>
      setVista({ ...vista, numero: otro === abierta?.diaActual ? null : otro });

    // Abrir el día sin saber qué se escribió en él enseñaría el campo vacío, y
    // guardarlo borraría lo que había.
    const sinCargar = cargaFallida(guardados, progreso, ...(faltaElPlan ? [descarga] : []));
    if (sinCargar !== null) {
      return <PantallaConError titulo={t('planes.titulo')} carga={sinCargar} alVolver={volver} />;
    }

    // Tampoco antes de saberlo: el campo nacería vacío.
    if (guardados.isPending || progreso.isPending || (faltaElPlan && descarga.isPending)) {
      return (
        <PantallaBase
          titulo={t('planes.titulo')}
          mensajeCargando={t('comun.cargando')}
          alVolver={volver}
        />
      );
    }

    const leido = (progreso.data ?? []).find((d) => d.numero === numero) ?? null;

    return (
      <FormularioAbierto<FormularioDia, never>
        tipo="reading_progress"
        clave={claveDeDia(vista.id, numero)}
        esquema={esquemaFormularioDia}
        titulo={t('planes.titulo')}
        alVolver={volver}
      >
        {({ aMedias }) => (
          <PantallaDiaPlan
            numero={numero}
            totalDias={copia?.plan.dias ?? null}
            dia={delDia}
            leido={leido}
            leidos={abierta === null ? 0 : diasAtras(abierta, copia?.plan.dias ?? 0)}
            guardando={completar.isPending || reescribir.isPending}
            aMedias={aMedias}
            alVolver={volver}
            alLeer={alLeer}
            alAnterior={abierta !== null && numero > 1 ? irAlDia(numero - 1) : null}
            alSiguiente={
              abierta !== null && numero < abierta.diaActual ? irAlDia(numero + 1) : null
            }
            alMarcarLeido={async (reflexion) => {
              if (copia === undefined) return;
              await completar.mutateAsync({
                inscripcionId: vista.id,
                numero,
                totalDias: copia.plan.dias,
                reflexion,
              });
              // De vuelta en el camino, con el día ya andado. El siguiente está ahí, sin prisa.
              volver();
            }}
            alReescribir={async (reflexion) => {
              await reescribir.mutateAsync({ inscripcionId: vista.id, numero, reflexion });
            }}
          />
        )}
      </FormularioAbierto>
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
      dia:
        guardados.data
          ?.get(inscripcion.planId)
          ?.dias.find(({ numero: cual }) => cual === inscripcion.diaActual) ?? null,
      diasLeidos: leidos.data?.get(inscripcion.id) ?? 0,
    }),
  );

  return (
    <PantallaPlanes
      mios={entradas}
      catalogo={catalogo.data ?? null}
      {...(primerosDias.data === undefined ? {} : { primerosDias: primerosDias.data })}
      cargando={mios.isPending || guardados.isPending}
      bajando={descarga.isPending}
      sinCatalogo={cargaFallida(catalogo)}
      fallo={falloDeLoUltimo(
        [empezar, 'errores.cambio'],
        [repetir, 'errores.cambio'],
        [cambiarEstado, 'errores.cambio'],
      )}
      empezando={empezar.isPending || repetir.isPending}
      sitio={sitio}
      alEmpezar={(planId) => empezar.mutate(planId)}
      alRepetir={(id) =>
        repetir.mutate(id, {
          onSuccess: (nueva) => setVista({ nombre: 'dia', id: nueva.id, numero: null }),
        })
      }
      alAbrir={(id, dia) => {
        empezar.reset();
        repetir.reset();
        cambiarEstado.reset();
        const cual = deLaLista(id);
        // Uno terminado se relee desde el principio.
        const elegido = dia ?? (cual?.estado === 'completed' ? 1 : null);
        setVista({
          nombre: 'dia',
          id,
          numero: elegido === cual?.diaActual ? null : elegido,
        });
      }}
      alCambiarEstado={(inscripcionId, accion) => cambiarEstado.mutate({ inscripcionId, accion })}
    />
  );
}

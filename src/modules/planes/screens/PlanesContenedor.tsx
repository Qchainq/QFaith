// Contenedor de los planes de lectura.
//
// Junta las dos mitades del módulo: el catálogo, que es de todos, y el
// seguimiento, que es de cada uno. La pantalla no sabe que vienen de sitios
// distintos y no tiene por qué saberlo.
//
// Lo de un plan por dentro lo lleva `UnPlanContenedor`, y la lectura en grupo, el suyo. Aquí
// está la lista, crear uno, y por dónde se va y se vuelve.
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { elDiaDe, useAhora } from '@modules/agenda/hooks/useAhora';
import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { useAvisosDelFormulario } from '@modules/notificaciones/hooks/useAvisosDelFormulario';
import { recordatorioDeLectura } from '@modules/notificaciones/use-cases/recordatoriosDeLectura';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import type { PorSeguir } from '@shared/navigation/tipos';
import type { Referencia } from '@shared/services/contenido/referencia';

import type { InscripcionConPlan } from '../components/TarjetaDePlan';
import {
  useCambiarEstadoPlan,
  useCrearPlan,
  useDiasLeidos,
  useEmpezarPlan,
  useMisPlanes,
  usePlanesConRecorrido,
  usePlanesDisponibles,
  usePlanesGuardados,
  usePrimerosDias,
  useRepetirPlan,
  useTraerMisPlanes,
} from '../hooks/usePlanes';
import { leerClave } from '../models/clave';
import { escribirDestino } from '../models/loDelGrupo';
import { trasPararla, type Inscripcion } from '../models/plan';
import { esquemaFormularioPlan, type FormularioPlan } from '../use-cases/crearPlan';
import { LecturaEnGrupoContenedor } from './LecturaEnGrupoContenedor';
import { PantallaCrearPlan } from './PantallaCrearPlan';
import { PantallaPlanes } from './PantallaPlanes';
import { UnPlanContenedor, type DentroDelPlan } from './UnPlanContenedor';

type Vista =
  | { readonly nombre: 'lista' }
  | { readonly nombre: 'crear' }
  /** Uno de los que se siguen, y por dónde se va dentro de él. */
  | ({ readonly nombre: 'plan'; readonly id: string; readonly dentro: DentroDelPlan } & Regreso)
  /** «Leer en grupo». Lo lleva `LecturaEnGrupoContenedor`: aquí solo se abre y se cierra. */
  | ({ readonly nombre: 'grupo'; readonly destino: string } & Regreso);

/** Del plan se pasa a su grupo y del grupo al plan: se vuelve a donde se estaba, no a la lista. */
interface Regreso {
  readonly regreso?: Vista | undefined;
}

type VistaDeUnPlan = Extract<Vista, { nombre: 'plan' }>;

const LISTA: Vista = { nombre: 'lista' };
const porDentro = (id: string): VistaDeUnPlan => ({ nombre: 'plan', id, dentro: { que: 'plan' } });

export interface PropsPlanesContenedor {
  /** Lo que se quiere abrir al llegar (`leerClave`): un plan, algo a medias, o lo encontrado. */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  /** Abre un pasaje en la Biblia. Al cerrarlo se vuelve aquí, que sigue igual. */
  readonly alLeer?: (pasaje: Referencia, lectura?: string) => void;
  /** Para leer en grupo hay que estar en una iglesia. */
  readonly alIrALaIglesia?: () => void;
  /** La reunión que se ha apuntado para hablar de lo leído. */
  readonly alAbrirEnLaAgenda?: (apunteId: string, dia: string) => void;
}

export function PlanesContenedor({
  porSeguir,
  alRegresar,
  alLeer,
  alIrALaIglesia,
  alAbrirEnLaAgenda,
}: PropsPlanesContenedor = {}) {
  const { t, i18n } = useTranslation();
  const hoy = elDiaDe(useAhora());
  const [vista, setVista] = useState<Vista>(LISTA);
  const [sinGuardar, setSinGuardar] = useState(false);
  const sitio = useRef(0);

  const catalogo = usePlanesDisponibles(i18n.language);
  const mios = useMisPlanes();
  const leidos = useDiasLeidos();
  const conRecorrido = usePlanesConRecorrido(hoy);
  const empezar = useEmpezarPlan();
  const crear = useCrearPlan();
  const repetir = useRepetirPlan();
  const cambiarEstado = useCambiarEstadoPlan();
  const guardados = usePlanesGuardados();
  const descarga = useTraerMisPlanes();
  const { avisos, trasGuardar } = useAvisosDelFormulario();

  // Sin saber cuáles se siguen se pedirían de más.
  const sinEmpezar =
    mios.data === undefined
      ? []
      : (catalogo.data ?? [])
          .map(({ id }) => id)
          .filter((id) => !mios.data.some(({ planId }) => planId === id));
  const primerosDias = usePrimerosDias(sinEmpezar);

  const ir = (a: Vista): void => {
    // Lo que falló en la lista no puede esperar al volver.
    empezar.reset();
    repetir.reset();
    cambiarEstado.reset();
    setSinGuardar(false);
    setVista(a);
  };
  const deLaLista = (id: string) => (mios.data ?? []).find((i) => i.id === id) ?? null;
  const alDia = (id: string, numero: number | null): VistaDeUnPlan => ({
    nombre: 'plan',
    id,
    dentro: {
      que: 'dia',
      numero: numero === deLaLista(id)?.diaActual ? null : numero,
      desde: 'lista',
    },
  });

  // Hasta saber por dónde va cada plan no se sabe si ese día es el de ahora.
  usePorSeguir(
    mios.data === undefined ? undefined : porSeguir,
    (clave) => {
      const pedido = leerClave(clave);
      switch (pedido.que) {
        case 'crear':
          setVista({ nombre: 'crear' });
          return;
        case 'plan':
          setVista(porDentro(pedido.inscripcionId));
          return;
        case 'ajustar':
          setVista({ nombre: 'plan', id: pedido.inscripcionId, dentro: { que: 'ajustar' } });
          return;
        case 'dia':
          setVista(alDia(pedido.inscripcionId, pedido.numero));
          return;
        case 'grupo':
          setVista({ nombre: 'grupo', destino: pedido.destino });
      }
    },
    // De lo que solo se mira se pasa a lo que se pide. Lo que se escribe, no se quita de delante.
    { abierto: vista.nombre !== 'lista', sinGuardar },
  );
  useRegresar(porSeguir, vista.nombre === 'lista', alRegresar);

  const planPorId = useMemo(
    () => new Map((catalogo.data ?? []).map((plan) => [plan.id, plan])),
    [catalogo.data],
  );
  const recorridos = useMemo(
    () =>
      new Map(
        (conRecorrido.datos ?? []).map(({ inscripcion, recorrido }) => [inscripcion.id, recorrido]),
      ),
    [conRecorrido.datos],
  );

  const alVolver = (): void => ir('regreso' in vista ? (vista.regreso ?? LISTA) : LISTA);

  if (vista.nombre === 'grupo') {
    return (
      <LecturaEnGrupoContenedor
        key={vista.destino}
        destino={vista.destino}
        alVolver={alVolver}
        alAbrirPlan={(id, numero, destino) =>
          ir({
            ...(numero === undefined ? porDentro(id) : alDia(id, numero)),
            regreso:
              destino === vista.destino ? vista : { nombre: 'grupo', destino, regreso: vista },
          })
        }
        alTocar={setSinGuardar}
        alIrALaIglesia={alIrALaIglesia}
        alAbrirEnLaAgenda={alAbrirEnLaAgenda}
      />
    );
  }

  if (vista.nombre === 'crear') {
    return (
      <FormularioAbierto<FormularioPlan, Inscripcion>
        tipo="user_reading_plans"
        clave={CLAVE_NUEVO}
        esquema={esquemaFormularioPlan}
        titulo={t('planes.propio.crear.que')}
        forma="clara"
        alVolver={alVolver}
        alTocar={setSinGuardar}
      >
        {({ aMedias }) => (
          <PantallaCrearPlan
            hoy={hoy}
            aMedias={aMedias}
            avisos={avisos}
            alEmpezar={async (plan) => {
              const { id } = await crear.mutateAsync(plan);
              await trasGuardar(
                plan.aviso === null
                  ? undefined
                  : recordatorioDeLectura({
                      inscripcionId: id,
                      hora: plan.aviso,
                      dias: plan.dias,
                      desde: plan.empieza > hoy ? plan.empieza : null,
                      descansos: [],
                    }),
              );
              ir(porDentro(id));
            }}
            alVolver={alVolver}
          />
        )}
      </FormularioAbierto>
    );
  }

  if (vista.nombre === 'plan') {
    const { id } = vista;
    return (
      <UnPlanContenedor
        // Lo que se deja abierto dentro de uno es de ese.
        key={id}
        id={id}
        dentro={vista.dentro}
        alIr={(dentro) => ir({ ...vista, dentro })}
        alVolver={alVolver}
        alCrearOtro={() => ir({ nombre: 'crear' })}
        alAbrirPlan={(otro) => ir(porDentro(otro))}
        alAbrirGrupo={(grupoId) =>
          ir({
            nombre: 'grupo',
            destino: escribirDestino({ que: 'lectura', id: grupoId }),
            regreso: vista,
          })
        }
        alTocar={setSinGuardar}
        alLeer={alLeer}
      />
    );
  }

  // Los días leídos también: sin ellos se diría «0 días leídos» a quien lleva veinte.
  const sinCargar = cargaFallida(mios, leidos);
  if (sinCargar !== null) {
    return <PantallaConError titulo={t('planes.titulo')} carga={sinCargar} />;
  }

  const entradas: readonly InscripcionConPlan[] = (mios.data ?? []).map(
    (inscripcion, _i, todas) => {
      const recorrido = recorridos.get(inscripcion.id);
      return {
        inscripcion,
        ...trasPararla(inscripcion, todas, {
          diasLeidos: leidos.data?.get(inscripcion.id) ?? 0,
          // De un plan retirado ya no queda nada que leer.
          quedanDias: guardados.data?.get(inscripcion.planId)?.dias.length !== 0,
        }),
        // El catálogo es el del idioma de ahora, y hace falta red para verlo. Un plan
        // recién empezado, en cambio, aún puede no haber terminado de bajar.
        plan:
          guardados.data?.get(inscripcion.planId)?.plan ??
          planPorId.get(inscripcion.planId) ??
          null,
        dia:
          guardados.data
            ?.get(inscripcion.planId)
            ?.dias.find(({ numero: cual }) => cual === inscripcion.diaActual) ?? null,
        diasLeidos: leidos.data?.get(inscripcion.id) ?? 0,
        cuando: recorrido?.calendario[0]?.dia ?? null,
        leidas: recorrido?.leidas,
      };
    },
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
      hoy={hoy}
      alCrear={() => ir({ nombre: 'crear' })}
      alLeerEnGrupo={() => ir({ nombre: 'grupo', destino: '' })}
      alEmpezar={(planId) => empezar.mutate(planId)}
      alRepetir={(id) =>
        repetir.mutate(id, { onSuccess: (nueva) => setVista(alDia(nueva.id, null)) })
      }
      alAbrir={(id, dia) => ir(alDia(id, dia ?? null))}
      alVerPlan={(id) => ir(porDentro(id))}
      alCambiarEstado={(inscripcionId, accion) => cambiarEstado.mutate({ inscripcionId, accion })}
    />
  );
}

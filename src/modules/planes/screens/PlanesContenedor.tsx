// Contenedor de los planes de lectura.
//
// Junta las dos mitades del módulo: los planes que hay, que son de todos, y el seguimiento, que es
// de cada uno. Las pantallas no saben que vienen de sitios distintos y no tienen por qué saberlo.
//
// Lo de un plan por dentro lo lleva `UnPlanContenedor`, y la lectura en grupo, el suyo. Aquí
// están la portada, encontrar uno, crear uno, y por dónde se va y se vuelve.
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { elDiaDe, useAhora } from '@modules/agenda/hooks/useAhora';
import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { useAvisosDelFormulario } from '@modules/notificaciones/hooks/useAvisosDelFormulario';
import { recordatorioDeLectura } from '@modules/notificaciones/use-cases/recordatoriosDeLectura';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida, falloDeLoUltimo, useIntento } from '@shared/errores/fallos';
import type { PorSeguir } from '@shared/navigation/tipos';
import { compartirTexto } from '@shared/services/compartir/texto';
import type { Referencia } from '@shared/services/contenido/referencia';

import type { YaConocido } from '../components/descubrir/FilasDePlanes';
import type { InscripcionConPlan } from '../components/TarjetaDePlan';
import {
  guiaDe,
  idDePlanDeLaCasa,
  numeroDePlan,
  planesDeLaCasa,
} from '../contenido/planesDeLaCasa';
import {
  useCambiarEstadoPlan,
  useCrearPlan,
  useDiasDelPlan,
  useDiasLeidos,
  useEmpezarPlan,
  useMisPlanes,
  usePlanesConRecorrido,
  usePlanesDisponibles,
  usePlanesGuardados,
  useRepetirPlan,
  useTraerMisPlanes,
} from '../hooks/usePlanes';
import { usePorDondeVan } from '../hooks/usePorDondeVan';
import { useLecturasDelGrupo } from '../hooks/useLecturaEnGrupo';
import { leerClave } from '../models/clave';
import { entreQuienes, type Coleccion } from '../models/guia';
import { escribirDestino } from '../models/loDelGrupo';
import { fichaEnFrase, tituloDePlan } from '../models/nombreDeLectura';
import { claveDeDia, estaViva, trasPararla, type Inscripcion, type Plan } from '../models/plan';
import { esquemaFormularioPlan, type FormularioPlan } from '../use-cases/crearPlan';
import { SIN_FILTRO, type FiltroDePlanes } from '../use-cases/elegirPlan';
import { LecturaEnGrupoContenedor } from './LecturaEnGrupoContenedor';
import { PantallaCrearPlan } from './PantallaCrearPlan';
import { PantallaEncontrarPlan, sinLaUltima, type Contestado } from './PantallaEncontrarPlan';
import { PantallaExplorarPlanes } from './PantallaExplorarPlanes';
import { PantallaFichaDePlan } from './PantallaFichaDePlan';
import { PantallaPlanes } from './PantallaPlanes';
import { UnPlanContenedor, type DentroDelPlan, type FueraDelPlan } from './UnPlanContenedor';

type Vista =
  | { readonly nombre: 'lista' }
  | { readonly nombre: 'crear' }
  /** Los de una colección o, con `null`, todos con sus filtros. */
  | ({
      readonly nombre: 'explorar';
      readonly coleccion: Coleccion | null;
      readonly filtro: FiltroDePlanes;
    } & Regreso)
  /** «Encuentra el tuyo». Lo contestado vive aquí y en ningún otro sitio. */
  | { readonly nombre: 'encontrar'; readonly contestado: Contestado }
  /** Uno antes de empezarlo, por su `Plan.id`. */
  | ({ readonly nombre: 'ficha'; readonly planId: string } & Regreso)
  /** Uno de los que se siguen, y por dónde se va dentro de él. */
  | ({
      readonly nombre: 'plan';
      readonly id: string;
      readonly dentro: DentroDelPlan;
      /** Cambia al volver a pedirlo desde fuera: se enseña de nuevo, y desde arriba. */
      readonly vez?: number;
    } & Regreso)
  /** «Leer juntos». Lo lleva `LecturaEnGrupoContenedor`: aquí solo se abre y se cierra. */
  | ({ readonly nombre: 'grupo'; readonly destino: string } & Regreso);

/** Del plan se pasa a su grupo y del grupo al plan: se vuelve a donde se estaba, no a la lista. */
interface Regreso {
  readonly regreso?: Vista | undefined;
}

type VistaDeUnPlan = Extract<Vista, { nombre: 'plan' }>;

const LISTA: Vista = { nombre: 'lista' };
const porDentro = (id: string): VistaDeUnPlan => ({ nombre: 'plan', id, dentro: { que: 'plan' } });

export interface PropsPlanesContenedor extends FueraDelPlan {
  /** Lo que se quiere abrir al llegar (`leerClave`): un plan, algo a medias, o lo encontrado. */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  /** Abre un pasaje en la Biblia. Al cerrarlo se vuelve aquí, que sigue igual. */
  readonly alLeer?: (pasaje: Referencia, lectura?: string) => void;
  /** Para leer con su gente hay que estar en ella. */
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
  ...fuera
}: PropsPlanesContenedor = {}) {
  const { t, i18n } = useTranslation();
  const hoy = elDiaDe(useAhora());
  const [vista, setVista] = useState<Vista>(LISTA);
  const [sinGuardar, setSinGuardar] = useState(false);
  const sitio = useRef(0);
  const sitioDeExplorar = useRef(0);

  const catalogo = usePlanesDisponibles(i18n.language);
  const mios = useMisPlanes();
  const leidos = useDiasLeidos();
  const conRecorrido = usePlanesConRecorrido(hoy);
  const { porDondeVan } = usePorDondeVan(conRecorrido.datos);
  const crear = useCrearPlan();
  const repetir = useRepetirPlan();
  const cambiarEstado = useCambiarEstadoPlan();
  const guardados = usePlanesGuardados();
  const descarga = useTraerMisPlanes();
  const { avisos, trasGuardar } = useAvisosDelFormulario();
  // Solo si alguno es de un grupo: a los demás no les hace falta preguntar nada.
  const lecturas = useLecturasDelGrupo(
    (mios.data ?? []).some(({ propio }) => (propio?.grupo ?? null) !== null),
  ).datos?.lecturas;

  const ir = (a: Vista): void => {
    // Lo que falló en la lista no puede esperar al volver.
    repetir.reset();
    cambiarEstado.reset();
    setSinGuardar(false);
    setVista(a);
  };
  const alDia = (id: string, numero: number, desde: 'lista' | 'plan' = 'lista'): VistaDeUnPlan => ({
    nombre: 'plan',
    id,
    dentro: { que: 'dia', numero, desde },
  });

  usePorSeguir(
    porSeguir,
    (clave) => {
      const pedido = leerClave(clave);
      switch (pedido.que) {
        case 'crear':
          setVista({ nombre: 'crear' });
          return;
        case 'plan':
          setVista((antes) => ({
            ...porDentro(pedido.inscripcionId),
            // Al acabar en la Biblia se vuelve al que ya estaba abierto: arriba dice cuál es la
            // siguiente, y cerrarlo lleva a donde llevaba.
            ...(antes.nombre === 'plan' && antes.id === pedido.inscripcionId
              ? { vez: (antes.vez ?? 0) + 1, regreso: antes.regreso }
              : {}),
          }));
          return;
        case 'ajustar':
          setVista({ nombre: 'plan', id: pedido.inscripcionId, dentro: { que: 'ajustar' } });
          return;
        case 'dia':
          setVista(alDia(pedido.inscripcionId, pedido.numero));
          return;
        case 'ficha':
          setVista({ nombre: 'ficha', planId: idDePlanDeLaCasa(pedido.numero, i18n.language) });
          return;
        case 'grupo':
          setVista({ nombre: 'grupo', destino: pedido.destino });
      }
    },
    // De lo que solo se mira se pasa a lo que se pide. Lo que se escribe, no se quita de delante.
    {
      abierto: vista.nombre !== 'lista',
      sinGuardar,
      // De la Biblia se vuelve al día que se estaba haciendo: sigue ahí, con lo escrito.
      yaEsta: (clave) =>
        vista.nombre === 'plan' &&
        vista.dentro.que === 'dia' &&
        clave === claveDeDia(vista.id, vista.dentro.numero),
    },
  );
  useRegresar(porSeguir, vista.nombre === 'lista', alRegresar);

  const deLaCasa = planesDeLaCasa(i18n.language);
  const deOtros = useMemo(() => catalogo.filter(({ guia }) => guia === undefined), [catalogo]);
  const planPorId = useMemo(() => new Map(catalogo.map((plan) => [plan.id, plan])), [catalogo]);
  const recorridos = useMemo(
    () =>
      new Map(
        (conRecorrido.datos ?? []).map(({ inscripcion, recorrido }) => [inscripcion.id, recorrido]),
      ),
    [conRecorrido.datos],
  );

  const grupos = useMemo(
    () =>
      new Map(
        (lecturas ?? []).flatMap(({ id, alcance, grupo, iglesia }): [string, string][] => {
          // A una con invitación no se le puede poner el nombre de nadie.
          const nombre = alcance === 'group' ? grupo : alcance === 'church' ? iglesia : null;
          return nombre === null ? [] : [[id, nombre]];
        }),
      ),
    [lecturas],
  );

  const conocidos = useMemo(() => {
    const ya = new Map<string, YaConocido>();
    for (const inscripcion of mios.data ?? []) {
      const planId = fichaDe(inscripcion, i18n.language);
      if (estaViva(inscripcion)) ya.set(planId, 'sigue');
      else if (inscripcion.estado === 'completed' && !ya.has(planId)) ya.set(planId, 'termino');
    }
    return ya;
  }, [mios.data, i18n.language]);

  const alVolver = (): void => ir('regreso' in vista ? (vista.regreso ?? LISTA) : LISTA);
  /** Se abre desde arriba: lo que se bajó en otra búsqueda no es de esta. */
  const alExplorar = (coleccion: Coleccion | null, filtro: FiltroDePlanes = SIN_FILTRO): void => {
    sitioDeExplorar.current = 0;
    ir({ nombre: 'explorar', coleccion, filtro });
  };
  const alVerFicha = (planId: string): void => ir({ nombre: 'ficha', planId, regreso: vista });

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

  if (vista.nombre === 'encontrar') {
    return (
      <PantallaEncontrarPlan
        planes={deLaCasa}
        conocidos={conocidos}
        contestado={vista.contestado}
        alContestar={(contestado) => ir({ nombre: 'encontrar', contestado })}
        alAbrir={alVerFicha}
        alVerTodos={() => alExplorar(null)}
        // De una en una, también hacia atrás.
        alVolver={() => {
          const antes = sinLaUltima(vista.contestado);
          ir(antes === null ? LISTA : { nombre: 'encontrar', contestado: antes });
        }}
      />
    );
  }

  if (vista.nombre === 'explorar') {
    return (
      <PantallaExplorarPlanes
        planes={deLaCasa}
        coleccion={vista.coleccion}
        filtro={vista.filtro}
        conocidos={conocidos}
        sitio={sitioDeExplorar}
        alFiltrar={(filtro) => setVista({ ...vista, filtro })}
        alAbrir={alVerFicha}
        alVolver={alVolver}
      />
    );
  }

  // Si se cambia de idioma con una ficha abierta, es la misma en el otro.
  const numeroDeLaFicha = vista.nombre === 'ficha' ? numeroDePlan(vista.planId) : null;
  const planDeLaFicha =
    vista.nombre !== 'ficha'
      ? undefined
      : planPorId.get(
          numeroDeLaFicha === null
            ? vista.planId
            : idDePlanDeLaCasa(numeroDeLaFicha, i18n.language),
        );
  if (vista.nombre === 'ficha' && planDeLaFicha !== undefined) {
    return (
      <Ficha
        key={planDeLaFicha.id}
        plan={planDeLaFicha}
        mios={mios.data ?? []}
        hoy={hoy}
        alEmpezado={(id) => ir({ ...alDia(id, 1, 'plan'), regreso: LISTA })}
        alSeguir={({ id, estado, diaActual }) =>
          ir({
            ...(estado === 'active' ? alDia(id, diaActual, 'plan') : porDentro(id)),
            regreso: vista,
          })
        }
        alHacerloEnGrupo={
          numeroDeLaFicha === null
            ? undefined
            : () =>
                ir({
                  nombre: 'grupo',
                  destino: escribirDestino({
                    que: 'proponer',
                    grupoId: null,
                    guia: numeroDeLaFicha,
                    ...(entreQuienes(planDeLaFicha.guia?.para ?? []) === null
                      ? {}
                      : { sinIglesia: true }),
                  }),
                  regreso: vista,
                })
        }
        alVolver={alVolver}
      />
    );
  }

  if (vista.nombre === 'plan') {
    const { id } = vista;
    return (
      <UnPlanContenedor
        {...fuera}
        // Lo que se deja abierto dentro de uno es de ese.
        key={`${id}/${vista.vez ?? 0}`}
        id={id}
        dentro={vista.dentro}
        alIr={(dentro) => ir({ ...vista, dentro })}
        alVolver={alVolver}
        alCrearOtro={() => ir({ nombre: 'crear' })}
        alVerPlanes={() => alExplorar(null)}
        alAbrirFicha={alVerFicha}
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
        va: porDondeVan.get(claveDeDia(inscripcion.id, inscripcion.diaActual)) ?? null,
        diasLeidos: leidos.data?.get(inscripcion.id) ?? 0,
        cuando: recorrido?.calendario[0]?.dia ?? null,
        leidas: recorrido?.leidas,
      };
    },
  );

  return (
    <PantallaPlanes
      mios={entradas}
      deLaCasa={deLaCasa}
      deOtros={deOtros}
      conocidos={conocidos}
      cargando={mios.isPending || guardados.isPending}
      bajando={descarga.isPending}
      fallo={falloDeLoUltimo([repetir, 'errores.cambio'], [cambiarEstado, 'errores.cambio'])}
      empezando={repetir.isPending}
      sitio={sitio}
      hoy={hoy}
      grupos={grupos}
      alCrear={() => ir({ nombre: 'crear' })}
      alLeerEnGrupo={() => ir({ nombre: 'grupo', destino: '' })}
      alEncontrar={() => ir({ nombre: 'encontrar', contestado: {} })}
      alElegirTiempo={(minutos) => alExplorar(null, { ...SIN_FILTRO, minutos })}
      alAbrirColeccion={(coleccion) => alExplorar(coleccion)}
      alVerTodos={() => alExplorar(null)}
      alAbrirPlan={alVerFicha}
      alRepetir={(id) =>
        repetir.mutate(id, { onSuccess: (nueva) => setVista(alDia(nueva.id, nueva.diaActual)) })
      }
      alLeer={(id, dia) => {
        const clave = claveDeDia(id, dia);
        const va = porDondeVan.get(clave);
        if (va === undefined || alLeer === undefined) ir(alDia(id, dia));
        else alLeer(va.pasaje, clave);
      }}
      alAbrir={(id, dia) => ir(alDia(id, dia))}
      alVerPlan={(id) => ir(porDentro(id))}
      alCambiarEstado={(inscripcionId, accion) => cambiarEstado.mutate({ inscripcionId, accion })}
    />
  );
}

/** La ficha del plan que se sigue, en el idioma de ahora. */
const fichaDe = (inscripcion: Inscripcion, idioma: string): string => {
  const guia = guiaDe(inscripcion);
  return guia === null ? inscripcion.planId : idDePlanDeLaCasa(guia, idioma);
};

/** Un plan antes de empezarlo, y empezarlo. */
function Ficha({
  plan,
  mios,
  hoy,
  alEmpezado,
  alSeguir,
  alHacerloEnGrupo,
  alVolver,
}: {
  readonly plan: Plan;
  readonly mios: readonly Inscripcion[];
  readonly hoy: string;
  /** Empezado, o empezado otra vez: su primer día. */
  readonly alEmpezado: (inscripcionId: string) => void;
  readonly alSeguir: (inscripcion: Inscripcion) => void;
  readonly alHacerloEnGrupo: (() => void) | undefined;
  readonly alVolver: () => void;
}) {
  const { t, i18n } = useTranslation();
  const dias = useDiasDelPlan(plan.id, i18n.language);
  const empezar = useEmpezarPlan();
  const repetir = useRepetirPlan();
  const { avisos, trasGuardar } = useAvisosDelFormulario();
  const compartir = useIntento();

  const suyas = mios.filter((una) => fichaDe(una, i18n.language) === plan.id);
  const suya =
    suyas.find(estaViva) ??
    suyas.find(({ estado }) => estado === 'completed') ??
    suyas.find(({ estado }) => estado === 'abandoned') ??
    null;

  return (
    <PantallaFichaDePlan
      plan={plan}
      dias={dias ?? []}
      suya={suya}
      avisos={avisos}
      ocupado={empezar.isPending || repetir.isPending}
      fallo={
        falloDeLoUltimo([empezar, 'errores.cambio'], [repetir, 'errores.cambio']) ?? compartir.error
      }
      alEmpezar={(ajustes, pedido) =>
        empezar.mutate(
          { planId: plan.id, hoy, ajustes },
          {
            onSuccess: async ({ id }) => {
              await trasGuardar(pedido);
              alEmpezado(id);
            },
          },
        )
      }
      alSeguir={alSeguir}
      alRepetir={({ id }) => repetir.mutate(id, { onSuccess: (nueva) => alEmpezado(nueva.id) })}
      alHacerloEnGrupo={alHacerloEnGrupo}
      alRecomendar={() =>
        void compartir.intentar(
          () =>
            compartirTexto(
              t('planes.ficha.mensaje', {
                titulo: tituloDePlan(plan.titulo),
                ficha: fichaEnFrase(t, plan),
                descripcion: plan.descripcion,
              }),
            ),
          'planes.ficha.sinCompartir',
        )
      }
      alVolver={alVolver}
    />
  );
}

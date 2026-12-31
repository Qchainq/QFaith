// Un plan de los que se siguen, con todo lo que hay dentro: sus lecturas, cambiarlo y lo que se
// hace al terminarlo. Conecta las pantallas puras con los hooks.
//
// Lo mismo para uno a medida que para uno del catálogo. Por fuera son iguales: una lista de
// lecturas numeradas y por cuál se va.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { elDiaDe, useAhora } from '@modules/agenda/hooks/useAhora';
import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { useRecuerdo } from '@modules/memorial/hooks/useMemorial';
import { MemorialContenedor } from '@modules/memorial/screens/MemorialContenedor';
import { useAvisosDelFormulario } from '@modules/notificaciones/hooks/useAvisosDelFormulario';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import type { Referencia } from '@shared/services/contenido/referencia';
import { ProveedorTono } from '@shared/theme/ProveedorTema';

import { HoyElGrupoLee } from '../components/HoyElGrupoLee';
import { useAlternarLectura } from '../hooks/useAlternarLectura';
import { useSalirYBorrarElPlan } from '../hooks/useLecturaEnGrupo';
import {
  useAjustarPlan,
  useAnotarRecuerdoDelPlan,
  useBorrarPlan,
  useBuscarDia,
  useBuscarPlan,
  useCambiarEstadoPlan,
  useCambiarRitmo,
  useCompletarDia,
  useDejarAtras,
  useDesmarcarDia,
  useMarcarPasaje,
  useMisPlanes,
  usePlanesGuardados,
  usePlanPorDentro,
  useReescribirReflexion,
  useRepetirPlan,
  useSaltarALectura,
  useTraerMisPlanes,
  type PlanPorDentro,
} from '../hooks/usePlanes';
import { claveDeAjustes, inscripcionDeAjustes } from '../models/clave';
import {
  claveDeDia,
  diasLeidos,
  esquemaFormularioDia,
  trasPararla,
  type DiaCompletado,
  type FormularioDia,
  type Inscripcion,
} from '../models/plan';
import { esquemaFormularioAjustes, type FormularioAjustes } from '../use-cases/ajustarPlan';
import { miPlanDe } from '../use-cases/lecturaEnGrupo';
import { porDondeVa } from '../use-cases/porDondeVa';
import { alTerminar } from '../use-cases/recorrido';
import { PantallaAjustarPlan } from './PantallaAjustarPlan';
import { PantallaDiaPlan } from './PantallaDiaPlan';
import { PantallaLecturas, type ComoSeMiraban } from './PantallaLecturas';
import { PantallaPlanTerminado } from './PantallaPlanTerminado';
import { PantallaUnPlan } from './PantallaUnPlan';

/** Dónde se está dentro de un plan. */
export type DentroDelPlan =
  | { readonly que: 'plan' }
  | {
      readonly que: 'dia';
      /** Fijo desde que se abre: leerlo hace avanzar el plan, y lo escrito sigue siendo de este. */
      readonly numero: number;
      /** Desde dónde se abrió, que es a donde se vuelve. */
      readonly desde: 'lista' | 'plan' | 'todas';
    }
  | { readonly que: 'todas' }
  | { readonly que: 'ajustar' }
  | { readonly que: 'recordar' };

export interface PropsUnPlanContenedor {
  readonly id: string;
  readonly dentro: DentroDelPlan;
  readonly alIr: (dentro: DentroDelPlan) => void;
  /** A la lista. */
  readonly alVolver: () => void;
  readonly alCrearOtro: () => void;
  /** Otro plan por dentro: la vuelta que se acaba de empezar. */
  readonly alAbrirPlan: (id: string) => void;
  /** La lectura en grupo de la que viene este plan. */
  readonly alAbrirGrupo: (grupoId: string) => void;
  /** Cada vez que cambia si hay algo sin guardar. */
  readonly alTocar: (sinGuardar: boolean) => void;
  /** Abre la Biblia. Con la lectura, al final de sus capítulos se sigue o se acaba. */
  readonly alLeer?: ((pasaje: Referencia, lectura?: string) => void) | undefined;
}

export function UnPlanContenedor(props: PropsUnPlanContenedor) {
  const { id, dentro, alIr, alVolver, alTocar, alLeer } = props;
  const { t } = useTranslation();
  const hoy = elDiaDe(useAhora());
  const [como, setComo] = useState<ComoSeMiraban>({ manera: 'porLibro' });
  const sitios = { plan: useRef(0), fin: useRef(0), todas: useRef(0) };

  const mios = useMisPlanes();
  const guardados = usePlanesGuardados();
  const descarga = useTraerMisPlanes();
  const { datos: plan, cargando, sinCargar } = usePlanPorDentro(id, hoy);

  const alternar = useAlternarLectura();
  const cambiarEstado = useCambiarEstadoPlan();
  const repetir = useRepetirPlan();
  const borrar = useBorrarPlan();
  const salirYBorrar = useSalirYBorrarElPlan();
  const anotarRecuerdo = useAnotarRecuerdoDelPlan();

  const inscripcion = (mios.data ?? []).find((una) => una.id === id) ?? null;
  const recuerdo = useRecuerdo(inscripcion?.recuerdo ?? null);
  const grupo = inscripcion?.propio?.grupo ?? null;
  // De una vuelta anterior no: borrarla no quita nada del grupo, que se lee con la de ahora.
  const delGrupo = grupo !== null && miPlanDe(mios.data ?? [], grupo.id)?.id === id;
  const alPlan = (): void => alIr({ que: 'plan' });
  /** Leída: se enseña desde arriba, que es donde dice cuál es la siguiente. */
  const alAcabar = (): void => {
    sitios.plan.current = 0;
    sitios.fin.current = 0;
    alPlan();
  };
  const titulo = plan?.plan.titulo ?? t('planes.titulo');

  // El plan ha podido irse mientras se escribía sobre él, desde otro teléfono. Se
  // abre igual: hay que poder ver lo escrito.
  // Se lee siempre lo que hay en el teléfono. La red solo cuenta si falta.
  const faltaElPlan =
    inscripcion !== null &&
    !(inscripcion.esPropio && inscripcion.ilegible) &&
    guardados.data !== undefined &&
    !guardados.data.has(inscripcion.planId);

  const fallida = sinCargar ?? (faltaElPlan ? cargaFallida(descarga) : null);
  if (fallida !== null) {
    return <PantallaConError titulo={titulo} carga={fallida} alVolver={alVolver} />;
  }
  if (cargando || (faltaElPlan && descarga.isPending)) {
    return (
      <PantallaBase titulo={titulo} mensajeCargando={t('comun.cargando')} alVolver={alVolver} />
    );
  }

  // De uno que no se abre no se sabe qué día es: se dice eso, y no que el día no está.
  const seAbre = plan !== null || inscripcion?.ilegible !== true;
  if (dentro.que === 'dia' && seAbre) {
    const { numero } = dentro;
    return (
      <UnDia
        id={id}
        numero={numero}
        inscripcion={inscripcion}
        plan={plan ?? null}
        alTocar={alTocar}
        alLeer={
          alLeer === undefined ? undefined : (pasaje) => alLeer(pasaje, claveDeDia(id, numero))
        }
        alVolver={() => (dentro.desde === 'lista' ? alVolver() : alIr({ que: dentro.desde }))}
        alIrA={(otro) => alIr({ ...dentro, numero: otro })}
        // De uno retirado del que no hay copia no queda nada que enseñar por dentro.
        alAcabar={plan === null || plan === undefined ? alVolver : alAcabar}
      />
    );
  }

  if (plan === null || plan === undefined || inscripcion === null) {
    return (
      <PantallaBase titulo={titulo} alVolver={alVolver}>
        <EstadoVacio
          icono="planes"
          tinte="oliva"
          mensaje={t(
            inscripcion === null
              ? 'planes.propio.tarjeta.noEsta'
              : inscripcion.ilegible
                ? 'planes.propio.tarjeta.ilegible'
                : 'planes.sinBajar',
          )}
        />
      </PantallaBase>
    );
  }

  if (dentro.que === 'ajustar') {
    return (
      <Ajustar
        plan={plan}
        hoy={hoy}
        grupoId={delGrupo ? grupo.id : null}
        alTocar={alTocar}
        alVolver={alPlan}
        alBorrado={alVolver}
      />
    );
  }

  const abrir = (desde: 'plan' | 'todas') => (cual: number) => {
    alternar.reset();
    alIr({ que: 'dia', numero: cual, desde });
  };
  const verTodas = (): void => alIr({ que: 'todas' });
  /** En la Biblia, por donde se vaya. La que lleva más que leer se abre aquí. */
  const leer = (cual: number): void => {
    const dia = plan.dias.find((uno) => uno.numero === cual);
    const { hechos = [] } = plan.delUsuario.find((uno) => uno.numero === cual) ?? {};
    const va = dia === undefined ? null : porDondeVa(dia, hechos);
    alternar.reset();
    if (va === null || alLeer === undefined) abrir('plan')(cual);
    else alLeer(va.pasaje, claveDeDia(id, cual));
  };

  if (dentro.que === 'todas') {
    return (
      <PantallaLecturas
        plan={plan}
        hoy={hoy}
        como={como}
        alMirar={setComo}
        sitio={sitios.todas}
        alAbrir={abrir('todas')}
        alVolver={alPlan}
      />
    );
  }

  const { sePuedeRepetir, reemplazada } = trasPararla(inscripcion, mios.data ?? [], {
    diasLeidos: diasLeidos(plan.delUsuario),
    quedanDias: plan.dias.length > 0,
  });
  const ocupado = [alternar, cambiarEstado, repetir, borrar, salirYBorrar].some(
    ({ isPending }) => isPending,
  );
  const fallo = falloDeLoUltimo(
    [alternar, 'errores.cambio'],
    [cambiarEstado, 'errores.cambio'],
    [repetir, 'errores.cambio'],
    [borrar, 'errores.eliminar'],
    [salirYBorrar, 'errores.eliminar'],
  );
  const alBorrar = (saliendo: boolean): void => {
    if (saliendo && grupo !== null) {
      salirYBorrar.mutate({ inscripcionId: id, lecturaId: grupo.id }, { onSuccess: alVolver });
    } else borrar.mutate(id, { onSuccess: alVolver });
  };

  if (inscripcion.estado === 'completed') {
    const { hasta } = alTerminar(plan.delUsuario);
    if (dentro.que === 'recordar') {
      return (
        <ProveedorTono tono="dorado">
          <MemorialContenedor
            borradorInicial={
              recuerdo ?? {
                planId: id,
                titulo: t('planes.propio.fin.recuerdo', { plan: plan.plan.titulo }),
                relato: '',
                personas: [],
                ocurrioEl: hasta,
              }
            }
            alTocar={alTocar}
            alRegresar={alPlan}
            alGuardado={async (guardado) => {
              // Ya está a salvo. Si esto no se anota, lo peor es que se vuelva a ofrecer
              // guardarlo; decir que ha fallado haría guardarlo dos veces.
              await anotarRecuerdo
                .mutateAsync({ inscripcionId: id, recuerdo: guardado })
                .catch(() => undefined);
            }}
          />
        </ProveedorTono>
      );
    }
    return (
      <PantallaPlanTerminado
        plan={plan}
        sePuedeRepetir={sePuedeRepetir}
        guardado={recuerdo !== null}
        ocupado={ocupado}
        fallo={fallo}
        // El suyo: al marcar la última con el plan bajado, esto se abre por arriba.
        sitio={sitios.fin}
        alAbrir={abrir('plan')}
        alVerTodas={verTodas}
        alGuardarEnMemorial={() => alIr({ que: 'recordar' })}
        alRepetir={() => repetir.mutate(id, { onSuccess: (nueva) => props.alAbrirPlan(nueva.id) })}
        alCrearOtro={props.alCrearOtro}
        delGrupo={delGrupo}
        alBorrar={alBorrar}
        alVolver={alVolver}
      />
    );
  }

  return (
    <PantallaUnPlan
      plan={plan}
      hoy={hoy}
      reemplazada={reemplazada}
      delGrupo={
        grupo === null ? null : (
          <HoyElGrupoLee
            plan={plan}
            grupo={grupo}
            hoy={hoy}
            alAbrirGrupo={() => props.alAbrirGrupo(grupo.id)}
          />
        )
      }
      ocupado={ocupado}
      fallo={fallo}
      sitio={sitios.plan}
      alLeer={leer}
      alAbrir={abrir('plan')}
      alMarcar={(cual) => alternar.mutate({ clave: claveDeDia(id, cual), leida: false })}
      alDeshacer={(cual) => alternar.mutate({ clave: claveDeDia(id, cual), leida: true })}
      alRetomar={() => cambiarEstado.mutate({ inscripcionId: id, accion: 'retomar' })}
      alVerTodas={verTodas}
      alAjustar={() => alIr({ que: 'ajustar' })}
      alBorrar={() => alBorrar(false)}
      alVolver={alVolver}
    />
  );
}

const NINGUNA: ReadonlySet<number> = new Set();

/** Una lectura, con lo que se escribe en ella. */
function UnDia({
  id,
  numero,
  inscripcion,
  plan,
  alTocar,
  alLeer,
  alVolver,
  alIrA,
  alAcabar,
}: {
  readonly id: string;
  readonly numero: number;
  readonly inscripcion: Inscripcion | null;
  /** `null` si el plan ya no está. */
  readonly plan: PlanPorDentro | null;
  readonly alTocar: (sinGuardar: boolean) => void;
  readonly alLeer: ((pasaje: Referencia) => void) | undefined;
  readonly alVolver: () => void;
  readonly alIrA: (numero: number) => void;
  /** Leída: al plan, que enseña cuál es la siguiente. */
  readonly alAcabar: () => void;
}) {
  const { t } = useTranslation();
  const buscarDia = useBuscarDia();
  const completar = useCompletarDia();
  const dejarAtras = useDejarAtras();
  const reescribir = useReescribirReflexion();
  const marcarPasaje = useMarcarPasaje();
  const desmarcar = useDesmarcarDia();
  const saltar = useSaltarALectura();

  const total = plan?.plan.dias ?? null;
  const dia = plan?.dias.find((uno) => uno.numero === numero) ?? null;
  const ahora = inscripcion?.diaActual ?? null;
  // De una vuelta anterior solo se relee: el plan va por la nueva.
  const viva = inscripcion?.estado === 'active' || inscripcion?.estado === 'paused';
  /** Lo que hay apuntado ahora mismo: lo que se marca aquí, o desde la Biblia. */
  const vivo = plan?.delUsuario.find((uno) => uno.numero === numero);

  // El día por el que iba ya no está. Sin una salida, el plan no acabaría nunca.
  const atascado = dia === null && ahora === numero && inscripcion?.estado !== 'completed';
  const siguiente = atascado
    ? (plan?.dias.map((uno) => uno.numero).find((cual) => cual > numero) ?? null)
    : null;

  return (
    <FormularioAbierto<FormularioDia, DiaCompletado>
      tipo="reading_progress"
      clave={claveDeDia(id, numero)}
      esquema={esquemaFormularioDia}
      // Lo que se escribió en él también se espera: el campo nacería vacío, y
      // guardarlo borraría lo que había.
      buscar={buscarDia.buscar}
      idDe={buscarDia.idDe}
      titulo={t('planes.titulo')}
      alVolver={alVolver}
      alTocar={alTocar}
    >
      {({ registro, aMedias, marca, yaGuardado }) => {
        const base = registro ?? vivo;
        const leido =
          base === undefined
            ? null
            : {
                ...base,
                // Lo escrito es lo de cuando se abrió. Lo leído, lo de ahora.
                ...(registro === undefined ? { reflexion: '' } : {}),
                completadoEn: vivo === undefined ? base.completadoEn : vivo.completadoEn,
                hechos: vivo?.hechos ?? base.hechos,
              };
        const yaLeido = leido !== null && leido.completadoEn !== null;
        return (
          <PantallaDiaPlan
            numero={numero}
            totalDias={total}
            dia={dia}
            leido={leido}
            leidas={plan?.recorrido.leidas ?? NINGUNA}
            aMedias={aMedias}
            alVolver={alVolver}
            alLeer={alLeer}
            alAnterior={inscripcion !== null && numero > 1 ? () => alIrA(numero - 1) : null}
            alSiguiente={
              // Desde la que toca no: se avanza al leerla, y saltarla aquí parecería lo mismo.
              ahora !== null && total !== null && numero < total && (numero !== ahora || yaLeido)
                ? () => alIrA(numero + 1)
                : null
            }
            alMarcarLeido={async (reflexion) => {
              if (total === null) return;
              await completar.mutateAsync({
                inscripcionId: id,
                numero,
                totalDias: total,
                reflexion,
                marca,
              });
              alAcabar();
            }}
            alMarcarPasaje={async (pasaje, hecho) => {
              await marcarPasaje.mutateAsync({ inscripcionId: id, numero, pasaje, leido: hecho });
              await yaGuardado();
            }}
            alDesmarcar={async () => {
              if (total === null) return;
              await desmarcar.mutateAsync({ inscripcionId: id, numero, totalDias: total });
              await yaGuardado();
            }}
            alSeguirDesdeAqui={
              viva && dia !== null && !yaLeido && numero !== ahora
                ? async () => {
                    await saltar.mutateAsync({ inscripcionId: id, numero });
                    alAcabar();
                  }
                : null
            }
            sinSuDia={
              atascado
                ? {
                    siguiente,
                    alSeguir: async () => {
                      await dejarAtras.mutateAsync({ inscripcionId: id, siguiente });
                      if (siguiente === null) alAcabar();
                      else alIrA(siguiente);
                    },
                  }
                : null
            }
            alReescribir={async (reflexion) => {
              await reescribir.mutateAsync({ inscripcionId: id, numero, reflexion, marca });
              await yaGuardado();
            }}
          />
        );
      }}
    </FormularioAbierto>
  );
}

function Ajustar({
  plan,
  hoy,
  grupoId,
  alTocar,
  alVolver,
  alBorrado,
}: {
  readonly plan: PlanPorDentro;
  readonly hoy: string;
  /** La lectura en grupo en la que se participa con él. */
  readonly grupoId: string | null;
  readonly alTocar: (sinGuardar: boolean) => void;
  readonly alVolver: () => void;
  readonly alBorrado: () => void;
}) {
  const { t } = useTranslation();
  const { id } = plan.inscripcion;
  const { avisos, trasGuardar } = useAvisosDelFormulario();
  const buscarPlan = useBuscarPlan();
  const ajustar = useAjustarPlan();
  const ritmo = useCambiarRitmo();
  const cambiarEstado = useCambiarEstadoPlan();
  const borrar = useBorrarPlan();
  const salirYBorrar = useSalirYBorrarElPlan();

  return (
    <FormularioAbierto<FormularioAjustes, Inscripcion>
      tipo="user_reading_plans"
      clave={claveDeAjustes(id)}
      esquema={esquemaFormularioAjustes}
      buscar={(clave) => buscarPlan(inscripcionDeAjustes(clave))}
      idDe={inscripcionDeAjustes}
      titulo={t('planes.propio.plan.ajustar')}
      alVolver={alVolver}
      alTocar={alTocar}
    >
      {({ registro, aMedias, marca }) => (
        <PantallaAjustarPlan
          plan={registro === undefined ? plan : { ...plan, inscripcion: registro }}
          hoy={hoy}
          aMedias={aMedias}
          avisos={avisos}
          alGuardar={async ({ nombre, dias, aviso, lecturas, pedido }) => {
            await ajustar.mutateAsync({
              inscripcionId: id,
              dias,
              aviso,
              ...(nombre === undefined ? {} : { nombre }),
              marca,
            });
            if (lecturas !== null) await ritmo.mutateAsync({ inscripcionId: id, lecturas });
            await trasGuardar(pedido);
            alVolver();
          }}
          alCambiarEstado={async (accion) => {
            await cambiarEstado.mutateAsync({ inscripcionId: id, accion });
            alVolver();
          }}
          delGrupo={grupoId !== null}
          alBorrar={async (saliendo) => {
            if (saliendo && grupoId !== null) {
              await salirYBorrar.mutateAsync({ inscripcionId: id, lecturaId: grupoId });
            } else await borrar.mutateAsync(id);
            alBorrado();
          }}
          alVolver={alVolver}
        />
      )}
    </FormularioAbierto>
  );
}

// Contenedor del módulo Iglesia: la iglesia que se ve, y lo que se abre desde ella.
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { AvisoDeEvento } from '@modules/notificaciones/components/AvisoDeEvento';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { SIN_ABRIR } from '@shared/components/sitio';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import type { PorSeguir } from '@shared/navigation/tipos';
import type { RepositorioComparticion } from '@shared/services/supabase/repositorioComparticion';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';
import type {
  RepositorioOrganizarIglesia,
  SobreQueSeAvisa,
} from '@shared/services/supabase/repositorioOrganizarIglesia';

import { useAccionSobreLoRecibido, useRecibidas, useSinRecibir } from '../hooks/useCompartir';
import {
  useAccionDeIglesia,
  useAcompanantes,
  useEventos,
  useGrupos,
  useMentorias,
  useMisIglesias,
  useQuienesLaLlevan,
  useSolicitudes,
  useUsuarioId,
} from '../hooks/useIglesia';
import type { PorDondeSigue } from '../components/Acompanamiento';
import type { LecturaDeUnGrupo } from '../components/GruposDeIglesia';
import { useQuienOrganiza } from '../hooks/useOrganizar';
import { useAlternarOrando, useOrando } from '../hooks/useOrando';
import { organizaTodo, tieneAlgoQueOrganizar } from '../models/organizar';
import { proximos } from '../use-cases/gestionIglesia';
import { AvisarDeLaIglesia } from './AvisarDeLaIglesia';
import { CrearContenedor } from './CrearContenedor';
import { EventoContenedor } from './EventoContenedor';
import { OrganizarContenedor, type PorDondeEmpezar } from './OrganizarContenedor';
import { PantallaIglesia, type Parte } from './PantallaIglesia';
import { PantallaPuertas } from './PantallaPuertas';
import { PantallaSinRecibirDe } from './PantallaSinRecibirDe';
import { SobreContenedor } from './SobreContenedor';
import { UnirseContenedor } from './UnirseContenedor';

export interface PropsIglesiaContenedor extends PorDondeSigue {
  /** Inyectables para las pruebas: evitan depender de la red. */
  readonly repositorio?: RepositorioIglesia;
  readonly comparticion?: RepositorioComparticion;
  readonly organizar?: RepositorioOrganizarIglesia;
  /** El evento que se ha tocado en la agenda. */
  readonly porSeguir?: PorSeguir | undefined;
  readonly alRegresar?: () => void;
  /** Lo que lee cada grupo. Es de Planes, y aquí solo se le hace sitio. */
  readonly lecturaDe?: LecturaDeUnGrupo;
}

/** Lo que se abre encima de la iglesia. Cada cosa vuelve a la de antes. */
type Vista =
  | { readonly que: 'puertas' | 'codigo' | 'crear' | 'sobre' | 'sinRecibir' }
  | { readonly que: 'evento'; readonly eventoId: string }
  | { readonly que: 'organizar'; readonly iglesiaId: string; readonly empezar: PorDondeEmpezar }
  | { readonly que: 'avisar'; readonly sobre: SobreQueSeAvisa; readonly id: string };

export function IglesiaContenedor({
  repositorio,
  comparticion,
  organizar,
  porSeguir,
  alRegresar,
  lecturaDe,
  alAbrirMiProceso,
  alLlevarSuProceso,
}: PropsIglesiaContenedor = {}) {
  const { t } = useTranslation();
  const [pila, setPila] = useState<readonly Vista[]>([]);
  /** Cuál se está viendo, si se ha elegido. Se puede estar en más de una. */
  const [elegida, setElegida] = useState<string | null>(null);
  const [eligiendo, setEligiendo] = useState(false);
  const [parte, setParte] = useState<Parte>('peticiones');
  const sitio = useRef(SIN_ABRIR);

  const abrir = (vista: Vista): void => setPila((antes) => [...antes, vista]);
  const cerrar = (): void => setPila((antes) => antes.slice(0, -1));
  usePorSeguir(porSeguir, (eventoId) => setPila([{ que: 'evento', eventoId }]));
  useRegresar(porSeguir, pila.length === 0, alRegresar);

  const usuarioId = useUsuarioId();
  const mias = useMisIglesias(repositorio, true);
  const todas = mias.data ?? [];
  // Sin elegir, la primera en la que se está de verdad. Grupos y eventos son los suyos.
  const actual =
    todas.find(({ iglesia }) => iglesia.id === elegida) ??
    todas.find(({ membresia }) => membresia.estado === 'active') ??
    todas[0];
  const iglesiaId = actual?.membresia.estado === 'active' ? actual.iglesia.id : null;
  /** La que se estaba mirando a ver si contestaba: al abrirse la puerta se dice. */
  const [esperada, setEsperada] = useState<string | null>(null);
  if (actual?.membresia.estado === 'pending' && actual.iglesia.id !== esperada) {
    setEsperada(actual.iglesia.id);
  }

  const quien = useQuienOrganiza(actual, repositorio);
  const laLlevan = useQuienesLaLlevan(iglesiaId, repositorio);
  const solicitudes = useSolicitudes(repositorio);
  const recibidas = useRecibidas({ iglesia: repositorio, comparticion });
  const sinRecibir = useSinRecibir({ iglesia: repositorio, comparticion });
  const grupos = useGrupos(iglesiaId, repositorio);
  const eventos = useEventos(iglesiaId, repositorio);
  const porVenir = useMemo(() => proximos(eventos.data ?? [], new Date()), [eventos.data]);
  const mentorias = useMentorias(repositorio);
  const acompanantes = useAcompanantes(iglesiaId, eligiendo, repositorio);

  const accion = useAccionDeIglesia(repositorio);
  const accionSobreLoRecibido = useAccionSobreLoRecibido(comparticion);
  const orando = useOrando();
  const alternarOrando = useAlternarOrando(recibidas.data?.peticiones ?? []);

  const vista = pila.at(-1);
  switch (vista?.que) {
    case 'evento':
      return (
        <EventoContenedor
          eventoId={vista.eventoId}
          repositorio={repositorio}
          organizar={organizar}
          alOrganizar={(cual, eventoId) =>
            abrir({ que: 'organizar', iglesiaId: cual, empezar: { que: 'evento', id: eventoId } })
          }
          alCerrar={cerrar}
        />
      );
    case 'avisar':
      return (
        <AvisarDeLaIglesia
          sobre={vista.sobre}
          id={vista.id}
          repositorio={organizar}
          alCerrar={cerrar}
        />
      );
    case 'codigo':
      return (
        <UnirseContenedor
          repositorio={repositorio}
          alPedida={(id) => {
            setElegida(id);
            setPila([]);
          }}
          alAvisar={(id) => abrir({ que: 'avisar', sobre: 'church', id })}
          alCerrar={cerrar}
        />
      );
    case 'crear':
      return (
        <CrearContenedor
          repositorio={organizar}
          alTerminar={(id, paso) => {
            setElegida(id);
            setPila(
              paso === null
                ? []
                : [{ que: 'organizar', iglesiaId: id, empezar: { que: 'escribir', cual: paso } }],
            );
          }}
          alCancelar={cerrar}
        />
      );
    default:
  }

  if (vista?.que === 'sinRecibir') {
    return (
      <PantallaSinRecibirDe
        personas={sinRecibir.data ?? []}
        trabajando={accionSobreLoRecibido.isPending}
        fallo={falloDeLoUltimo([accionSobreLoRecibido, 'errores.cambio'])}
        alVolverARecibir={(personaId) =>
          accionSobreLoRecibido.mutate({ hacer: 'volverARecibir', personaId })
        }
        alCerrar={cerrar}
      />
    );
  }

  const sinCargar = cargaFallida(
    mias,
    recibidas,
    sinRecibir,
    solicitudes,
    grupos,
    eventos,
    mentorias,
  );
  // Reintentar lo pide todo: si no, al volver la conexión seguiría diciendo que no la hay.
  if (mias.isLoadingError && sinCargar !== null) {
    return <PantallaConError titulo={t('iglesia.titulo')} carga={sinCargar} />;
  }
  // El próximo evento va arriba del todo: puesto después, bajaría lo que ya se está leyendo.
  if (mias.isPending || (eventos.isPending && eventos.failureCount === 0)) {
    return <PantallaBase titulo={t('iglesia.titulo')} mensajeCargando={t('iglesia.cargando')} />;
  }

  if (actual === undefined || vista?.que === 'puertas') {
    return (
      <PantallaPuertas
        esOtra={actual !== undefined}
        alTenerCodigo={() => abrir({ que: 'codigo' })}
        alCrear={() => abrir({ que: 'crear' })}
        alVerSinRecibir={
          actual === undefined && (sinRecibir.data ?? []).length > 0
            ? () => abrir({ que: 'sinRecibir' })
            : undefined
        }
        alCerrar={actual === undefined ? undefined : cerrar}
      />
    );
  }
  if (vista?.que === 'sobre') {
    return (
      <SobreContenedor
        suya={actual}
        repositorio={repositorio}
        organizar={organizar}
        alAvisar={() => abrir({ que: 'avisar', sobre: 'church', id: actual.iglesia.id })}
        alCerrar={cerrar}
      />
    );
  }
  const laQueSeOrganiza =
    vista?.que === 'organizar'
      ? todas.find(({ iglesia }) => iglesia.id === vista.iglesiaId)
      : undefined;
  if (vista?.que === 'organizar' && laQueSeOrganiza === undefined) {
    // Recién creada, puede que la lista de las suyas todavía no la traiga.
    return (
      <PantallaBase
        titulo={t('iglesia.organizar.titulo')}
        mensajeCargando={t('comun.cargando')}
        alVolver={cerrar}
      />
    );
  }
  if (vista?.que === 'organizar' && laQueSeOrganiza !== undefined) {
    return (
      <OrganizarContenedor
        suya={laQueSeOrganiza}
        empezar={vista.empezar}
        iglesia={repositorio}
        organizar={organizar}
        lecturaDe={lecturaDe}
        alCerrar={cerrar}
      />
    );
  }

  // Hasta que se haga otra cosa.
  const hecho =
    accionSobreLoRecibido.isSuccess && accionSobreLoRecibido.submittedAt >= accion.submittedAt
      ? `compartir.recibidas.hecho.${accionSobreLoRecibido.variables.hacer}`
      : null;

  return (
    <PantallaIglesia
      // Otra iglesia empieza por arriba, y sin nada abierto.
      key={actual.iglesia.id}
      {...actual}
      sitio={sitio}
      otras={todas.filter((una) => una !== actual)}
      parte={parte}
      solicitudes={solicitudes.data ?? []}
      recibidas={recibidas.data}
      orando={orando.data ?? []}
      sinRecibir={sinRecibir.data ?? []}
      grupos={grupos.data ?? []}
      eventos={porVenir}
      laLlevan={laLlevan.data}
      avisoDe={(evento) => <AvisoDeEvento evento={evento} />}
      lecturaDe={lecturaDe}
      // Los que nacieron de un código no son de la iglesia, y aquí ni se sabe cómo se llaman.
      mentorias={(mentorias.data ?? []).filter(
        (una) => una.iglesiaId !== null || una.nombre !== null,
      )}
      alAbrirMiProceso={alAbrirMiProceso}
      alLlevarSuProceso={alLlevarSuProceso}
      usuarioId={usuarioId}
      sinCargar={sinCargar}
      hecho={hecho}
      fallo={falloDeLoUltimo(
        [accion, 'errores.cambio'],
        [accionSobreLoRecibido, 'errores.cambio'],
        [alternarOrando, 'errores.cambio'],
      )}
      trabajando={accion.isPending || accionSobreLoRecibido.isPending}
      eleccion={
        iglesiaId === null
          ? null
          : {
              iglesiaId,
              abierta: eligiendo,
              alAbrir: setEligiendo,
              // A quien no se quiere recibir no se le va a pedir que acompañe.
              personas: acompanantes.data?.filter(
                (persona) =>
                  !sinRecibir.data?.some(({ personaId }) => personaId === persona.usuarioId),
              ),
              sinCargar: cargaFallida(acompanantes),
            }
      }
      alElegirParte={(cual) => {
        setParte(cual);
        setEsperada(null);
        // Lo que se confirmó ya se ha leído.
        accionSobreLoRecibido.reset();
      }}
      alCambiarDeIglesia={(id) => {
        setElegida(id);
        setEligiendo(false);
        sitio.current = SIN_ABRIR;
      }}
      alUnirseAOtra={() => abrir({ que: 'puertas' })}
      alAbrirEvento={(eventoId) => abrir({ que: 'evento', eventoId })}
      alSaberDeElla={() => abrir({ que: 'sobre' })}
      alAvisarDelGrupo={(id) => abrir({ que: 'avisar', sobre: 'church_group', id })}
      alOrganizar={
        quien === null || !tieneAlgoQueOrganizar(quien)
          ? undefined
          : () =>
              abrir({
                que: 'organizar',
                iglesiaId: actual.iglesia.id,
                empezar: { que: 'inicio' },
              })
      }
      recienDentro={iglesiaId !== null && iglesiaId === esperada}
      soloSusGrupos={quien !== null && !organizaTodo(quien)}
      alOrar={(peticion) => alternarOrando.mutate(peticion)}
      alHacer={(que, alSalirBien) =>
        accion.mutate(que, alSalirBien === undefined ? {} : { onSuccess: alSalirBien })
      }
      alHacerConLoRecibido={(que, alSalirBien) =>
        accionSobreLoRecibido.mutate(
          que,
          alSalirBien === undefined ? {} : { onSuccess: alSalirBien },
        )
      }
    />
  );
}

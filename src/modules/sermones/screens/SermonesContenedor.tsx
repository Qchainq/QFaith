// Contenedor del módulo de Sermones.
import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { useMisIglesias } from '@modules/iglesia/hooks/useIglesia';
import { AvisarDeLaIglesia } from '@modules/iglesia/screens/AvisarDeLaIglesia';
import { useAvisosDelFormulario } from '@modules/notificaciones/hooks/useAvisosDelFormulario';
import { recordatorioDeAccion } from '@modules/notificaciones/use-cases/recordatoriosConAviso';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';
import type { PorSeguir } from '@shared/navigation/tipos';
import type { Referencia } from '@shared/services/contenido/referencia';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';
import type { RepositorioOrganizarIglesia } from '@shared/services/supabase/repositorioOrganizarIglesia';

import {
  useAcciones,
  useAlternarHecha,
  useBuscarAccion,
  useBuscarNota,
  useEliminarAccion,
  useEliminarNota,
  useGuardarAccion,
  useGuardarNota,
  useNotas,
  useSermonesPublicados,
} from '../hooks/useSermones';
import {
  accionDeClave,
  claveDeAccion,
  claveDeAccionNueva,
  esClaveDeAccion,
  esClaveDeAccionNueva,
  esquemaFormularioAccion,
  esquemaFormularioNota,
  notaDeClave,
  pendientesPrimero,
  repartirHechas,
  rotuloDeNota,
  type AccionSermon,
  type BorradorAccion,
  type BorradorNota,
  type NotaSermon,
} from '../models/sermon';
import { componer } from '../use-cases/gestionSermones';
import { PantallaAccion } from './PantallaAccion';
import { PantallaEditarNota } from './PantallaEditarNota';
import { PantallaSermones } from './PantallaSermones';

interface VistaDeNota {
  readonly nombre: 'nota';
  readonly clave: string;
  readonly nota?: NotaSermon;
  readonly sermonId: string | null;
}

type Vista =
  | { readonly nombre: 'lista' }
  | { readonly nombre: 'avisar'; readonly sermonId: string }
  | VistaDeNota
  | {
      readonly nombre: 'accion';
      readonly clave: string;
      readonly accion?: AccionSermon;
      /** La nota desde la que se abrió: al cerrarlo se vuelve a ella. */
      readonly desde?: VistaDeNota;
    };

/** Cada sermón tiene su nota a medias: la de uno no puede acabar en otro. */
const DE_UN_SERMON = 'sermon:';
const claveDeNueva = (sermonId: string | null): string =>
  sermonId === null ? CLAVE_NUEVO : DE_UN_SERMON + sermonId;
const sermonDeClave = (clave: string): string | null =>
  clave.startsWith(DE_UN_SERMON) ? clave.slice(DE_UN_SERMON.length) : null;

export interface PropsSermonesContenedor {
  /** Inyectable para las pruebas: evita depender de la red. */
  readonly repositorioIglesia?: RepositorioIglesia;
  readonly organizar?: RepositorioOrganizarIglesia;
  /** Lo que se quiere abrir al llegar: algo a medias, o encontrado al buscar. */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  /** Abre un pasaje en la Biblia. */
  readonly alLeer?: (pasaje: Referencia) => void;
  readonly alBuscar?: () => void;
}

export function SermonesContenedor({
  repositorioIglesia,
  organizar,
  porSeguir,
  alRegresar,
  alLeer,
  alBuscar,
}: PropsSermonesContenedor = {}) {
  const { t } = useTranslation();
  const [vista, setVista] = useState<Vista>({ nombre: 'lista' });
  const sitio = useRef(0);

  const notas = useNotas();
  const acciones = useAcciones();
  // Sin saber cuáles son sus iglesias no se piden sermones, y eso no es que no haya.
  const iglesias = useMisIglesias(repositorioIglesia);
  const publicados = useSermonesPublicados(repositorioIglesia);
  // Con una sola no hace falta decir de cuál es cada uno.
  const activas = (iglesias.data ?? []).filter(({ membresia }) => membresia.estado === 'active');
  const deQueIglesia = new Map(
    activas.length < 2 ? [] : activas.map(({ iglesia: { id, nombre } }) => [id, nombre]),
  );

  const buscarNota = useBuscarNota();
  const guardarNota = useGuardarNota();
  const eliminarNota = useEliminarNota();
  const buscarAccion = useBuscarAccion();
  const guardarAccion = useGuardarAccion();
  const eliminarAccion = useEliminarAccion();
  const alternar = useAlternarHecha();
  const abrirFuera = useMutation({ mutationFn: (enlace: string) => Linking.openURL(enlace) });
  const { avisos, trasGuardar, olvidarFallo } = useAvisosDelFormulario();

  const abrir = (destino: Vista): void => {
    alternar.reset();
    abrirFuera.reset();
    setVista(destino);
  };
  const volver = (): void => {
    olvidarFallo();
    setVista((antes) =>
      antes.nombre === 'accion' && antes.desde !== undefined ? antes.desde : { nombre: 'lista' },
    );
  };
  const todas = notas.data?.notas ?? [];
  const tituloDelSermon = (id: string | null): string | null =>
    publicados.data.find((sermon) => sermon.id === id)?.titulo ?? null;

  usePorSeguir(
    porSeguir,
    (clave) =>
      setVista(
        esClaveDeAccion(clave)
          ? { nombre: 'accion', clave }
          : { nombre: 'nota', clave, sermonId: sermonDeClave(clave) },
      ),
    { abierto: vista.nombre !== 'lista' },
  );
  useRegresar(porSeguir, vista.nombre === 'lista', alRegresar);

  const yaNoEsta = <EstadoVacio icono="sermones" mensaje={t('notificaciones.apertura.noExiste')} />;
  if (vista.nombre === 'avisar') {
    return (
      <AvisarDeLaIglesia
        sobre="sermon"
        id={vista.sermonId}
        repositorio={organizar}
        alCerrar={volver}
      />
    );
  }
  if (vista.nombre === 'nota') {
    return (
      <FormularioAbierto
        tipo="sermon_notes"
        clave={vista.clave}
        esquema={esquemaFormularioNota}
        registro={vista.nota}
        buscar={buscarNota}
        titulo={t('sermones.titulo')}
        alVolver={volver}
        siNoEsta={vista.clave === claveDeNueva(vista.sermonId) ? undefined : yaNoEsta}
      >
        {({ registro: nota, aMedias, marca }) => (
          <PantallaEditarNota
            sermon={
              vista.sermonId === null
                ? null
                : { id: vista.sermonId, titulo: tituloDelSermon(vista.sermonId) }
            }
            propositos={
              nota === undefined
                ? []
                : (acciones.data ?? []).filter(({ notaId }) => notaId === nota.id)
            }
            aMedias={aMedias}
            alGuardar={async (borrador: BorradorNota) => {
              await guardarNota.mutateAsync({ ...borrador, marca });
              volver();
            }}
            alProponer={async (borrador, accion) => {
              const guardada =
                borrador === null ? nota : await guardarNota.mutateAsync({ ...borrador, marca });
              if (guardada === undefined) return;
              abrir({
                nombre: 'accion',
                ...(accion === undefined
                  ? { clave: claveDeAccionNueva(guardada.id) }
                  : { clave: claveDeAccion(accion.id), accion }),
                desde: {
                  nombre: 'nota',
                  clave: guardada.id,
                  nota: guardada,
                  sermonId: guardada.sermonId,
                },
              });
            }}
            alCancelar={volver}
            alLeer={alLeer}
            {...(nota === undefined
              ? {}
              : {
                  nota,
                  alEliminar: async (id: string) => {
                    await eliminarNota.mutateAsync(id);
                    volver();
                  },
                })}
          />
        )}
      </FormularioAbierto>
    );
  }

  if (vista.nombre === 'accion') {
    const notaDe = (id: string | null) => {
      const nota = todas.find((una) => una.id === id);
      return nota === undefined
        ? null
        : {
            titulo: rotuloDeNota(nota, tituloDelSermon(nota.sermonId)),
            creadaEn: nota.creadaEn,
          };
    };
    return (
      <FormularioAbierto
        tipo="sermon_actions"
        clave={vista.clave}
        esquema={esquemaFormularioAccion}
        registro={vista.accion}
        titulo={t('sermones.titulo')}
        alVolver={volver}
        {...(esClaveDeAccionNueva(vista.clave)
          ? {}
          : {
              buscar: buscarAccion,
              idDe: accionDeClave,
              siNoEsta: yaNoEsta,
            })}
      >
        {({ registro: accion, aMedias, marca }) => (
          <PantallaAccion
            aMedias={aMedias}
            nota={notaDe(accion?.notaId ?? notaDeClave(vista.clave))}
            avisos={avisos}
            alGuardar={async (borrador: BorradorAccion) => {
              const guardado = await guardarAccion.mutateAsync({
                ...borrador,
                ...(borrador.id === undefined ? { notaId: notaDeClave(vista.clave) } : {}),
                marca,
              });
              await trasGuardar(recordatorioDeAccion(guardado));
              volver();
            }}
            alCancelar={volver}
            {...(accion === undefined
              ? {}
              : {
                  accion,
                  alEliminar: async (id: string) => {
                    await eliminarAccion.mutateAsync(id);
                    volver();
                  },
                })}
          />
        )}
      </FormularioAbierto>
    );
  }

  // Si lo que se propuso no se abre, las notas se enseñan igual. Pero al volver a
  // intentarlo se piden las dos.
  const sinCargar = notas.isLoadingError ? cargaFallida(notas, acciones) : null;
  if (sinCargar !== null) {
    return <PantallaConError titulo={t('sermones.titulo')} carga={sinCargar} />;
  }

  return (
    <PantallaSermones
      sermones={componer(publicados.data, todas)}
      notas={todas}
      acciones={pendientesPrimero(acciones.data ?? [])}
      {...repartirHechas(acciones.data ?? [], diaDe(new Date().toISOString()))}
      ilegibles={notas.data?.ilegibles ?? 0}
      cargando={notas.isPending}
      sinSermones={cargaFallida(iglesias, publicados)}
      sinAcciones={cargaFallida(acciones)}
      deQueIglesia={deQueIglesia}
      fallo={falloDeLoUltimo(
        [alternar, 'errores.cambio'],
        [abrirFuera, 'sermones.errores.sinAbrir'],
      )}
      sitio={sitio}
      alEscribirNota={(sermonId) =>
        abrir({ nombre: 'nota', clave: claveDeNueva(sermonId), sermonId })
      }
      alAbrirNota={(nota) =>
        abrir({ nombre: 'nota', clave: nota.id, nota, sermonId: nota.sermonId })
      }
      alNuevaAccion={() => abrir({ nombre: 'accion', clave: claveDeAccionNueva(null) })}
      alAbrirAccion={(accion) =>
        abrir({ nombre: 'accion', clave: claveDeAccion(accion.id), accion })
      }
      alAlternarHecha={(id) => alternar.mutate(id)}
      alAbrirFuera={(enlace) => abrirFuera.mutate(enlace)}
      alLeer={alLeer}
      alBuscar={alBuscar}
      alAvisar={(sermonId) => abrir({ nombre: 'avisar', sermonId })}
    />
  );
}

// Contenedor del módulo de Sermones.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { useMisIglesias } from '@modules/iglesia/hooks/useIglesia';
import { useAvisosDelFormulario } from '@modules/notificaciones/hooks/useAvisosDelFormulario';
import { recordatorioDeAccion } from '@modules/notificaciones/use-cases/recordatoriosConAviso';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import type { PorSeguir } from '@shared/navigation/tipos';
import type { Referencia } from '@shared/services/contenido/referencia';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';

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
  CLAVE_ACCION,
  claveDeAccion,
  esClaveDeAccion,
  esquemaFormularioAccion,
  esquemaFormularioNota,
  pendientesPrimero,
  yaHechas,
  type AccionSermon,
  type BorradorAccion,
  type BorradorNota,
  type NotaSermon,
} from '../models/sermon';
import { componer, sueltas } from '../use-cases/gestionSermones';
import { PantallaAccion } from './PantallaAccion';
import { PantallaEditarNota } from './PantallaEditarNota';
import { PantallaSermones } from './PantallaSermones';

type Vista =
  | { readonly nombre: 'lista' }
  | {
      readonly nombre: 'nota';
      readonly clave: string;
      readonly nota?: NotaSermon;
      readonly sermonId: string | null;
    }
  | { readonly nombre: 'accion'; readonly clave: string; readonly accion?: AccionSermon };

/** Cada sermón tiene su nota a medias: la de uno no puede acabar en otro. */
const claveDeNueva = (sermonId: string | null): string =>
  sermonId === null ? CLAVE_NUEVO : `sermon:${sermonId}`;

export interface PropsSermonesContenedor {
  /** Inyectable para las pruebas: evita depender de la red. */
  readonly repositorioIglesia?: RepositorioIglesia;
  /** Lo que se quiere abrir al llegar: algo a medias, o encontrado al buscar. */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  /** Abre un pasaje en la Biblia. */
  readonly alLeer?: (pasaje: Referencia) => void;
}

export function SermonesContenedor({
  repositorioIglesia,
  porSeguir,
  alRegresar,
  alLeer,
}: PropsSermonesContenedor = {}) {
  const { t } = useTranslation();
  const [vista, setVista] = useState<Vista>({ nombre: 'lista' });
  const sitio = useRef(0);

  const notas = useNotas();
  const acciones = useAcciones();
  // Sin saber cuál es su iglesia no se piden sermones, y eso no es que no haya.
  const iglesias = useMisIglesias(repositorioIglesia);
  const publicados = useSermonesPublicados(repositorioIglesia);

  const buscarNota = useBuscarNota();
  const guardarNota = useGuardarNota();
  const eliminarNota = useEliminarNota();
  const buscarAccion = useBuscarAccion();
  const guardarAccion = useGuardarAccion();
  const eliminarAccion = useEliminarAccion();
  const alternar = useAlternarHecha();
  const { avisos, trasGuardar, olvidarFallo } = useAvisosDelFormulario();

  const abrir = (destino: Vista): void => {
    alternar.reset();
    setVista(destino);
  };
  const volver = (): void => {
    olvidarFallo();
    setVista({ nombre: 'lista' });
  };

  usePorSeguir(porSeguir, (clave) => {
    // Con algo abierto no se cierra: se perdería. El sermón va en el borrador.
    setVista((antes) => {
      if (antes.nombre !== 'lista') return antes;
      return esClaveDeAccion(clave)
        ? { nombre: 'accion', clave }
        : { nombre: 'nota', clave, sermonId: null };
    });
  });
  useRegresar(porSeguir, vista.nombre === 'lista', alRegresar);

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
      >
        {({ registro: nota, aMedias }) => (
          <PantallaEditarNota
            sermonId={vista.sermonId}
            aMedias={aMedias}
            guardando={guardarNota.isPending}
            alGuardar={async (borrador: BorradorNota) => {
              await guardarNota.mutateAsync(borrador);
              volver();
            }}
            alCancelar={volver}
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
    return (
      <FormularioAbierto
        tipo="sermon_actions"
        clave={vista.clave}
        esquema={esquemaFormularioAccion}
        registro={vista.accion}
        titulo={t('sermones.titulo')}
        alVolver={volver}
        {...(vista.clave === CLAVE_ACCION
          ? {}
          : {
              buscar: buscarAccion,
              siNoEsta: (
                <EstadoVacio icono="sermones" mensaje={t('notificaciones.apertura.noExiste')} />
              ),
            })}
      >
        {({ registro: accion, aMedias }) => (
          <PantallaAccion
            aMedias={aMedias}
            avisos={avisos}
            guardando={guardarAccion.isPending}
            alGuardar={async (borrador: BorradorAccion) => {
              await trasGuardar(recordatorioDeAccion(await guardarAccion.mutateAsync(borrador)));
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

  const todas = notas.data?.notas ?? [];

  return (
    <PantallaSermones
      sermones={componer(publicados.data ?? [], todas)}
      notasSueltas={sueltas(publicados.data ?? [], todas)}
      acciones={pendientesPrimero(acciones.data ?? [])}
      hechas={yaHechas(acciones.data ?? [])}
      ilegibles={notas.data?.ilegibles ?? 0}
      cargando={notas.isPending}
      sinSermones={cargaFallida(iglesias, publicados)}
      sinAcciones={cargaFallida(acciones)}
      fallo={falloDeLoUltimo([alternar, 'errores.cambio'])}
      sitio={sitio}
      alEscribirNota={(sermonId) =>
        abrir({ nombre: 'nota', clave: claveDeNueva(sermonId), sermonId })
      }
      alAbrirNota={(nota) =>
        abrir({ nombre: 'nota', clave: nota.id, nota, sermonId: nota.sermonId })
      }
      alNuevaAccion={() => abrir({ nombre: 'accion', clave: CLAVE_ACCION })}
      alAbrirAccion={(accion) =>
        abrir({ nombre: 'accion', clave: claveDeAccion(accion.id), accion })
      }
      alAlternarHecha={(id) => alternar.mutate(id)}
      alLeer={alLeer}
    />
  );
}

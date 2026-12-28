// Contenedor del módulo: conecta las pantallas puras con los hooks.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ConAdjuntos } from '@modules/archivos/components/ConAdjuntos';
import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { CompartirContenedor } from '@modules/iglesia/screens/CompartirContenedor';
import { cargaFallida } from '@shared/errores/fallos';
import type { PorSeguir } from '@shared/navigation/tipos';

import {
  useAnotarAvance,
  useAvances,
  useBuscarPeticion,
  useCambiarEstadoPeticion,
  useEliminarPeticion,
  useGuardarPeticion,
} from '../hooks/useOracion';
import {
  esquemaFormularioPeticion,
  type BorradorPeticion,
  type EstadoPeticion,
  type Peticion,
} from '../models/peticion';
import { PantallaListaOracion } from './PantallaListaOracion';
import { PantallaPeticion } from './PantallaPeticion';

type Vista =
  | { readonly nombre: 'lista' }
  | { readonly nombre: 'escribir'; readonly clave: string; readonly peticion?: Peticion }
  | { readonly nombre: 'compartir'; readonly peticion: Peticion };

export interface PropsOracionContenedor {
  /** Lo que se quiere abrir al llegar: algo a medias, o encontrado al buscar. */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
}

export function OracionContenedor({ porSeguir, alRegresar }: PropsOracionContenedor = {}) {
  const { t } = useTranslation();
  const [vista, setVista] = useState<Vista>({ nombre: 'lista' });
  const sitio = useRef(0);
  const [sinGuardar, setSinGuardar] = useState(false);
  const buscar = useBuscarPeticion();
  const guardar = useGuardarPeticion();
  const cambiarEstado = useCambiarEstadoPeticion();
  const eliminar = useEliminarPeticion();
  const anotar = useAnotarAvance();

  // Los avances cuelgan de una petición ya guardada. Con la lista abierta o
  // creando una nueva no hay a qué colgarlos, y la consulta queda vacía.
  const avances = useAvances(vista.nombre === 'escribir' ? vista.clave : '');

  usePorSeguir(porSeguir, (clave) => {
    // La pestaña sigue montada, y puede haber otra petición abierta. Si solo se
    // estaba leyendo, se cambia por la que se pide; si tiene algo escrito, no.
    if (vista.nombre === 'lista' || !sinGuardar) setVista({ nombre: 'escribir', clave });
  });
  useRegresar(porSeguir, vista.nombre === 'lista', alRegresar);

  const volver = (): void => setVista({ nombre: 'lista' });

  if (vista.nombre === 'lista') {
    return (
      <PantallaListaOracion
        sitio={sitio}
        alCrear={() => setVista({ nombre: 'escribir', clave: CLAVE_NUEVO })}
        alAbrir={(peticion) => setVista({ nombre: 'escribir', clave: peticion.id, peticion })}
      />
    );
  }

  if (vista.nombre === 'compartir') {
    const { peticion } = vista;
    return (
      <CompartirContenedor
        peticion={peticion}
        alTocar={setSinGuardar}
        alVolver={() => setVista({ nombre: 'escribir', clave: peticion.id, peticion })}
      />
    );
  }

  return (
    <FormularioAbierto
      tipo="prayers"
      clave={vista.clave}
      esquema={esquemaFormularioPeticion}
      registro={vista.peticion}
      buscar={buscar}
      titulo={t('oracion.titulo')}
      alVolver={volver}
      alTocar={setSinGuardar}
    >
      {({ registro: peticion, aMedias }) => (
        <ConAdjuntos
          origen="prayer"
          registroId={peticion?.id}
          clave={vista.clave}
          aMedias={aMedias}
        >
          {(conEllos) => (
            <PantallaPeticion
              {...conEllos}
              guardando={guardar.isPending}
              alGuardar={async (borrador: BorradorPeticion) => {
                await guardar.mutateAsync(borrador);
                // Lo nuevo queda arriba, y se vuelve a verlo.
                if (peticion === undefined) sitio.current = 0;
                volver();
              }}
              alCancelar={volver}
              {...(peticion === undefined
                ? {}
                : {
                    peticion,
                    alCompartir: () => setVista({ nombre: 'compartir', peticion }),
                    alCambiarEstado: async (estado: EstadoPeticion) => {
                      await cambiarEstado.mutateAsync({ id: peticion.id, estado });
                      volver();
                    },
                    alEliminar: async (id: string) => {
                      await eliminar.mutateAsync(id);
                      volver();
                    },
                    avances: avances.data ?? [],
                    sinAvances: cargaFallida(avances),
                    anotando: anotar.isPending,
                    alAnotarAvance: async (texto: string) => {
                      // No se vuelve a la lista: anotar un avance es seguir en la
                      // misma petición, no terminar con ella.
                      await anotar.mutateAsync({ peticionId: peticion.id, texto });
                    },
                  })}
            />
          )}
        </ConAdjuntos>
      )}
    </FormularioAbierto>
  );
}

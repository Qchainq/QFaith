// Contenedor del módulo: conecta las pantallas puras con los hooks.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ConAdjuntos } from '@modules/archivos/components/ConAdjuntos';
import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { CompartirContenedor } from '@modules/iglesia/screens/CompartirContenedor';
import { BotonMemorial } from '@modules/memorial/components/BotonMemorial';
import type { BorradorMemorial, Memorial } from '@modules/memorial/models/memorial';
import { MemorialContenedor } from '@modules/memorial/screens/MemorialContenedor';
import { useAvisosDelFormulario } from '@modules/notificaciones/hooks/useAvisosDelFormulario';
import { recordatorioDePeticion } from '@modules/notificaciones/use-cases/recordatoriosConAviso';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { cargaFallida } from '@shared/errores/fallos';
import type { PorSeguir } from '@shared/navigation/tipos';
import type { Referencia } from '@shared/services/contenido/referencia';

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
  | { readonly nombre: 'compartir'; readonly peticion: Peticion }
  | {
      readonly nombre: 'recordar';
      readonly peticion: Peticion;
      readonly memorial: Memorial | BorradorMemorial;
    };

export interface PropsOracionContenedor {
  /** Lo que se quiere abrir al llegar: algo a medias, o encontrado al buscar. */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  /** Abre un pasaje en la Biblia. Al cerrarlo se vuelve aquí, que sigue igual. */
  readonly alLeer?: (pasaje: Referencia) => void;
}

export function OracionContenedor({ porSeguir, alRegresar, alLeer }: PropsOracionContenedor = {}) {
  const { t } = useTranslation();
  const [vista, setVista] = useState<Vista>({ nombre: 'lista' });
  const sitio = useRef(0);
  const [sinGuardar, setSinGuardar] = useState(false);
  const buscar = useBuscarPeticion();
  const guardar = useGuardarPeticion();
  const cambiarEstado = useCambiarEstadoPeticion();
  const eliminar = useEliminarPeticion();
  const anotar = useAnotarAvance();
  const { avisos, trasGuardar, olvidarFallo } = useAvisosDelFormulario();

  // Los avances cuelgan de una petición ya guardada. Con la lista abierta o
  // creando una nueva no hay a qué colgarlos, y la consulta queda vacía.
  const avances = useAvances(vista.nombre === 'escribir' ? vista.clave : '');

  usePorSeguir(porSeguir, (clave) => {
    // La pestaña sigue montada, y puede haber otra petición abierta. Si solo se
    // estaba leyendo, se cambia por la que se pide; si tiene algo escrito, no.
    if (vista.nombre === 'lista' || !sinGuardar) setVista({ nombre: 'escribir', clave });
  });
  useRegresar(porSeguir, vista.nombre === 'lista', alRegresar);

  const volver = (): void => {
    olvidarFallo();
    setVista({ nombre: 'lista' });
  };
  const abrir = (peticion: Peticion): void =>
    setVista({ nombre: 'escribir', clave: peticion.id, peticion });

  if (vista.nombre === 'lista') {
    return (
      <PantallaListaOracion
        sitio={sitio}
        alCrear={() => setVista({ nombre: 'escribir', clave: CLAVE_NUEVO })}
        alAbrir={abrir}
      />
    );
  }

  if (vista.nombre === 'compartir') {
    const { peticion } = vista;
    return (
      <CompartirContenedor
        peticion={peticion}
        alTocar={setSinGuardar}
        alVolver={() => abrir(peticion)}
      />
    );
  }

  if (vista.nombre === 'recordar') {
    const { peticion, memorial } = vista;
    return (
      <MemorialContenedor
        borradorInicial={memorial}
        alTocar={setSinGuardar}
        alRegresar={() => abrir(peticion)}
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
      siNoEsta={
        vista.clave === CLAVE_NUEVO ? undefined : (
          <EstadoVacio icono="oracion" mensaje={t('notificaciones.apertura.noExiste')} />
        )
      }
    >
      {({ registro, aMedias }) => {
        // Al marcarla como respondida se sigue en ella: lo que se abrió ya no es
        // lo que hay.
        const peticion = vista.peticion ?? registro;
        return (
          <ConAdjuntos
            origen="prayer"
            registroId={peticion?.id}
            clave={vista.clave}
            aMedias={aMedias}
          >
            {(conEllos) => (
              <PantallaPeticion
                {...conEllos}
                avisos={avisos}
                alLeer={alLeer}
                guardando={guardar.isPending}
                alGuardar={async (borrador: BorradorPeticion) => {
                  await trasGuardar(recordatorioDePeticion(await guardar.mutateAsync(borrador)));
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
                        const cambiada = await cambiarEstado.mutateAsync({
                          id: peticion.id,
                          estado,
                        });
                        // Es el momento de guardarla en el Memorial, si se quiere.
                        if (cambiada?.estado === 'answered') abrir(cambiada);
                        else volver();
                      },
                      recuerdo: (
                        <BotonMemorial
                          peticion={peticion}
                          alAbrir={(memorial) =>
                            setVista({ nombre: 'recordar', peticion, memorial })
                          }
                        />
                      ),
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
        );
      }}
    </FormularioAbierto>
  );
}

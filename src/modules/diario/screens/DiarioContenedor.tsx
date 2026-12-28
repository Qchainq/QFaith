// Contenedor del módulo: conecta las pantallas con los hooks.
//
// Las pantallas de arriba son puras —reciben datos y devuelven acciones— para
// poder probarlas sin base de datos ni red. Este componente es el único que
// junta ambas cosas.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ConAdjuntos } from '@modules/archivos/components/ConAdjuntos';
import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { EnlaceASermon } from '@modules/sermones/components/EnlaceASermon';
import { PuertaDelArca } from '@shared/components/PuertaDelArca';
import type { PorSeguir } from '@shared/navigation/tipos';

import { useBuscarEntrada, useEliminarEntrada, useGuardarEntrada } from '../hooks/useDiario';
import {
  esquemaFormularioEntrada,
  type BorradorEntrada,
  type EntradaDiario,
} from '../models/entradaDiario';
import { entraEn, type Filtro } from '../models/filtro';
import { PantallaDiario } from './PantallaDiario';
import { PantallaEntradaDiario } from './PantallaEntradaDiario';

type Vista =
  | { readonly nombre: 'lista' }
  | { readonly nombre: 'escribir'; readonly clave: string; readonly entrada?: EntradaDiario };

export interface PropsDiarioContenedor {
  /** Lo que se quiere abrir al llegar: algo a medias, o encontrado al buscar. */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  readonly alBuscar?: () => void;
  /** Abre una nota de sermón o, sin ella, los sermones. Al volver se sigue aquí. */
  readonly alAbrirSermon?: (notaId: string | null) => void;
}

export function DiarioContenedor({
  porSeguir,
  alRegresar,
  alBuscar,
  alAbrirSermon,
}: PropsDiarioContenedor = {}) {
  const { t } = useTranslation();
  const [vista, setVista] = useState<Vista>({ nombre: 'lista' });
  const [filtro, setFiltro] = useState<Filtro | null>(null);
  // Al dejar de filtrar, la lista entera sigue por donde iba.
  const sitioEntero = useRef(0);
  const sitioFiltrado = useRef(0);
  const sitio = filtro === null ? sitioEntero : sitioFiltrado;
  const buscar = useBuscarEntrada();
  const guardar = useGuardarEntrada();
  const eliminar = useEliminarEntrada();

  usePorSeguir(porSeguir, (clave) => {
    // Con algo abierto no se cierra: se perdería.
    setVista((antes) => (antes.nombre === 'lista' ? { nombre: 'escribir', clave } : antes));
  });
  useRegresar(porSeguir, vista.nombre === 'lista', alRegresar);

  const volver = (): void => setVista({ nombre: 'lista' });
  const filtrar = (nuevo: Filtro | null): void => {
    sitioFiltrado.current = 0;
    setFiltro(nuevo);
  };

  if (vista.nombre === 'lista') {
    return (
      <PantallaDiario
        filtro={filtro}
        alFiltrar={filtrar}
        sitio={sitio}
        alBuscar={alBuscar}
        alCrear={() => setVista({ nombre: 'escribir', clave: CLAVE_NUEVO })}
        alAbrir={(entrada) =>
          setVista({
            nombre: 'escribir',
            clave: entrada.id,
            ...(entrada.cerrada === true ? {} : { entrada }),
          })
        }
      />
    );
  }

  return (
    <FormularioAbierto
      tipo="journal_entries"
      clave={vista.clave}
      esquema={esquemaFormularioEntrada}
      registro={vista.entrada}
      buscar={buscar}
      titulo={t('diario.titulo')}
      alVolver={volver}
    >
      {({ registro: entrada, aMedias }) => (
        // También lo que se dejó a medias: el borrador lleva el mismo texto.
        <PuertaDelArca
          cerrada={entrada?.protegidaConArca === true || aMedias.contenido?.valores.enArca === true}
          alVolver={volver}
        >
          <ConAdjuntos
            origen="journal"
            registroId={entrada?.id}
            clave={vista.clave}
            aMedias={aMedias}
          >
            {(conEllos) => (
              <PantallaEntradaDiario
                {...conEllos}
                // Mirando un día, lo nuevo es de ese día.
                dia={filtro?.por === 'dia' ? filtro.dia : undefined}
                guardando={guardar.isPending}
                sermon={(enlace) => <EnlaceASermon {...enlace} alAbrir={alAbrirSermon} />}
                alGuardar={async (borrador: BorradorEntrada) => {
                  await guardar.mutateAsync(borrador);
                  // A lo nuevo se vuelve para verlo: queda arriba, y no puede taparlo el filtro.
                  if (entrada === undefined) {
                    if (filtro !== null && !entraEn(filtro, borrador)) setFiltro(null);
                    sitioEntero.current = 0;
                    sitioFiltrado.current = 0;
                  }
                  volver();
                }}
                alCancelar={volver}
                {...(entrada === undefined
                  ? {}
                  : {
                      entrada,
                      alEliminar: async (id: string) => {
                        await eliminar.mutateAsync(id);
                        volver();
                      },
                    })}
              />
            )}
          </ConAdjuntos>
        </PuertaDelArca>
      )}
    </FormularioAbierto>
  );
}

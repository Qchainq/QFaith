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
import { ElegirSermon, SermonPuesto } from '@modules/sermones/components/EnlaceASermon';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PuertaDelArca } from '@shared/components/PuertaDelArca';
import type { PorSeguir } from '@shared/navigation/tipos';

import { useBuscarEntrada, useEliminarEntrada, useGuardarEntrada } from '../hooks/useDiario';
import {
  esquemaFormularioEntrada,
  fechaDeHoy,
  type BorradorEntrada,
  type EntradaDiario,
  type EntradaEnLista,
} from '../models/entradaDiario';
import { entraEn, type FiltroPorEtiqueta } from '../models/filtro';
import { PantallaCalendario } from './PantallaCalendario';
import { PantallaDiario } from './PantallaDiario';
import { PantallaEntradaDiario } from './PantallaEntradaDiario';
import { PantallaEtiquetas } from './PantallaEtiquetas';

/** Desde donde se abre una entrada, y a donde se vuelve al cerrarla. */
type DondeSeMira =
  | { readonly nombre: 'lista' | 'etiquetas' }
  | { readonly nombre: 'calendario'; readonly dia: string };

type Vista =
  | DondeSeMira
  | {
      readonly nombre: 'escribir';
      readonly clave: string;
      readonly entrada?: EntradaDiario;
      readonly desde: DondeSeMira;
    };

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
  const [filtro, setFiltro] = useState<FiltroPorEtiqueta | null>(null);
  // Al dejar de filtrar, la lista entera sigue por donde iba.
  const sitioEntero = useRef(0);
  const sitioFiltrado = useRef(0);
  const sitio = filtro === null ? sitioEntero : sitioFiltrado;
  const buscar = useBuscarEntrada();
  const guardar = useGuardarEntrada();
  const eliminar = useEliminarEntrada();

  usePorSeguir(porSeguir, (clave) => {
    // Con algo abierto no se cierra: se perdería.
    setVista((antes) =>
      antes.nombre === 'escribir' ? antes : { nombre: 'escribir', clave, desde: antes },
    );
  });
  useRegresar(porSeguir, vista.nombre !== 'escribir', alRegresar);

  const aLaLista = (): void => setVista({ nombre: 'lista' });
  const filtrar = (nuevo: FiltroPorEtiqueta | null): void => {
    sitioFiltrado.current = 0;
    setFiltro(nuevo);
  };

  if (vista.nombre !== 'escribir') {
    const comun = {
      alCrear: () => setVista({ nombre: 'escribir', clave: CLAVE_NUEVO, desde: vista }),
      alAbrir: (entrada: EntradaEnLista) =>
        setVista({
          nombre: 'escribir',
          clave: entrada.id,
          desde: vista,
          ...(entrada.cerrada === true ? {} : { entrada }),
        }),
    };
    if (vista.nombre === 'calendario') {
      return (
        <PantallaCalendario
          {...comun}
          dia={vista.dia}
          alElegir={(dia) => setVista({ nombre: 'calendario', dia })}
          alVolver={aLaLista}
        />
      );
    }
    if (vista.nombre === 'etiquetas') {
      return (
        <PantallaEtiquetas
          alElegir={({ clave, nombre }) => {
            filtrar({ por: 'etiqueta', clave, nombre });
            aLaLista();
          }}
          alBuscar={alBuscar}
          alVolver={aLaLista}
        />
      );
    }
    return (
      <PantallaDiario
        {...comun}
        filtro={filtro}
        alFiltrar={filtrar}
        sitio={sitio}
        alBuscar={alBuscar}
        alVerCalendario={() => setVista({ nombre: 'calendario', dia: fechaDeHoy() })}
        alVerEtiquetas={() => setVista({ nombre: 'etiquetas' })}
      />
    );
  }

  const { desde } = vista;
  const volver = (): void => setVista(desde);

  return (
    <FormularioAbierto
      tipo="journal_entries"
      clave={vista.clave}
      esquema={esquemaFormularioEntrada}
      registro={vista.entrada}
      buscar={buscar}
      titulo={t('diario.titulo')}
      alVolver={volver}
      siNoEsta={
        vista.clave === CLAVE_NUEVO ? undefined : (
          <EstadoVacio icono="diario" mensaje={t('notificaciones.apertura.noExiste')} />
        )
      }
    >
      {({ registro: entrada, aMedias, marca }) => (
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
                dia={desde.nombre === 'calendario' ? desde.dia : undefined}
                sermon={{
                  elegir: (alElegir) => <ElegirSermon alElegir={alElegir} />,
                  puesto: (valor, alQuitar) => (
                    <SermonPuesto valor={valor} alQuitar={alQuitar} alAbrir={alAbrirSermon} />
                  ),
                }}
                alGuardar={async (borrador: BorradorEntrada) => {
                  await guardar.mutateAsync({ ...borrador, marca });
                  // A lo nuevo se vuelve para verlo: queda arriba, y no puede taparlo el filtro.
                  if (entrada === undefined) {
                    if (filtro !== null && !entraEn(filtro, borrador)) setFiltro(null);
                    sitioEntero.current = 0;
                    sitioFiltrado.current = 0;
                  }
                  // Y en el calendario, en el día en que ha quedado.
                  if (desde.nombre === 'calendario') {
                    setVista({ nombre: 'calendario', dia: borrador.fecha });
                  } else volver();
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

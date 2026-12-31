// Contenedor del módulo: conecta las pantallas puras con los hooks.
//
// Se puede llegar con un memorial ya abierto, que es el caso que da sentido al
// módulo: desde una oración respondida, con el título y las personas ya puestos.
// Quien viene de allí vuelve allí, y no a la lista.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ConAdjuntos } from '@modules/archivos/components/ConAdjuntos';
import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { usePeticiones } from '@modules/oracion/hooks/useOracion';
import { useNombresConocidos } from '@modules/personas/hooks/usePersonas';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import type { PorSeguir } from '@shared/navigation/tipos';

import { ElegirPeticion, PeticionDeOrigen } from '../components/PeticionDeOrigen';
import {
  useAlternarFavorito,
  useBuscarMemorial,
  useEliminarMemorial,
  useGuardarMemorial,
  useMemoriales,
} from '../hooks/useMemorial';
import {
  esquemaFormularioMemorial,
  type BorradorMemorial,
  type FormularioMemorial,
  type Memorial,
} from '../models/memorial';
import { porAno, soloFavoritos as filtrarFavoritos } from '../use-cases/gestionMemoriales';
import { PantallaEditarMemorial } from './PantallaEditarMemorial';
import { PantallaMemorial } from './PantallaMemorial';

type Vista =
  | { readonly nombre: 'lista' }
  | {
      readonly nombre: 'editar';
      readonly clave: string;
      readonly memorial?: Memorial | BorradorMemorial;
    };

/** Dos oraciones respondidas son dos memoriales: cada uno, con su borrador. Dos metas, igual. */
const DE_UNA_PETICION = 'peticion:';
const DE_UNA_META = 'meta:';
/** Lo que pasó una de las veces que se predicó. */
const DE_UNA_VEZ = 'vez:';
/** Un plan de lectura que se terminó. */
const DE_UN_PLAN = 'plan:';
/** Una deuda que se terminó de pagar, o un ahorro cumplido. */
const DE_LAS_FINANZAS = 'finanza:';
const claveDe = ({
  id,
  peticionId = null,
  metaId,
  vezId,
  planId,
  finanzaId,
}: BorradorMemorial): string =>
  id ??
  (peticionId !== null
    ? DE_UNA_PETICION + peticionId
    : metaId !== undefined
      ? DE_UNA_META + metaId
      : vezId !== undefined
        ? DE_UNA_VEZ + vezId
        : planId !== undefined
          ? DE_UN_PLAN + planId
          : finanzaId !== undefined
            ? DE_LAS_FINANZAS + finanzaId
            : CLAVE_NUEVO);
const esClaveDeNuevo = (clave: string): boolean =>
  clave === CLAVE_NUEVO ||
  [DE_UNA_PETICION, DE_UNA_META, DE_UNA_VEZ, DE_UN_PLAN, DE_LAS_FINANZAS].some((de) =>
    clave.startsWith(de),
  );

export interface PropsMemorialContenedor {
  /** Con qué abrir directamente el editor. Al cerrarlo se regresa. */
  readonly borradorInicial?: Memorial | BorradorMemorial;
  /** Lo que se quiere abrir al llegar: algo a medias, o encontrado al buscar. */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  /** Al abrirse el editor y cada vez que cambia si hay algo sin guardar. */
  readonly alTocar?: (sinGuardar: boolean) => void;
  /** Ya está guardado, antes de regresar. Para quien quiere acordarse de cuál fue. */
  readonly alGuardado?: (id: string) => Promise<void>;
}

export function MemorialContenedor({
  borradorInicial,
  porSeguir,
  alRegresar,
  alTocar,
  alGuardado,
}: PropsMemorialContenedor = {}) {
  const { t } = useTranslation();
  const [vista, setVista] = useState<Vista>(
    borradorInicial === undefined
      ? { nombre: 'lista' }
      : { nombre: 'editar', clave: claveDe(borradorInicial), memorial: borradorInicial },
  );
  const [favoritos, setFavoritos] = useState(false);
  const sitio = useRef(0);

  const consulta = useMemoriales();
  // Solo para decir de cuál viene cada uno: si no se pueden leer, se dice sin su nombre.
  const peticiones = usePeticiones();
  const conocidos = useNombresConocidos();
  const buscar = useBuscarMemorial();
  const guardar = useGuardarMemorial();
  const alternar = useAlternarFavorito();
  const eliminar = useEliminarMemorial();

  const abrir = (memorial?: Memorial): void => {
    alternar.reset();
    setVista({
      nombre: 'editar',
      ...(memorial === undefined ? { clave: CLAVE_NUEVO } : { clave: memorial.id, memorial }),
    });
  };
  const volver = (): void => {
    if (borradorInicial !== undefined && alRegresar !== undefined) alRegresar();
    else setVista({ nombre: 'lista' });
  };

  usePorSeguir(porSeguir, (clave) => setVista({ nombre: 'editar', clave }), {
    abierto: vista.nombre !== 'lista',
  });
  useRegresar(porSeguir, vista.nombre === 'lista', alRegresar);

  if (vista.nombre === 'lista') {
    const sinCargar = cargaFallida(consulta);
    if (sinCargar !== null) {
      return <PantallaConError titulo={t('memorial.titulo')} carga={sinCargar} />;
    }

    return (
      <PantallaMemorial
        tramos={porAno(filtrarFavoritos(consulta.data?.memoriales ?? [], favoritos))}
        ilegibles={consulta.data?.ilegibles ?? 0}
        soloFavoritos={favoritos}
        peticionDe={(id) => peticiones.data?.peticiones.find((una) => una.id === id)?.titulo}
        cargando={consulta.isPending}
        fallo={falloDeLoUltimo([alternar, 'errores.cambio'])}
        sitio={sitio}
        alCrear={() => abrir()}
        alAbrir={abrir}
        alAlternarFavorito={(id) => alternar.mutate(id)}
        alFiltrar={setFavoritos}
      />
    );
  }

  return (
    <FormularioAbierto<FormularioMemorial, Memorial | BorradorMemorial>
      tipo="memorials"
      clave={vista.clave}
      esquema={esquemaFormularioMemorial}
      registro={vista.memorial}
      buscar={buscar}
      titulo={t('memorial.titulo')}
      alVolver={volver}
      siNoEsta={
        esClaveDeNuevo(vista.clave) ? undefined : (
          <EstadoVacio icono="memorial" mensaje={t('notificaciones.apertura.noExiste')} />
        )
      }
      {...(alTocar === undefined ? {} : { alTocar })}
    >
      {({ registro: memorial, aMedias, marca }) => (
        <ConAdjuntos
          origen="memorial"
          registroId={memorial?.id}
          clave={vista.clave}
          aMedias={aMedias}
        >
          {(conEllos) => (
            <PantallaEditarMemorial
              {...(memorial === undefined ? {} : { memorial })}
              {...conEllos}
              conocidos={conocidos}
              peticion={{
                campo: (valor, acciones) => <PeticionDeOrigen valor={valor} {...acciones} />,
                elegir: (alElegir) => <ElegirPeticion alElegir={alElegir} />,
              }}
              alGuardar={async (borrador: BorradorMemorial) => {
                const { id } = await guardar.mutateAsync({ ...borrador, marca });
                await alGuardado?.(id);
                volver();
              }}
              alCancelar={volver}
              {...(memorial?.id === undefined
                ? {}
                : {
                    alEliminar: async (id: string) => {
                      await eliminar.mutateAsync(id);
                      volver();
                    },
                  })}
            />
          )}
        </ConAdjuntos>
      )}
    </FormularioAbierto>
  );
}

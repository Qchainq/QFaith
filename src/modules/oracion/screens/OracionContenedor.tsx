// Contenedor del módulo: conecta las pantallas puras con los hooks.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ConAdjuntos } from '@modules/archivos/components/ConAdjuntos';
import { useAdjuntosDelFormulario } from '@modules/archivos/hooks/useAdjuntosDelFormulario';
import { useLosAcompanamientos } from '@modules/acompanamiento/hooks/useRegistros';
import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { CompartirContenedor } from '@modules/iglesia/screens/CompartirContenedor';
import { BotonMemorial } from '@modules/memorial/components/BotonMemorial';
import { useCuantosDePeticiones } from '@modules/memorial/hooks/useMemorial';
import type { BorradorMemorial, Memorial } from '@modules/memorial/models/memorial';
import { MemorialContenedor } from '@modules/memorial/screens/MemorialContenedor';
import { useAvisosDelFormulario } from '@modules/notificaciones/hooks/useAvisosDelFormulario';
import { recordatorioDePeticion } from '@modules/notificaciones/use-cases/recordatoriosConAviso';
import { useNombresConocidos } from '@modules/personas/hooks/usePersonas';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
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
  usePeticiones,
} from '../hooks/useOracion';
import {
  esClaveDeAvance,
  esquemaFormularioAvance,
  esquemaFormularioPeticion,
  peticionDelAvance,
  type BorradorPeticion,
  type EstadoPeticion,
  type Peticion,
} from '../models/peticion';
import { useOracionDeHoy } from '../hooks/useOracionDeHoy';
import { MomentoDeOrar, type PropsMomentoDeOrar } from './MomentoDeOrar';
import { OrarConGuia } from './OrarConGuia';
import { PantallaAvance } from './PantallaAvance';
import { PantallaListaOracion } from './PantallaListaOracion';
import { PantallaPeticion } from './PantallaPeticion';
import { PantallaVerPeticion, type PropsPantallaVerPeticion } from './PantallaVerPeticion';

/** Lo que se abre sobre la lista. Al cerrar una cosa se ve la de debajo. */
type Vista =
  | { readonly nombre: 'ver'; readonly id: string }
  /** Por las que se ora esta vez: siguen siendo esas aunque una se dé por respondida. */
  | { readonly nombre: 'orar'; readonly ids: readonly string[]; readonly va: number }
  /** Sin peticiones, o dejándolas para luego: la oración que se propone hoy. */
  | { readonly nombre: 'conGuia' }
  | {
      readonly nombre: 'escribir';
      readonly clave: string;
      readonly peticion?: Peticion;
      /** Por quién, si se viene de su ficha. */
      readonly con?: string | undefined;
    }
  | { readonly nombre: 'avance'; readonly id: string }
  | { readonly nombre: 'compartir'; readonly peticion: Peticion }
  | { readonly nombre: 'recordar'; readonly memorial: Memorial | BorradorMemorial };

/** Lo que se pide al llegar desde fuera: seguir escribiendo, o mirar. */
function vistasDe({ clave, escribir, con }: PorSeguir): readonly Vista[] {
  if (esClaveDeAvance(clave)) {
    const id = peticionDelAvance(clave);
    return [
      { nombre: 'ver', id },
      { nombre: 'avance', id },
    ];
  }
  return clave === CLAVE_NUEVO || escribir === true
    ? [{ nombre: 'escribir', clave, con }]
    : [{ nombre: 'ver', id: clave }];
}

export interface PropsOracionContenedor {
  /** Lo que se quiere abrir al llegar: algo a medias, o encontrado al buscar. */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  /** Abre un pasaje en la Biblia. Al cerrarlo se vuelve aquí, que sigue igual. */
  readonly alLeer?: (pasaje: Referencia) => void;
  readonly alBuscar?: () => void;
  readonly alVerMemorial?: () => void;
}

export function OracionContenedor({
  porSeguir,
  alRegresar,
  alLeer,
  alBuscar,
  alVerMemorial,
}: PropsOracionContenedor = {}) {
  const { t } = useTranslation();
  const [abiertas, setAbiertas] = useState<readonly Vista[]>([]);
  const vista = abiertas.at(-1);
  const [estado, setEstado] = useState<EstadoPeticion>('active');
  const sitio = useRef(0);
  const [sinGuardar, setSinGuardar] = useState(false);
  const consulta = usePeticiones();
  const enMemorial = useCuantosDePeticiones();
  const conocidos = useNombresConocidos();
  const oracionDeHoy = useOracionDeHoy();
  const { mios } = useLosAcompanamientos();
  const buscar = useBuscarPeticion();
  const guardar = useGuardarPeticion();
  const cambiarEstado = useCambiarEstadoPeticion();
  const eliminar = useEliminarPeticion();
  const anotar = useAnotarAvance();
  const { avisos, trasGuardar, olvidarFallo } = useAvisosDelFormulario();

  // La pestaña sigue montada, y puede haber otra petición abierta. Si solo se estaba
  // leyendo, se cambia por la que se pide.
  const seLee = vista?.nombre === 'ver' || vista?.nombre === 'orar' || vista?.nombre === 'conGuia';
  const abierto = vista !== undefined && !seLee;
  usePorSeguir(porSeguir, (_clave, pedido) => setAbiertas(vistasDe(pedido)), {
    abierto,
    sinGuardar,
  });
  useRegresar(porSeguir, vista === undefined, alRegresar);

  const abrir = (otra: Vista): void => setAbiertas((antes) => [...antes, otra]);
  const volver = (): void => {
    olvidarFallo();
    setSinGuardar(false);
    setAbiertas((antes) => antes.slice(0, -1));
  };

  if (vista === undefined) {
    return (
      <PantallaListaOracion
        estado={estado}
        alVerEstado={setEstado}
        sitio={sitio}
        enMemorial={enMemorial.data ?? 0}
        alVerMemorial={alVerMemorial}
        alCrear={() => abrir({ nombre: 'escribir', clave: CLAVE_NUEVO })}
        alAbrir={({ id }) => abrir({ nombre: 'ver', id })}
        alOrar={(peticiones) =>
          abrir({ nombre: 'orar', ids: peticiones.map(({ id }) => id), va: 0 })
        }
        oracionDeHoy={oracionDeHoy}
        alOrarConGuia={() => abrir({ nombre: 'conGuia' })}
        alBuscar={alBuscar}
      />
    );
  }

  if (vista.nombre === 'conGuia') return <OrarConGuia oracion={oracionDeHoy} alCerrar={volver} />;

  if (vista.nombre === 'compartir') {
    return (
      <CompartirContenedor
        peticion={vista.peticion}
        alTocar={setSinGuardar}
        alVolver={volver}
        nombreDeQuienAcompana={(id) => {
          const quien = mios.find((uno) => uno.acompanamientoId === id)?.quien ?? '';
          return quien === '' ? null : quien;
        }}
      />
    );
  }

  if (vista.nombre === 'recordar') {
    return (
      <MemorialContenedor
        borradorInicial={vista.memorial}
        alTocar={setSinGuardar}
        alRegresar={volver}
      />
    );
  }

  if (vista.nombre === 'escribir') {
    const { clave } = vista;
    return (
      <FormularioAbierto
        tipo="prayers"
        clave={clave}
        esquema={esquemaFormularioPeticion}
        registro={vista.peticion}
        buscar={buscar}
        titulo={t(clave === CLAVE_NUEVO ? 'oracion.nueva' : 'oracion.editar')}
        alVolver={volver}
        alTocar={setSinGuardar}
        siNoEsta={clave === CLAVE_NUEVO ? undefined : <NoEsta />}
      >
        {({ registro: peticion, aMedias, marca }) => (
          <ConAdjuntos origen="prayer" registroId={peticion?.id} clave={clave} aMedias={aMedias}>
            {(conEllos) => (
              <PantallaPeticion
                {...conEllos}
                {...(peticion === undefined ? {} : { peticion })}
                con={vista.con}
                conocidos={conocidos}
                avisos={avisos}
                alLeer={alLeer}
                alGuardar={async (borrador: BorradorPeticion) => {
                  const guardada = await guardar.mutateAsync({ ...borrador, marca });
                  await trasGuardar(recordatorioDePeticion(guardada));
                  // Lo nuevo queda arriba, y se vuelve a verlo.
                  if (peticion === undefined) {
                    sitio.current = 0;
                    setEstado('active');
                  }
                  volver();
                }}
                alCancelar={volver}
              />
            )}
          </ConAdjuntos>
        )}
      </FormularioAbierto>
    );
  }

  // Lo que queda va de peticiones que ya están guardadas, y se enseñan como estén
  // ahora: pueden cambiar mientras se miran.
  const sinCargar = consulta.isLoadingError ? cargaFallida(consulta) : null;
  if (sinCargar !== null) {
    return <PantallaConError titulo={t('oracion.titulo')} carga={sinCargar} alVolver={volver} />;
  }
  if (consulta.data === undefined) {
    return (
      <PantallaBase
        titulo={t('oracion.titulo')}
        mensajeCargando={t('oracion.cargando')}
        alVolver={volver}
      />
    );
  }
  const laDe = (id: string): Peticion | undefined =>
    consulta.data.peticiones.find((peticion) => peticion.id === id);

  if (vista.nombre === 'avance') {
    const { id } = vista;
    return (
      <FormularioAbierto<{ texto: string }, never>
        tipo="prayer_updates"
        clave={id}
        esquema={esquemaFormularioAvance}
        titulo={t('oracion.anotarAvance')}
        alVolver={volver}
        alTocar={setSinGuardar}
      >
        {({ aMedias }) => (
          <PantallaAvance
            titulo={laDe(id)?.titulo ?? null}
            aMedias={aMedias}
            alGuardar={async (texto) => {
              await anotar.mutateAsync({ peticionId: id, texto });
              volver();
            }}
            alCancelar={volver}
          />
        )}
      </FormularioAbierto>
    );
  }

  const conPeticion = (peticion: Peticion) => ({
    recuerdo: (
      <BotonMemorial
        peticion={peticion}
        alAbrir={(memorial) => abrir({ nombre: 'recordar', memorial })}
      />
    ),
    alAnotar: () => abrir({ nombre: 'avance', id: peticion.id }),
    alEditar: () => abrir({ nombre: 'escribir', clave: peticion.id, peticion }),
    alCambiarEstado: async (otro: EstadoPeticion) => {
      await cambiarEstado.mutateAsync({ id: peticion.id, estado: otro });
    },
  });

  if (vista.nombre === 'orar') {
    const { ids, va } = vista;
    // Se puede haber borrado una en otro teléfono mientras se ora.
    const cola = ids.map(laDe).filter((peticion) => peticion !== undefined);
    const peticion = cola[Math.min(va, cola.length - 1)];
    if (peticion !== undefined) {
      return (
        <Orar
          {...conPeticion(peticion)}
          peticion={peticion}
          numero={Math.min(va, cola.length - 1) + 1}
          total={cola.length}
          alAmen={() => {
            if (va + 1 >= cola.length) volver();
            else setAbiertas((antes) => [...antes.slice(0, -1), { ...vista, va: va + 1 }]);
          }}
          alLeer={alLeer}
          alCerrar={volver}
        />
      );
    }
  }

  const peticion = vista.nombre === 'ver' ? laDe(vista.id) : undefined;
  if (peticion === undefined) {
    return (
      <PantallaBase titulo={t('oracion.titulo')} alVolver={volver}>
        <NoEsta />
      </PantallaBase>
    );
  }
  return (
    <VerPeticion
      key={peticion.id}
      {...conPeticion(peticion)}
      peticion={peticion}
      alOrar={() => abrir({ nombre: 'orar', ids: [peticion.id], va: 0 })}
      alCompartir={() => abrir({ nombre: 'compartir', peticion })}
      alEliminar={async () => {
        await eliminar.mutateAsync(peticion.id);
        volver();
      }}
      alLeer={alLeer}
      alVolver={volver}
    />
  );
}

function NoEsta() {
  const { t } = useTranslation();
  return <EstadoVacio icono="oracion" mensaje={t('notificaciones.apertura.noExiste')} />;
}

/** Los avances de cada una se leen al llegar a ella. No se la hace esperar por ellos. */
function Orar(props: Omit<PropsMomentoDeOrar, 'ultimoAvance'>) {
  const avances = useAvances(props.peticion.id);
  return <MomentoDeOrar {...props} ultimoAvance={avances.data?.[0] ?? null} />;
}

/** Aparte porque sus fotos y sus avances solo se leen con ella delante. */
function VerPeticion(props: Omit<PropsPantallaVerPeticion, 'avances' | 'sinAvances' | 'adjuntos'>) {
  const { id } = props.peticion;
  const avances = useAvances(id);
  const adjuntos = useAdjuntosDelFormulario('prayer', id);
  return (
    <PantallaVerPeticion
      {...props}
      avances={avances.data ?? []}
      sinAvances={cargaFallida(avances)}
      adjuntos={adjuntos}
    />
  );
}

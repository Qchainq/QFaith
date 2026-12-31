// Contenedor de lo que se prepara para predicar o enseñar: la lista, y lo que hay abierto
// encima.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAhora } from '@modules/agenda/hooks/useAhora';
import { useLetraAlLeer } from '@modules/biblia/hooks/useLetraAlLeer';
import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { MemorialContenedor } from '@modules/memorial/screens/MemorialContenedor';
import { useAvisosDelFormulario } from '@modules/notificaciones/hooks/useAvisosDelFormulario';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { cargaFallida } from '@shared/errores/fallos';
import type { PorSeguir } from '@shared/navigation/tipos';
import type { Vez } from '@shared/services/contenido/predicacion';
import type { Referencia } from '@shared/services/contenido/referencia';
import { ProveedorTono } from '@shared/theme/ProveedorTema';

import { SIN_LEER } from '../components/HojaDelPasaje';
import { TiempoDelTaller, type PropsTiempoDelTaller } from '../components/TiempoDelTaller';
import { useLoQueNoSeGuardo } from '../hooks/useLoQueNoSeGuardo';
import { useLoQueQuedoAMedias } from '../hooks/useLoQueQuedoAMedias';
import {
  useCrearPredicacion,
  useEliminarPredicacion,
  usePredicaciones,
  useUsarOtraVez,
} from '../hooks/usePredicaciones';
import {
  useApartarTiempo,
  useMinutosApartados,
  useTiempoApartado,
  type RatosApartados,
} from '../hooks/useTiempoParaPreparar';
import { leerClaveDeIlustracion, leerClaveDelPulpito, leerClaveDeParte } from '../models/clave';
import { esquemaFormularioEmpezar } from '../models/formularioEmpezar';
import { TIPO_PREDICACION } from '../repositories/repositorioPredicaciones';
import { avisoPedido } from '../use-cases/cuandoEscrito';
import type { Parada } from '../use-cases/paradas';
import { otraDeLaSerie, serieDe, seriesDe } from '../use-cases/series';
import { IlustracionesContenedor } from './IlustracionesContenedor';
import { PantallaBosquejo, type ComoSeDejo } from './PantallaBosquejo';
import { PantallaDatos } from './PantallaDatos';
import { PantallaDespues } from './PantallaDespues';
import { PantallaEmpezar, type LoQueYaSeSabe } from './PantallaEmpezar';
import { PantallaEnsayo } from './PantallaEnsayo';
import { PantallaEstudio } from './PantallaEstudio';
import { PantallaIdea } from './PantallaIdea';
import { PantallaLeerBosquejo } from './PantallaLeerBosquejo';
import { AL_EMPEZAR, DE_UNA_VEZ, PantallaListaPredicaciones } from './PantallaListaPredicaciones';
import { PantallaPasaje } from './PantallaPasaje';
import { PantallaPasos } from './PantallaPasos';
import { PantallaPulpito } from './PantallaPulpito';
import { PantallaSerie } from './PantallaSerie';
import { PantallaTaller, type PropsPantallaTaller } from './PantallaTaller';
import { ApartarTiempoContenedor, TiempoApartadoContenedor } from './TiempoContenedor';

/** Lo que se abre sobre la lista. Al cerrar una cosa se ve la de debajo. */
type Vista =
  /** «¿De qué vas a hablar?». */
  | {
      readonly nombre: 'empezar';
      readonly dia?: string | undefined;
      readonly yaSeSabe?: LoQueYaSeSabe;
    }
  /** Una por dentro: el camino. `conDia`: el que se le acaba de dar aquí. */
  | {
      readonly nombre: 'ver';
      readonly id: string;
      readonly recienSacada?: true;
      readonly conDia?: string | undefined;
      readonly recien?: RatosApartados | undefined;
    }
  /** El tiempo apartado para prepararla. */
  | { readonly nombre: 'tiempo'; readonly id: string; readonly recien?: RatosApartados | undefined }
  | { readonly nombre: 'apartar'; readonly id: string }
  | { readonly nombre: 'parada'; readonly id: string; readonly parada: Parada }
  | { readonly nombre: 'datos'; readonly id: string }
  | { readonly nombre: 'pasos'; readonly id: string }
  | { readonly nombre: 'pulpito'; readonly id: string }
  | { readonly nombre: 'leer'; readonly id: string }
  /** `segundos`: lo que duró en el púlpito, si se viene de él. `vezId`: la que se miraba. */
  | {
      readonly nombre: 'despues';
      readonly id: string;
      readonly segundos?: number;
      readonly vezId?: string;
    }
  /** Una de las veces que se dio, para el Memorial. */
  | { readonly nombre: 'recordar'; readonly id: string; readonly vez: Vez }
  | { readonly nombre: 'serie'; readonly serie: string }
  /** `clave`: la que se abre, `CLAVE_NUEVO` para apuntar otra, o `null` para verlas todas. */
  | { readonly nombre: 'ilustraciones'; readonly clave: string | null };

/**
 * Lo que se pide al llegar desde fuera. Lo que quedó sin guardar en una parada es de su
 * predicación: se abre ella, y ahí sigue. La que se estaba dando, encima de su camino.
 */
function vistasDe({ clave, dia }: PorSeguir): readonly Vista[] {
  if (clave === CLAVE_NUEVO) return [{ nombre: 'empezar', dia }];
  const ilustracion = leerClaveDeIlustracion(clave);
  if (ilustracion !== null) return [{ nombre: 'ilustraciones', clave: ilustracion }];
  const enElPulpito = leerClaveDelPulpito(clave);
  if (enElPulpito !== null) {
    return [
      { nombre: 'ver', id: enElPulpito },
      { nombre: 'pulpito', id: enElPulpito },
    ];
  }
  return [{ nombre: 'ver', id: leerClaveDeParte(clave)?.id ?? clave }];
}

export interface PropsPredicacionesContenedor {
  /** Lo que se quiere abrir al llegar: algo a medias, encontrado al buscar, o una nueva. */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  readonly alBuscar?: () => void;
  /** Abre un pasaje en la Biblia. Al cerrarlo se vuelve aquí, que sigue igual. */
  readonly alLeer?: (pasaje: Referencia) => void;
  /** Una cita nueva en la Agenda. Al cerrarla, igual. */
  readonly alCitar?: () => void;
  /** Una que ya está en ella. */
  readonly alAbrirCita?: (id: string) => void;
}

export function PredicacionesContenedor({
  porSeguir,
  alRegresar,
  alBuscar,
  alLeer,
  alCitar,
  alAbrirCita,
}: PropsPredicacionesContenedor) {
  const { t } = useTranslation();
  const [abiertas, setAbiertas] = useState<readonly Vista[]>([]);
  const vista = abiertas.at(-1);
  const [seVen, setSeVen] = useState(AL_EMPEZAR);
  const sitio = useRef(0);
  const comoSeDejaron = useRef(new Map<string, ComoSeDejo>());
  const porDondeSeLee = useRef(SIN_LEER());
  const [sinGuardar, setSinGuardar] = useState(false);
  const ahora = useAhora();
  const [letra, cambiarLetra] = useLetraAlLeer();
  const consulta = usePredicaciones();
  const crear = useCrearPredicacion();
  const usarOtraVez = useUsarOtraVez();
  const eliminar = useEliminarPredicacion();
  const apartado = useMinutosApartados();
  const { avisos, trasGuardar, olvidarFallo } = useAvisosDelFormulario();

  // Puede haber otra abierta. Si solo se estaba mirando, se cambia por la que se pide; si tiene
  // algo escrito, espera a que se cierre.
  usePorSeguir(porSeguir, (_clave, pedido) => setAbiertas(vistasDe(pedido)), {
    abierto: vista !== undefined,
    sinGuardar,
  });
  useRegresar(porSeguir, vista === undefined, alRegresar);

  const abrir = (otra: Vista): void =>
    // Al volver, lo recién sacado de otra ya no es nuevo, ni lo que se acababa de apartar.
    setAbiertas((antes) => [
      ...antes.map((una) =>
        una.nombre === 'ver' || una.nombre === 'tiempo' ? { nombre: una.nombre, id: una.id } : una,
      ),
      otra,
    ]);
  /** En el sitio de la que se ve: volver lleva a la de debajo, y no a otra parecida. */
  const cambiarPor = (otra: Vista): void => {
    setSinGuardar(false);
    setAbiertas((antes) => [...antes.slice(0, -1), otra]);
  };
  const volver = (): void => {
    olvidarFallo();
    setSinGuardar(false);
    setAbiertas((antes) => antes.slice(0, -1));
  };
  /** Lo que acaba de pasarle a una, para decirlo en lo que queda a la vista de ella. */
  const contarDe = (
    cual: string,
    que: { readonly conDia?: string; readonly recien?: RatosApartados | undefined },
  ): void =>
    setAbiertas((antes) =>
      antes.map((una, i) =>
        i === antes.length - 1 &&
        (una.nombre === 'ver' || una.nombre === 'tiempo') &&
        una.id === cual
          ? { nombre: una.nombre, id: una.id, ...que }
          : una,
      ),
    );

  if (vista?.nombre === 'empezar') {
    const { dia, yaSeSabe } = vista;
    return (
      <FormularioAbierto
        tipo={TIPO_PREDICACION}
        clave={CLAVE_NUEVO}
        esquema={esquemaFormularioEmpezar}
        titulo={t('predicaciones.formulario.nueva')}
        alVolver={volver}
        alTocar={setSinGuardar}
      >
        {({ aMedias }) => (
          <PantallaEmpezar
            dia={dia}
            yaSeSabe={yaSeSabe}
            aMedias={aMedias}
            avisos={avisos}
            alEmpezar={async (nueva, soloIdea) => {
              const guardada = await crear.mutateAsync(nueva);
              await trasGuardar(avisoPedido(guardada, new Date()));
              olvidarFallo();
              // Una idea se apunta y ya está. Lo demás se empieza a preparar.
              if (soloIdea) volver();
              else {
                cambiarPor({ nombre: 'ver', id: guardada.id, conDia: guardada.fecha ?? undefined });
              }
            }}
            alCancelar={volver}
          />
        )}
      </FormularioAbierto>
    );
  }

  const titulo = t('predicaciones.titulo');
  const salida = vista === undefined ? {} : { alVolver: volver };
  const sinCargar = cargaFallida(consulta);
  if (sinCargar !== null) return <PantallaConError titulo={titulo} carga={sinCargar} {...salida} />;
  if (consulta.data === undefined) {
    return (
      <PantallaBase titulo={titulo} mensajeCargando={t('predicaciones.cargando')} {...salida} />
    );
  }
  const { todos, ilustraciones, ilegibles } = consulta.data;

  if (vista === undefined) {
    return (
      <PantallaListaPredicaciones
        predicaciones={todos}
        ilegibles={ilegibles}
        ahora={ahora}
        apartado={apartado}
        seVen={seVen}
        alVerMas={(grupo) => setSeVen({ ...seVen, [grupo]: seVen[grupo] + DE_UNA_VEZ })}
        sitio={sitio}
        alCrear={() => abrir({ nombre: 'empezar' })}
        alAbrir={(id) => abrir({ nombre: 'ver', id })}
        alAbrirSerie={(serie) => abrir({ nombre: 'serie', serie })}
        alVerIlustraciones={() => abrir({ nombre: 'ilustraciones', clave: null })}
        alBuscar={alBuscar}
      />
    );
  }

  if (vista.nombre === 'serie') {
    const serie = serieDe(todos, vista);
    // Se le ha cambiado el nombre a la última que quedaba.
    if (serie === null) {
      return (
        <PantallaBase titulo={vista.serie} alVolver={volver}>
          <NoEsta />
        </PantallaBase>
      );
    }
    return (
      <PantallaSerie
        serie={serie}
        ahora={ahora}
        alAbrir={(cual) => abrir({ nombre: 'ver', id: cual })}
        alEmpezarOtra={() => {
          const { hora, ...comun } = otraDeLaSerie(serie);
          abrir({ nombre: 'empezar', yaSeSabe: { ...comun, hora: hora ?? '' } });
        }}
        alVolver={volver}
      />
    );
  }

  if (vista.nombre === 'ilustraciones') {
    return (
      <IlustracionesContenedor
        ilustraciones={ilustraciones}
        predicaciones={todos}
        porAbrir={vista.clave}
        alAbrirPredicacion={(cual) => abrir({ nombre: 'ver', id: cual })}
        alTocar={setSinGuardar}
        alLeer={alLeer}
        alVolver={volver}
      />
    );
  }

  // Se enseña como esté ahora: puede cambiar en otro teléfono mientras se mira.
  const { id } = vista;
  const predicacion = todos.find((una) => una.id === id);
  if (predicacion === undefined) {
    return (
      <PantallaBase titulo={titulo} alVolver={volver}>
        <NoEsta />
      </PantallaBase>
    );
  }
  if (vista.nombre === 'leer') {
    return (
      <PantallaLeerBosquejo
        predicacion={predicacion}
        letra={letra}
        alCambiarLetra={cambiarLetra}
        alLeer={alLeer}
        alVolver={volver}
      />
    );
  }
  const sacarOtra = async (): Promise<void> => {
    const nueva = await usarOtraVez.mutateAsync(id);
    // Encima de la lista, y no de la de antes: se parecen, y volver a ella confundiría.
    setAbiertas([{ nombre: 'ver', id: nueva.id, recienSacada: true }]);
  };
  if (vista.nombre === 'parada') {
    const deLaParada = {
      predicacion,
      alTocar: setSinGuardar,
      alLeer,
      alIr: (parada: Parada) => cambiarPor({ nombre: 'parada', id, parada }),
      alVolver: volver,
    };
    switch (vista.parada) {
      case 'pasaje':
        return <PantallaPasaje key={id} {...deLaParada} />;
      case 'estudio':
        return <PantallaEstudio key={id} {...deLaParada} porDondeSeLee={porDondeSeLee} />;
      case 'idea':
        return <PantallaIdea key={id} {...deLaParada} />;
      case 'bosquejo':
        return (
          <PantallaBosquejo
            key={id}
            {...deLaParada}
            ilustraciones={ilustraciones}
            alVerIlustraciones={() => abrir({ nombre: 'ilustraciones', clave: null })}
            alAbrirOtra={(otra) => abrir({ nombre: 'ver', id: otra })}
            comoSeDejaron={comoSeDejaron}
          />
        );
      case 'ensayo':
        return (
          <PantallaEnsayo key={id} {...deLaParada} letra={letra} alCambiarLetra={cambiarLetra} />
        );
    }
  }
  if (vista.nombre === 'datos') {
    return (
      <PantallaDatos
        key={id}
        predicacion={predicacion}
        series={seriesDe(todos).map(({ nombre }) => nombre)}
        avisos={avisos}
        alTocar={setSinGuardar}
        alVolver={(pedido, conDia) => {
          void trasGuardar(pedido);
          volver();
          if (conDia !== undefined) contarDe(id, { conDia });
        }}
      />
    );
  }
  if (vista.nombre === 'tiempo') {
    return (
      <TiempoApartadoContenedor
        key={id}
        predicacion={predicacion}
        ahora={ahora}
        recien={vista.recien}
        alApartarse={(recien) => contarDe(id, { recien })}
        alApartar={() => abrir({ nombre: 'apartar', id })}
        alAbrirRato={alAbrirCita}
        alVolver={volver}
      />
    );
  }
  if (vista.nombre === 'apartar') {
    return (
      <ApartarTiempoContenedor
        key={id}
        predicacion={predicacion}
        ahora={ahora}
        avisos={avisos}
        alApartarse={async (recien, pedido) => {
          await trasGuardar(pedido);
          volver();
          contarDe(id, { recien });
        }}
        alVolver={volver}
      />
    );
  }
  if (vista.nombre === 'pasos') {
    return (
      <PantallaPasos
        key={id}
        predicacion={predicacion}
        ahora={ahora}
        alTocar={setSinGuardar}
        alVolver={volver}
      />
    );
  }
  if (vista.nombre === 'pulpito') {
    return (
      <PantallaPulpito
        key={id}
        predicacion={predicacion}
        letra={letra}
        alCambiarLetra={cambiarLetra}
        alTerminar={(segundos) => cambiarPor({ nombre: 'despues', id, segundos })}
        alLeerSeguido={() => cambiarPor({ nombre: 'leer', id })}
        alVolver={volver}
      />
    );
  }
  if (vista.nombre === 'recordar') {
    const { fecha, comoFue, id: vezId } = vista.vez;
    return (
      <ProveedorTono tono="dorado">
        <MemorialContenedor
          borradorInicial={{
            vezId,
            titulo: predicacion.titulo,
            relato: comoFue,
            personas: [],
            ocurrioEl: fecha,
          }}
          alTocar={setSinGuardar}
          alRegresar={volver}
        />
      </ProveedorTono>
    );
  }
  if (vista.nombre === 'despues') {
    return (
      <PantallaDespues
        key={id}
        predicacion={predicacion}
        segundos={vista.segundos ?? null}
        vezId={vista.vezId}
        alTocar={setSinGuardar}
        alCitar={alCitar}
        // Aquí mismo, y no por la navegación: lo que se cuenta no puede ir escrito en una ruta.
        alRecordar={(vez) => {
          cambiarPor({ ...vista, vezId: vez.id });
          abrir({ nombre: 'recordar', id, vez });
        }}
        alUsarOtraVez={sacarOtra}
        alVolver={volver}
      />
    );
  }
  return (
    <Camino
      key={id}
      predicacion={predicacion}
      ahora={ahora}
      recienSacada={vista.recienSacada === true}
      conDia={vista.conDia}
      recien={vista.recien}
      alApartarse={(recien) => contarDe(id, { recien })}
      alVerlo={() => abrir({ nombre: 'tiempo', id })}
      alApartar={() => abrir({ nombre: 'apartar', id })}
      trabajando={usarOtraVez.isPending || eliminar.isPending}
      alIr={(parada) => abrir({ nombre: 'parada', id, parada })}
      alCambiarDatos={() => abrir({ nombre: 'datos', id })}
      alVerPasos={() => abrir({ nombre: 'pasos', id })}
      alVerSerie={() => abrir({ nombre: 'serie', serie: predicacion.serie })}
      alPredicar={() => abrir({ nombre: 'pulpito', id })}
      alLeerSeguido={() => abrir({ nombre: 'leer', id })}
      alContar={() => abrir({ nombre: 'despues', id })}
      alUsarOtraVez={sacarOtra}
      alEliminar={async () => {
        await eliminar.mutateAsync(id);
        volver();
      }}
      alVolver={volver}
    />
  );
}

function Camino({
  conDia,
  recien,
  alApartarse,
  alVerlo,
  alApartar,
  alEliminar,
  ...props
}: Omit<PropsPantallaTaller, 'recuperado' | 'sinGuardar' | 'tiempo' | 'ratos' | 'alEliminar'> &
  Omit<PropsTiempoDelTaller, 'predicacion' | 'ahora'> & {
    readonly alEliminar: () => Promise<void>;
  }) {
  const { predicacion, ahora } = props;
  const { id } = predicacion;
  const recuperado = useLoQueQuedoAMedias(id);
  const [sinGuardar] = useLoQueNoSeGuardo(id);
  const tiempo = useTiempoApartado(predicacion, ahora);
  const { quitar } = useApartarTiempo(predicacion, ahora);
  const quedan = tiempo === null ? [] : [...tiempo.porVenir, ...tiempo.fuera];
  return (
    <PantallaTaller
      {...props}
      recuperado={recuperado}
      sinGuardar={sinGuardar}
      ratos={quedan.length}
      alEliminar={async (conSusRatos) => {
        // Antes que ella: si algo falla, sigue aquí para volver a intentarlo.
        if (conSusRatos) await quitar(quedan);
        await alEliminar();
      }}
      tiempo={
        <TiempoDelTaller
          {...{ predicacion, ahora, conDia, recien, alApartarse, alVerlo, alApartar }}
        />
      }
    />
  );
}

function NoEsta() {
  const { t } = useTranslation();
  return (
    <EstadoVacio icono="predicacion" tinte="azul" mensaje={t('notificaciones.apertura.noExiste')} />
  );
}

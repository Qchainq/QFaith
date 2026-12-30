// Contenedor del módulo: conecta las pantallas puras con los hooks.
import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';

import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { configuracion } from '@shared/constants/configuracion';
import { cargaFallida, falloDeLoUltimo, mensajeDeFallo } from '@shared/errores/fallos';
import type { PorSeguir } from '@shared/navigation/tipos';
import { tituloDeCapitulo } from '@shared/services/contenido/referencia';

import {
  useLibros,
  useMarcadores,
  useTraducciones,
  useTraduccionesAlDia,
} from '../hooks/useBiblia';
import { useBibliasEnElTelefono } from '../hooks/useBibliaGuardada';
import { useLecturas } from '../hooks/useLecturas';
import { useOtraDondeLeer, type EnVezDe } from '../hooks/useOtraDondeLeer';
import { useEnQueSeLee } from '../hooks/useTraduccionPreferida';
import {
  capitulosLeidos,
  claveDeLugar,
  lasDemas,
  lugarDeClave,
  porDondeSeguir,
  vecinosDe,
  versiculoDeClave,
  vieneDeFuera,
  type Libro,
  type Lugar,
} from '../models/biblia';
import type { FiltroDeLoGuardado } from '../models/guardado';
import { GuardadoContenedor, useLoGuardado } from './GuardadoContenedor';
import { HistorialContenedor } from './HistorialContenedor';
import { LecturaContenedor } from './LecturaContenedor';
import { NotaContenedor, type CualNota } from './NotaContenedor';
import { PantallaCapitulos } from './PantallaCapitulos';
import { PantallaLibros } from './PantallaLibros';
import { PantallaTraducciones } from './PantallaTraducciones';

export interface PropsBibliaContenedor {
  /** Lo que se quiere abrir al llegar: algo a medias, o encontrado al buscar. */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  readonly alBuscar?: () => void;
}

/** `desde` es de dónde se ha llegado, que es a donde se vuelve. */
type Vista =
  | { readonly nombre: 'libros' }
  | { readonly nombre: 'historial' }
  | { readonly nombre: 'guardado' }
  | { readonly nombre: 'traducciones'; readonly desde: Vista }
  | { readonly nombre: 'capitulos'; readonly libro: string; readonly desde: Vista }
  | { readonly nombre: 'nota'; readonly cual: CualNota; readonly desde: Vista }
  | {
      readonly nombre: 'lectura';
      readonly lugar: Lugar;
      readonly enVezDe?: EnVezDe | undefined;
      /** El versículo por el que se abre, si no es por el principio. */
      readonly empezarEn?: number | undefined;
      /** Sin decirlo, de elegir libro y capítulo. */
      readonly desde?: Vista | undefined;
    };
type Lectura = Extract<Vista, { nombre: 'lectura' }>;

const LOS_LIBROS: Vista = { nombre: 'libros' };
const LO_GUARDADO: Vista = { nombre: 'guardado' };
const EL_HISTORIAL: Vista = { nombre: 'historial' };
const SOLO_LAS_DESCARGADAS = 'biblia.descarga.soloLasDescargadas';

/** Elegir entre un solo capítulo no es elegir. */
const hayQueElegir = (libro: Libro): boolean => libro.capitulos > 1;

/** Es un capítulo o una nota, o algo que se ha abierto desde ellos sin dejarlos. */
function sigueAbierto(vista: Vista): boolean {
  if (vista.nombre === 'lectura' || vista.nombre === 'nota') return true;
  return 'desde' in vista && vista.desde !== undefined && sigueAbierto(vista.desde);
}

/** En la que se quería leer, aunque se esté leyendo en otra. */
const laPedida = ({ lugar, enVezDe }: Lectura): string =>
  enVezDe?.traduccionId ?? lugar.traduccionId;

export function BibliaContenedor({ porSeguir, alRegresar, alBuscar }: PropsBibliaContenedor = {}) {
  const { t } = useTranslation();
  const [vista, setVista] = useState<Vista>(LOS_LIBROS);
  const [sinGuardar, setSinGuardar] = useState(false);
  const [filtro, setFiltro] = useState<FiltroDeLoGuardado>('todo');
  const [testamento, setTestamento] = useState<Libro['testamento'] | null>(null);

  const deFuera = useTraducciones();
  const enElTelefono = useBibliasEnElTelefono();
  useTraduccionesAlDia(vista.nombre === 'traducciones');
  const lecturas = useLecturas();
  const marcadores = useMarcadores();
  const guardado = useLoGuardado('todo');

  // En cuál se lee al entrar. Abrir algo en otra no la cambia: solo la cambia elegirla.
  const enQueSeLee = useEnQueSeLee();
  const { traducciones, enCual: enCualSeLee, elegida, alElegir, sinConexion } = enQueSeLee;
  const enOrden = enCualSeLee?.enOrden ?? [];
  const activa = enOrden[0]?.traduccion ?? null;
  const traduccionId = activa?.id ?? null;
  // Todo se pide en la elegida, también si ahora no se puede: así, en cuanto se pueda, lo
  // siguiente vuelve a ser suyo.
  const enLaQueSeQuiere = enCualSeLee?.enVezDe?.id ?? traduccionId;
  /**
   * Quien no ha elegido nunca tiene una puesta igual. Se da por elegida en cuanto otra podría
   * ocupar su sitio: donde se descargan, y al leer algo de otra.
   */
  const quedarseConLaPuesta = (): void => {
    if (elegida === null && activa !== null) alElegir(activa);
  };

  // Una vez se empieza a leer en otra se queda: volver a la suya con el texto delante
  // movería lo que se lee.
  const leyendo = vista.nombre === 'lectura' ? vista : null;
  const { otra, mirando } = useOtraDondeLeer(
    leyendo === null || leyendo.enVezDe !== undefined ? null : leyendo.lugar,
    enQueSeLee,
  );
  if (leyendo !== null && otra !== null) setVista({ ...leyendo, ...otra });

  /** En la que se están viendo los libros y los capítulos. */
  const laDe = (cual: Vista): string | null => {
    if (cual.nombre === 'lectura') return cual.lugar.traduccionId;
    return 'desde' in cual && cual.desde !== undefined ? laDe(cual.desde) : traduccionId;
  };
  const laQueSeVe = laDe(vista);
  const susLibros = useLibros(laQueSeVe);
  // Los de una se parecen mucho a los de otra. Mientras llegan, los de la que está aquí.
  const laDeAqui = enOrden.find(({ enElTelefono: estaAqui }) => estaAqui)?.traduccion.id ?? null;
  const losDeAqui = useLibros(susLibros.isPending ? laDeAqui : null);
  const libros = susLibros.isPending && losDeAqui.data !== undefined ? losDeAqui : susLibros;
  const abrirFuera = useMutation({ mutationFn: (enlace: string) => Linking.openURL(enlace) });

  const enLosLibros = useRef(0);
  const enLosCapitulos = useRef(0);
  const enLoGuardado = useRef(0);
  const enElHistorial = useRef(0);
  const enLaLectura = useRef(0);
  const libroElegido = useRef<string | null>(null);

  const irA = (otra: Vista): void => {
    enElTelefono.olvidarFallo();
    abrirFuera.reset();
    // El sitio en los capítulos es el de un libro. En otro no dice nada.
    if (otra.nombre === 'capitulos' && otra.libro !== libroElegido.current) {
      libroElegido.current = otra.libro;
      enLosCapitulos.current = 0;
    }
    if (otra.nombre === 'traducciones') quedarseConLaPuesta();
    setVista(otra);
  };
  const leer = (
    lugar: Lugar,
    como: Pick<Lectura, 'empezarEn' | 'desde' | 'enVezDe'> = {},
  ): void => {
    enLaLectura.current = 0;
    if (lugar.traduccionId !== traduccionId) quedarseConLaPuesta();
    irA({ nombre: 'lectura', lugar, ...como });
  };

  const esperar =
    traduccionId === null &&
    porSeguir?.clave.includes(':') === true &&
    lugarDeClave(porSeguir.clave).traduccionId === '';
  usePorSeguir(esperar ? undefined : porSeguir, (clave, { versiculo, escribir }) => {
    // La pestaña sigue montada, y puede haber otra cosa abierta. Si solo se estaba
    // leyendo, se cambia por lo que se pide; si hay algo escrito, no.
    if (vista.nombre === 'nota' && sinGuardar) return;
    // La de un capítulo dice cuál es. La de una nota es su identificador.
    if (!clave.includes(':')) {
      setVista({ nombre: 'nota', cual: { id: clave }, desde: LO_GUARDADO });
      return;
    }
    const { traduccionId: suya, ...donde } = lugarDeClave(clave);
    const lugar = { traduccionId: suya === '' ? (enLaQueSeQuiere ?? '') : suya, ...donde };
    enLaLectura.current = 0;
    if (lugar.traduccionId !== traduccionId) quedarseConLaPuesta();
    setVista(
      escribir === true
        ? {
            nombre: 'nota',
            cual: { lugar, versiculo: versiculoDeClave(clave) },
            desde: { nombre: 'lectura', lugar },
          }
        : { nombre: 'lectura', lugar, empezarEn: versiculo },
    );
  });
  const olvidarDeDonde = useRegresar(porSeguir, !sigueAbierto(vista), alRegresar);

  const libroCon = (codigo: string): Libro | undefined =>
    libros.data?.find((uno) => uno.codigo === codigo);
  const nombreDe = (cual: Lugar): string => tituloDeCapitulo(t, cual, libroCon(cual.libro)?.nombre);
  /** Puede haberse guardado en una que ya no se publica, o que ahora no llega. */
  const enCual = (suya: string | null): string | null => {
    const una = enOrden.find(({ traduccion }) => traduccion.id === suya);
    const [primera] = enOrden;
    const seLee = una?.enElTelefono === true || !sinConexion || primera?.enElTelefono !== true;
    return (seLee ? una : undefined)?.traduccion.id ?? primera?.traduccion.id ?? null;
  };
  const [ultima] = lecturas.data ?? [];
  const enQue = (id: string): string | undefined =>
    [...traducciones, ...(elegida === null ? [] : [elegida])].find((una) => una.id === id)?.nombre;

  if (vista.nombre === 'traducciones') {
    const { desde } = vista;
    const puesta = desde.nombre === 'lectura' ? laPedida(desde) : (elegida?.id ?? traduccionId);
    const faltan = cargaFallida(deFuera);
    return (
      <PantallaTraducciones
        traducciones={traducciones.map((una) => ({
          id: una.id,
          nombre: una.nombre,
          // El de las de fuera es su aviso de derechos entero. Se lee abajo, y al pie de cada
          // capítulo; aquí estorbaría para elegir.
          editor: vieneDeFuera(una) ? null : una.editor,
          enUso: una.id === puesta,
          situacion: enElTelefono.situacionDe(una),
          pidiendo: enElTelefono.pidiendo === una.id,
          motivo: enElTelefono.motivo,
          alElegir: () => {
            alElegir(una);
            // En el mismo capítulo, si se venía de leer.
            if (desde.nombre === 'lectura') {
              leer({ ...desde.lugar, traduccionId: una.id }, { desde: desde.desde });
              return;
            }
            irA(desde);
          },
          alDescargar: () => enElTelefono.pedir(una),
          alQuitar: () => enElTelefono.quitar(una.id),
          alSeguir: enElTelefono.seguir,
        }))}
        faltan={faltan === null ? null : { ...faltan, error: SOLO_LAS_DESCARGADAS }}
        fallo={enElTelefono.fallo ?? falloDeLoUltimo([abrirFuera, 'biblia.traducciones.sinAbrir'])}
        sobre={activa === null ? null : { ...activa, informacion: activa.informacion ?? null }}
        alAbrirApiBible={
          traducciones.some(vieneDeFuera)
            ? () => abrirFuera.mutate(configuracion.biblia.enlaceDeApiBible)
            : null
        }
        alVolver={() => irA(desde)}
      />
    );
  }

  const porElegir = vista.nombre === 'capitulos' ? libroCon(vista.libro) : undefined;
  if (vista.nombre === 'capitulos' && porElegir !== undefined && enLaQueSeQuiere !== null) {
    const { desde } = vista;
    const libro = porElegir.codigo;
    return (
      <PantallaCapitulos
        libro={porElegir}
        leidos={capitulosLeidos(marcadores.data ?? [], libro)}
        actual={
          desde.nombre === 'lectura'
            ? desde.lugar.capitulo
            : ultima?.libro === libro
              ? ultima.capitulo
              : undefined
        }
        sitio={enLosCapitulos}
        alElegir={(capitulo) => {
          // Quien pide otro capítulo ya no está en lo que vino a buscar.
          olvidarDeDonde();
          leer({
            traduccionId: desde.nombre === 'lectura' ? laPedida(desde) : enLaQueSeQuiere,
            libro,
            capitulo,
          });
        }}
        alVolver={() => irA(desde)}
      />
    );
  }

  if (vista.nombre === 'guardado') {
    return (
      <GuardadoContenedor
        filtro={filtro}
        alFiltrar={(otro) => {
          enLoGuardado.current = 0;
          setFiltro(otro);
        }}
        traducciones={traducciones}
        enCual={enCual}
        nombreDe={nombreDe}
        sitio={enLoGuardado}
        alAbrir={(lugar, versiculo) =>
          leer(lugar, { empezarEn: versiculo ?? undefined, desde: LO_GUARDADO })
        }
        alAbrirNota={(nota) =>
          irA({ nombre: 'nota', cual: { id: nota.id, nota }, desde: LO_GUARDADO })
        }
        alBuscar={alBuscar}
        alVolver={() => irA(LOS_LIBROS)}
      />
    );
  }

  if (vista.nombre === 'historial') {
    return (
      <HistorialContenedor
        traducciones={traducciones}
        nombreDe={nombreDe}
        sitio={enElHistorial}
        alAbrir={(lugar) => leer(lugar, { desde: EL_HISTORIAL })}
        alVolver={() => irA(LOS_LIBROS)}
      />
    );
  }

  if (vista.nombre === 'nota') {
    const { cual, desde } = vista;
    return (
      <NotaContenedor
        cual={cual}
        enCual={enCual}
        alLeer={
          desde.nombre === 'lectura' || !('id' in cual)
            ? null
            : (lugar, versiculo) =>
                leer(lugar, {
                  empezarEn: versiculo ?? undefined,
                  // Sin la que se traía: al volver, puede haber cambiado.
                  desde: { nombre: 'nota', cual: { id: cual.id }, desde },
                })
        }
        alTocar={setSinGuardar}
        alVolver={() => irA(desde)}
      />
    );
  }

  if (vista.nombre !== 'lectura') {
    // La que se usa mientras tanto está a la vista, arriba. Falta decir por qué es esa.
    const avisoDeOtraEnLaPortada = (): string | null => {
      const pedida = enCualSeLee?.enVezDe ?? null;
      if (pedida === null || activa === null) return null;
      return traducciones.some(({ id }) => id === pedida.id)
        ? t('biblia.enVezDe.enLaPortada', { pedida: pedida.nombre })
        : t('biblia.enVezDe.yaNoSePublica', { pedida: pedida.nombre, nombre: activa.nombre });
    };
    const seguir =
      traduccionId === null
        ? null
        : porDondeSeguir({
            traduccionId,
            libros: libros.data ?? [],
            // En un teléfono nuevo no hay lecturas, pero sí lo que se dio por leído.
            ultimo: ultima ?? marcadores.data?.find(({ versiculo }) => versiculo === null) ?? null,
            marcadores: marcadores.data ?? [],
          });
    const hayTraducciones = traducciones.length > 0;
    // Solo si no hay nada que enseñar: refrescar sin red no se lleva la lista.
    const sinLibros = [...(hayTraducciones ? [] : [deFuera]), libros].find(
      ({ isLoadingError }) => isLoadingError,
    );
    return (
      <PantallaLibros
        traduccion={activa?.nombre ?? null}
        alVerTraducciones={() => irA({ nombre: 'traducciones', desde: LOS_LIBROS })}
        alVerHistorial={() => irA(EL_HISTORIAL)}
        alBuscar={alBuscar}
        aviso={avisoDeOtraEnLaPortada()}
        seguir={
          seguir === null
            ? null
            : {
                nombre: nombreDe(seguir),
                alAbrir: () =>
                  leer(
                    { ...seguir, traduccionId: enLaQueSeQuiere ?? seguir.traduccionId },
                    { desde: LOS_LIBROS },
                  ),
              }
        }
        guardados={guardado.pasajes.length}
        alVerLoGuardado={() => irA(LO_GUARDADO)}
        sinLoMio={cargaFallida(marcadores) ?? guardado.sinLeer}
        retiradas={enElTelefono.guardadas
          .filter(({ retirada }) => retirada)
          .map(({ traduccion: { id, nombre } }) => ({
            id,
            nombre,
            alEnterarse: () => enElTelefono.quitar(id),
          }))}
        libros={libros.data ?? []}
        leidosDe={({ codigo, capitulos }) =>
          // Otra traducción puede partirlo en más.
          [...capitulosLeidos(marcadores.data ?? [], codigo)].filter((uno) => uno <= capitulos)
            .length
        }
        testamento={
          testamento ??
          (seguir === null ? undefined : libroCon(seguir.libro)?.testamento) ??
          'antiguo'
        }
        alElegirTestamento={(otro) => {
          enLosLibros.current = 0;
          setTestamento(otro);
        }}
        alAbrirLibro={(libro) => {
          if (hayQueElegir(libro)) {
            irA({ nombre: 'capitulos', libro: libro.codigo, desde: LOS_LIBROS });
          } else if (enLaQueSeQuiere !== null) {
            leer(
              { traduccionId: enLaQueSeQuiere, libro: libro.codigo, capitulo: 1 },
              { desde: LOS_LIBROS },
            );
          }
        }}
        sitio={enLosLibros}
        cargando={hayTraducciones ? libros.isPending && !libros.isLoadingError : deFuera.isPending}
        error={
          sinLibros === undefined
            ? null
            : mensajeDeFallo(sinLibros.error, 'errores.cargar', 'biblia.librosSinConexion')
        }
        alReintentar={() => {
          void deFuera.refetch();
          if (traduccionId !== null) void libros.refetch();
        }}
      />
    );
  }

  const { lugar, enVezDe, empezarEn, desde } = vista;
  const elLibro = libroCon(lugar.libro);
  const conCapitulos = elLibro !== undefined && hayQueElegir(elLibro) ? elLibro.codigo : null;
  const suTraduccion = traducciones.find(({ id }) => id === lugar.traduccionId) ?? null;
  const { anterior, siguiente } = vecinosDe(libros.data ?? [], lugar);
  // De la que ya no está se avisa una vez, y se sigue en esta.
  const seSigue = enVezDe?.porque === 'yaNoEsta' ? undefined : enVezDe;
  const paso = (otro: Lugar | null) => {
    if (otro === null) return null;
    // En cuanto se pueda, en la que se quería. Si no contestaba, se sigue en esta: volver a
    // esperar en cada capítulo no dejaría leer.
    const yaSePuede =
      (enVezDe?.porque === 'sinConexion' && !sinConexion) ||
      (enVezDe?.porque === 'noLoTrae' && otro.libro !== lugar.libro);
    return {
      nombre: nombreDe(otro),
      alIr: () =>
        yaSePuede
          ? leer({ ...otro, traduccionId: laPedida(vista) }, { desde })
          : leer(otro, { desde, enVezDe: seSigue }),
    };
  };
  // Al volver a él, donde se estaba: el versículo por el que se abrió ya se leyó.
  const este: Vista = { nombre: 'lectura', lugar, enVezDe, desde };
  const avisoDeOtra = (): string | null => {
    if (enVezDe === undefined) return null;
    const nombre = suTraduccion?.nombre ?? '';
    const pedida = enQue(enVezDe.traduccionId);
    // De la que está en la lista, o se eligió, se sabe el nombre. De las demás, no.
    if (enVezDe.porque === 'yaNoEsta') {
      return pedida === undefined
        ? t('biblia.enVezDe.yaNoEsta', { nombre })
        : t('biblia.enVezDe.yaNoSePublica', { pedida, nombre });
    }
    if (pedida === undefined) return t('biblia.enVezDe.ahoraNoEsa', { nombre });
    return enVezDe.porque === 'noLoTrae'
      ? t('biblia.enVezDe.noLoTrae', { pedida, nombre })
      : t('biblia.enVezDe.ahoraNo', { pedida, nombre });
  };
  const verNota = (cual: CualNota): void => irA({ nombre: 'nota', cual, desde: este });

  return (
    <LecturaContenedor
      // Cada capítulo es otro: lo que falló en uno se queda en él.
      key={claveDeLugar(lugar)}
      lugar={lugar}
      titulo={nombreDe(lugar)}
      traduccion={suTraduccion}
      aviso={avisoDeOtra()}
      mirando={mirando}
      otras={suTraduccion === null ? [] : lasDemas(traducciones, suTraduccion)}
      empezarEn={empezarEn}
      sitio={enLaLectura}
      anterior={paso(anterior)}
      siguiente={paso(siguiente)}
      alAbrirNota={(nota) => verNota({ id: nota.id, nota })}
      alEscribirNota={(versiculo) => verNota({ lugar, versiculo })}
      alVerCapitulos={
        conCapitulos === null
          ? null
          : () => irA({ nombre: 'capitulos', libro: conCapitulos, desde: este })
      }
      alVerTraducciones={() => irA({ nombre: 'traducciones', desde: este })}
      // Un paso atrás: a los capítulos de este libro, si se vino de elegirlo.
      alVolver={() =>
        irA(
          desde ??
            (conCapitulos === null
              ? LOS_LIBROS
              : { nombre: 'capitulos', libro: conCapitulos, desde: LOS_LIBROS }),
        )
      }
    />
  );
}

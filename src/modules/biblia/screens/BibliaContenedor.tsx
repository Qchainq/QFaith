// Contenedor del módulo: conecta las pantallas puras con los hooks.
//
// Elegir qué leer son tres pasos, cada uno en su pantalla: la portada, los libros de un
// testamento y los capítulos de un libro. Se vuelve de uno en uno, y a donde se estaba.
import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';

import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { configuracion } from '@shared/constants/configuracion';
import { cargaFallida, falloDeLoUltimo, mensajeDeFallo } from '@shared/errores/fallos';
import { SIN_ABRIR } from '@shared/components/sitio';
import type { PorSeguir } from '@shared/navigation/tipos';
import { useOtraVezLaPestana } from '@shared/navigation/pestana';
import { tituloDeCapitulo } from '@shared/services/contenido/referencia';

import {
  useLibros,
  useLibrosVistos,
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
  esClaveDeLibro,
  lasDemas,
  lasDeSuIdiomaPrimero,
  lugarDeClave,
  porDondeSeguir,
  vecinosDe,
  versiculoDeClave,
  vieneDeFuera,
  type Capitulo,
  type Libro,
  type Lugar,
} from '../models/biblia';
import type { AlAcabar } from '../models/alAcabar';
import type { FiltroDeLoGuardado } from '../models/guardado';
import { GuardadoContenedor } from './GuardadoContenedor';
import { HistorialContenedor } from './HistorialContenedor';
import { LecturaContenedor } from './LecturaContenedor';
import { NotaContenedor, type CualNota } from './NotaContenedor';
import { PantallaCapitulos } from './PantallaCapitulos';
import { PantallaLibros } from './PantallaLibros';
import { PantallaTraducciones } from './PantallaTraducciones';
import { PortadaContenedor } from './PortadaContenedor';

export interface PropsBibliaContenedor {
  /** Lo que se quiere abrir al llegar: algo a medias, o encontrado al buscar. */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  readonly alBuscar?: () => void;
  /** Lo que va al final de un capítulo que se lee por algo de fuera: la lectura de un plan. */
  readonly alAcabar?: AlAcabar;
}

/** `desde` es de dónde se ha llegado, que es a donde se vuelve. */
type Vista =
  | { readonly nombre: 'portada' }
  | { readonly nombre: 'libros' }
  | { readonly nombre: 'historial' }
  | { readonly nombre: 'guardado' }
  | { readonly nombre: 'traducciones'; readonly desde: Vista }
  /** `desde`, sin decirlo aquí y en la nota: se ha pedido desde fuera. */
  | { readonly nombre: 'capitulos'; readonly libro: string; readonly desde?: Vista | undefined }
  | { readonly nombre: 'nota'; readonly cual: CualNota; readonly desde?: Vista | undefined }
  | {
      readonly nombre: 'lectura';
      readonly lugar: Lugar;
      readonly enVezDe?: EnVezDe | undefined;
      /** El versículo por el que se abre, si no es por el principio. */
      readonly empezarEn?: number | undefined;
      /** Sin decirlo, de elegir libro y capítulo; o lo han pedido desde fuera. */
      readonly desde?: Vista | undefined;
    };
type Lectura = Extract<Vista, { nombre: 'lectura' }>;

const LA_PORTADA: Vista = { nombre: 'portada' };
const LOS_LIBROS: Vista = { nombre: 'libros' };
const LO_GUARDADO: Vista = { nombre: 'guardado' };
const EL_HISTORIAL: Vista = { nombre: 'historial' };
const SOLO_LAS_DESCARGADAS = 'biblia.descarga.soloLasDescargadas';

/** Elegir entre un solo capítulo no es elegir. */
const hayQueElegir = (libro: Libro): boolean => libro.capitulos > 1;

/** Lo que había abierto cuando se pidió algo desde fuera, y por dónde se iba leyendo. */
interface LoDeAntes {
  readonly vista: Vista;
  readonly leido: number;
  /** De qué lectura de un plan es lo que se ha pedido, si lo es. */
  readonly lectura: string | undefined;
}

/**
 * Como se deja para volver a ella: el versículo por el que se abrió ya se leyó, y la nota que
 * se traía puede cambiar mientras tanto.
 */
function paraVolver(vista: Vista): Vista {
  if (vista.nombre === 'lectura') return { ...vista, empezarEn: undefined };
  if (vista.nombre === 'nota' && 'id' in vista.cual) {
    return { ...vista, cual: { id: vista.cual.id } };
  }
  return vista;
}

/** En la que se quería leer, aunque se esté leyendo en otra. */
const laPedida = ({ lugar, enVezDe }: Lectura): string =>
  enVezDe?.traduccionId ?? lugar.traduccionId;

export function BibliaContenedor({
  porSeguir,
  alRegresar,
  alBuscar,
  alAcabar,
}: PropsBibliaContenedor = {}) {
  const { t, i18n } = useTranslation();
  const [vista, setVista] = useState<Vista>(LA_PORTADA);
  // Mientras se ve algo que se ha pedido desde fuera. Al cerrarlo se vuelve allí, y la pestaña
  // se queda como estaba: quien no ha elegido un capítulo no tiene por qué encontrarse sus
  // números la próxima vez que la abra.
  const [antes, setAntes] = useState<LoDeAntes | null>(null);
  const [sinGuardar, setSinGuardar] = useState(false);
  const [filtro, setFiltro] = useState<FiltroDeLoGuardado>('todo');
  const [testamento, setTestamento] = useState<Libro['testamento']>('antiguo');

  const deFuera = useTraducciones();
  const enElTelefono = useBibliasEnElTelefono();
  useTraduccionesAlDia(vista.nombre === 'traducciones');
  const lecturas = useLecturas();
  const marcadores = useMarcadores();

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
  // Y los suyos, de la última vez que llegaron: valen también si hoy no llegan.
  const susVistos = useLibrosVistos(susLibros.data === undefined ? laQueSeVe : null);
  const losLibros = susLibros.data ?? susVistos ?? libros.data;
  const abrirFuera = useMutation({ mutationFn: (enlace: string) => Linking.openURL(enlace) });

  const enLaPortada = useRef(0);
  const enLosLibros = useRef(SIN_ABRIR);
  const enLosCapitulos = useRef(SIN_ABRIR);
  const enLoGuardado = useRef(0);
  const enElHistorial = useRef(0);
  const enLaLectura = useRef(0);
  /**
   * Lo que se tocó en los libros y en los capítulos. Quien al leer ha pasado a otro no vuelve
   * a donde tocó: vuelve a donde está.
   */
  const libroTocado = useRef<string | null>(null);
  const capituloTocado = useRef<string | null>(null);

  const irA = (otra: Vista): void => {
    enElTelefono.olvidarFallo();
    abrirFuera.reset();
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
  const seguirCon = (clave: string, pedido: PorSeguir): void => {
    const { versiculo, escribir, regresar, lectura } = pedido;
    // Si lo que hay ya se había pedido desde fuera, lo de antes sigue siendo lo de antes.
    setAntes(
      regresar === true
        ? { ...(antes ?? { vista: paraVolver(vista), leido: enLaLectura.current }), lectura }
        : null,
    );
    // La de un capítulo dice cuál es. La de una nota es su identificador.
    if (!clave.includes(':')) {
      setVista({
        nombre: 'nota',
        cual: { id: clave },
        desde: regresar === true ? undefined : LO_GUARDADO,
      });
      return;
    }
    const { traduccionId: suya, ...donde } = lugarDeClave(clave);
    const lugar = { traduccionId: suya === '' ? (enLaQueSeQuiere ?? '') : suya, ...donde };
    enLaLectura.current = 0;
    if (lugar.traduccionId !== traduccionId) quedarseConLaPuesta();
    if (esClaveDeLibro(clave)) {
      enLosCapitulos.current = SIN_ABRIR;
      setVista({ nombre: 'capitulos', libro: lugar.libro });
      return;
    }
    setVista(
      escribir === true
        ? {
            nombre: 'nota',
            cual: { lugar, versiculo: versiculoDeClave(clave) },
            desde: { nombre: 'lectura', lugar },
          }
        : { nombre: 'lectura', lugar, empezarEn: versiculo },
    );
  };
  // La pestaña sigue montada, y puede haber otra cosa abierta. Si solo se estaba leyendo, se
  // cambia por lo que se pide; si hay una nota a medias, lo pedido espera a que se cierre.
  usePorSeguir(esperar ? undefined : porSeguir, seguirCon, {
    abierto: vista.nombre === 'nota',
    sinGuardar,
  });
  const noRegresar = useRegresar(porSeguir, antes === null, alRegresar);
  /** Quien pide otra cosa de aquí ya no está en lo que vino a buscar. */
  const quedarseAqui = (): void => {
    noRegresar();
    setAntes(null);
  };
  /** Cierra lo que se pidió desde fuera, si es eso lo que se ve. */
  const dejarLoPedido = (desde: Vista | undefined): boolean => {
    if (antes === null || desde !== undefined) return false;
    enLaLectura.current = antes.leido;
    irA(antes.vista);
    setAntes(null);
    return true;
  };
  useOtraVezLaPestana(() => {
    // Sin barra no se llega aquí, y con algo escrito no la hay. Por si acaso, no se pierde.
    if (vista.nombre === 'nota' && sinGuardar) return;
    quedarseAqui();
    enLaPortada.current = 0;
    irA(LA_PORTADA);
  });

  const libroCon = (codigo: string): Libro | undefined =>
    losLibros?.find((uno) => uno.codigo === codigo);
  const nombreDe = (cual: Capitulo): string =>
    tituloDeCapitulo(t, cual, libroCon(cual.libro)?.nombre);
  /** Puede haberse guardado en una que ya no se publica, o que ahora no llega. */
  const enCual = (suya: string | null): string | null => {
    const una = enOrden.find(({ traduccion }) => traduccion.id === suya);
    const [primera] = enOrden;
    const seLee = una?.enElTelefono === true || !sinConexion || primera?.enElTelefono !== true;
    return (seLee ? una : undefined)?.traduccion.id ?? primera?.traduccion.id ?? null;
  };
  // En un teléfono nuevo no hay lecturas, pero sí lo que se dio por leído. Y lo último puede
  // ser de un libro que esta traducción no trae.
  const ultimo = [
    ...(lecturas.data ?? []),
    ...(marcadores.data ?? []).filter(({ versiculo }) => versiculo === null),
  ].find(({ libro }) => libroCon(libro) !== undefined);
  /** Por dónde se va. Lo dicen igual la portada, los libros y los capítulos. */
  const seguir = porDondeSeguir({
    traduccionId: traduccionId ?? '',
    libros: losLibros ?? [],
    ultimo: ultimo ?? null,
    marcadores: marcadores.data ?? [],
  });

  const verLosLibros = (cuales: Libro['testamento']): void => {
    enLosLibros.current = SIN_ABRIR;
    setTestamento(cuales);
  };
  /** Un paso atrás, desde un libro. */
  const volverDe = (codigo: string, adonde: Vista): void => {
    if (adonde === LOS_LIBROS && codigo !== libroTocado.current) {
      libroTocado.current = codigo;
      verLosLibros(libroCon(codigo)?.testamento ?? testamento);
    }
    irA(adonde);
  };
  const verLosCapitulos = (libro: string, desde: Vista): void => {
    enLosCapitulos.current = SIN_ABRIR;
    capituloTocado.current = null;
    irA({ nombre: 'capitulos', libro, desde });
  };
  const enQue = (id: string): string | undefined =>
    [...traducciones, ...(elegida === null ? [] : [elegida])].find((una) => una.id === id)?.nombre;

  if (vista.nombre === 'traducciones') {
    const { desde } = vista;
    const puesta = desde.nombre === 'lectura' ? laPedida(desde) : (elegida?.id ?? traduccionId);
    const faltan = cargaFallida(deFuera);
    return (
      <PantallaTraducciones
        traducciones={lasDeSuIdiomaPrimero(traducciones, i18n.language).map((una) => ({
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
          desde?.nombre === 'lectura'
            ? desde.lugar.capitulo
            : seguir?.libro === libro
              ? seguir.capitulo
              : undefined
        }
        sitio={enLosCapitulos}
        alElegir={(capitulo) => {
          // Si lo que se vino a buscar era el libro, elegir su capítulo es seguir en ello.
          if (desde !== undefined) quedarseAqui();
          capituloTocado.current = `${libro}:${capitulo}`;
          leer(
            {
              traduccionId: desde?.nombre === 'lectura' ? laPedida(desde) : enLaQueSeQuiere,
              libro,
              capitulo,
            },
            desde === undefined ? { desde: vista } : {},
          );
        }}
        alVolver={() => {
          if (!dejarLoPedido(desde)) volverDe(libro, desde ?? LOS_LIBROS);
        }}
      />
    );
  }

  if (vista.nombre === 'libros' && losLibros !== undefined && losLibros.length > 0) {
    return (
      <PantallaLibros
        libros={losLibros}
        testamento={testamento}
        alElegirTestamento={verLosLibros}
        actual={seguir}
        leidosDe={({ codigo, capitulos }) =>
          // Otra traducción puede partirlo en más.
          [...capitulosLeidos(marcadores.data ?? [], codigo)].filter((uno) => uno <= capitulos)
            .length
        }
        sitio={enLosLibros}
        alAbrirLibro={(libro) => {
          libroTocado.current = libro.codigo;
          if (hayQueElegir(libro)) verLosCapitulos(libro.codigo, LOS_LIBROS);
          else if (enLaQueSeQuiere !== null) {
            leer(
              { traduccionId: enLaQueSeQuiere, libro: libro.codigo, capitulo: 1 },
              { desde: LOS_LIBROS },
            );
          }
        }}
        alVolver={() => irA(LA_PORTADA)}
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
        alVolver={() => irA(LA_PORTADA)}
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
        alVolver={() => irA(LA_PORTADA)}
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
          desde?.nombre === 'lectura' || !('id' in cual)
            ? null
            : (lugar, versiculo) =>
                leer(lugar, {
                  empezarEn: versiculo ?? undefined,
                  // Sin la que se traía: al volver, puede haber cambiado.
                  desde: { nombre: 'nota', cual: { id: cual.id }, desde },
                })
        }
        alTocar={setSinGuardar}
        alVolver={() => {
          if (!dejarLoPedido(desde)) irA(desde ?? LO_GUARDADO);
        }}
      />
    );
  }

  if (vista.nombre !== 'lectura') {
    const hayTraducciones = traducciones.length > 0;
    // Solo si no hay nada que enseñar: refrescar sin red no se lleva la lista.
    const sinLibros = [...(hayTraducciones ? [] : [deFuera]), libros].find(
      ({ isLoadingError }) => isLoadingError,
    );
    return (
      <PortadaContenedor
        enQueSeLee={enQueSeLee}
        libros={losLibros ?? []}
        seguir={seguir}
        nombreDe={nombreDe}
        sitio={enLaPortada}
        cargando={
          losLibros === undefined &&
          (hayTraducciones ? libros.isPending && !libros.isLoadingError : deFuera.isPending)
        }
        error={
          sinLibros === undefined
            ? null
            : mensajeDeFallo(
                sinLibros.error,
                'errores.cargar',
                losLibros === undefined ? 'biblia.librosSinConexion' : 'biblia.soloLoDeAqui',
              )
        }
        alLeer={({ libro, capitulo }, enLaQueSeLeyo = '') =>
          leer(
            { traduccionId: enLaQueSeQuiere ?? enLaQueSeLeyo, libro, capitulo },
            { desde: LA_PORTADA },
          )
        }
        alElegirTestamento={(cual) => {
          verLosLibros(cual);
          irA(LOS_LIBROS);
        }}
        alVerTraducciones={() => irA({ nombre: 'traducciones', desde: LA_PORTADA })}
        alVerHistorial={() => irA(EL_HISTORIAL)}
        alVerLoGuardado={() => irA(LO_GUARDADO)}
        alBuscar={alBuscar}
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
  const { anterior, siguiente } = vecinosDe(losLibros ?? [], lugar);
  // De la que ya no está se avisa una vez, y se sigue en esta.
  const seSigue = enVezDe?.porque === 'yaNoEsta' ? undefined : enVezDe;
  /** Sin dejar aquello por lo que se vino: volver sigue llevando al mismo sitio. */
  const pasarA = (otro: Lugar, porCual?: number): void => {
    // En cuanto se pueda, en la que se quería. Si no contestaba, se sigue en esta: volver a
    // esperar en cada capítulo no dejaría leer.
    const yaSePuede =
      (enVezDe?.porque === 'sinConexion' && !sinConexion) ||
      (enVezDe?.porque === 'noLoTrae' && otro.libro !== lugar.libro);
    if (yaSePuede) {
      leer({ ...otro, traduccionId: laPedida(vista) }, { desde, empezarEn: porCual });
    } else leer(otro, { desde, enVezDe: seSigue, empezarEn: porCual });
  };
  const paso = (otro: Lugar | null) =>
    otro === null ? null : { nombre: nombreDe(otro), alIr: () => pasarA(otro) };
  const final = alAcabar?.(lugar, antes?.lectura) ?? null;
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
      // Cada capítulo es otro: lo que falló en uno se queda en él. Y el que se ha pedido desde
      // fuera también, aunque sea el que se estaba leyendo: cada uno va por su sitio.
      key={`${antes === null ? '' : 'pedido '}${claveDeLugar(lugar)}`}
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
      alAcabar={
        final === null
          ? null
          : {
              rotulo: final.rotulo,
              pie: (alDarPorLeido) =>
                final.pie({
                  alDarPorLeido,
                  alIr: ({ libro, capitulo }, versiculo) =>
                    pasarA({ traduccionId: lugar.traduccionId, libro, capitulo }, versiculo),
                  alCerrar: antes?.lectura === undefined ? null : () => void dejarLoPedido(desde),
                }),
            }
      }
      alAbrirNota={(nota) => verNota({ id: nota.id, nota })}
      alEscribirNota={(versiculo) => verNota({ lugar, versiculo })}
      alVerCapitulos={conCapitulos === null ? null : () => verLosCapitulos(conCapitulos, este)}
      alVerTraducciones={() => irA({ nombre: 'traducciones', desde: este })}
      // Un paso atrás: a los capítulos de este libro, si se vino de elegirlo.
      alVolver={() => {
        if (dejarLoPedido(desde)) return;
        if (desde?.nombre === 'capitulos' && conCapitulos !== null) {
          // Se pidió un libro, y leyendo se puede haber pasado a otro: a los de ese.
          if (desde.libro !== conCapitulos) enLosCapitulos.current = SIN_ABRIR;
          irA({ ...desde, libro: conCapitulos });
          return;
        }
        if (desde !== undefined || conCapitulos === null) {
          // Sin saber qué libros hay no se puede enseñar su lista.
          volverDe(lugar.libro, desde ?? (elLibro === undefined ? LA_PORTADA : LOS_LIBROS));
        } else if (capituloTocado.current === `${lugar.libro}:${lugar.capitulo}`) {
          irA({ nombre: 'capitulos', libro: conCapitulos, desde: LOS_LIBROS });
        } else {
          verLosCapitulos(conCapitulos, LOS_LIBROS);
        }
      }}
    />
  );
}

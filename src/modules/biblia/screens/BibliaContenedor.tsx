// Contenedor del módulo: conecta las pantallas puras con los hooks.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { cargaFallida } from '@shared/errores/fallos';
import type { PorSeguir } from '@shared/navigation/tipos';
import { tituloDeCapitulo } from '@shared/services/contenido/referencia';

import {
  useHayNotas,
  useHaySubrayados,
  useLibros,
  useMarcadores,
  useTraducciones,
  type Senalado,
} from '../hooks/useBiblia';
import { useBibliasEnElTelefono } from '../hooks/useBibliaGuardada';
import { useLecturas } from '../hooks/useLecturas';
import { useTraduccionPreferida } from '../hooks/useTraduccionPreferida';
import {
  capitulosMarcados,
  claveDeLugar,
  dondeSeguir,
  lasDemas,
  lugarDeClave,
  vecinosDe,
  type Libro,
  type Lugar,
  type NotaBiblica,
} from '../models/biblia';
import { estaEntera, juntarTraducciones } from '../models/bibliaGuardada';
import { HistorialContenedor } from './HistorialContenedor';
import { LecturaContenedor } from './LecturaContenedor';
import { NotaContenedor } from './NotaContenedor';
import { NotasContenedor } from './NotasContenedor';
import { PantallaCapitulos } from './PantallaCapitulos';
import { PantallaLibros, type LoGuardado } from './PantallaLibros';
import { ICONO_DE, PasajesContenedor } from './PasajesContenedor';

export interface PropsBibliaContenedor {
  /** Lo que se quiere abrir al llegar: algo a medias, o encontrado al buscar. */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
  readonly alBuscar?: () => void;
}

type Vista =
  | { readonly nombre: 'libros' }
  | { readonly nombre: 'capitulos'; readonly libro: string }
  | { readonly nombre: 'pasajes'; readonly cuales: Senalado }
  | { readonly nombre: 'notas' }
  | { readonly nombre: 'historial' }
  | {
      readonly nombre: 'nota';
      readonly id: string;
      /** Si ya se tiene. Si no, se busca. */
      readonly nota?: NotaBiblica;
      /** De dónde se ha llegado, que es a donde se vuelve. */
      readonly desde: Vista;
    }
  | {
      readonly nombre: 'lectura';
      readonly lugar: Lugar;
      /** Por dónde se abre, si no es por el principio. */
      readonly empezarEn?: number | 'notas';
      /** De dónde se ha llegado, si no es de elegir libro y capítulo. */
      readonly desde?: Vista;
    };

const LOS_LIBROS: Vista = { nombre: 'libros' };
const LAS_NOTAS: Vista = { nombre: 'notas' };
const EL_HISTORIAL: Vista = { nombre: 'historial' };
const SOLO_LAS_DESCARGADAS = 'biblia.descarga.soloLasDescargadas';

/** Elegir entre un solo capítulo no es elegir. */
const hayQueElegir = (libro: Libro): boolean => libro.capitulos > 1;

/** Tiene un campo donde se escribe. */
const seEscribe = ({ nombre }: Vista): boolean => nombre === 'lectura' || nombre === 'nota';

export function BibliaContenedor({ porSeguir, alRegresar, alBuscar }: PropsBibliaContenedor = {}) {
  const { t } = useTranslation();
  const [traduccionId, setTraduccionId] = useState<string | null>(null);
  const [vista, setVista] = useState<Vista>(LOS_LIBROS);
  const [sinGuardar, setSinGuardar] = useState(false);

  // En qué se lee lo que se pide sin decirlo. Hasta saberlo no se abre.
  const preferida = useTraduccionPreferida();
  const enCualLeer = traduccionId ?? preferida?.traduccion.id ?? null;
  const esperar =
    enCualLeer === null &&
    porSeguir?.clave.includes(':') === true &&
    lugarDeClave(porSeguir.clave).traduccionId === '';

  usePorSeguir(esperar ? undefined : porSeguir, (clave, { versiculo }) => {
    // La pestaña sigue montada, y puede haber otro capítulo abierto. Si solo se
    // estaba leyendo, se cambia por el que se pide; si tiene algo escrito, no.
    if (seEscribe(vista) && sinGuardar) return;
    // La de un capítulo dice cuál es. La de una nota es su identificador.
    if (!clave.includes(':')) {
      setVista({ nombre: 'nota', id: clave, desde: LAS_NOTAS });
      return;
    }
    const { traduccionId: suya, ...donde } = lugarDeClave(clave);
    const pedido = { traduccionId: suya === '' ? (enCualLeer ?? '') : suya, ...donde };
    setTraduccionId(pedido.traduccionId);
    setVista({
      nombre: 'lectura',
      lugar: pedido,
      ...(versiculo === undefined ? {} : { empezarEn: versiculo }),
    });
  });
  const olvidarDeDonde = useRegresar(porSeguir, !seEscribe(vista), alRegresar);

  const lugar = vista.nombre === 'lectura' ? vista.lugar : null;
  const deFuera = useTraducciones();
  const enElTelefono = useBibliasEnElTelefono();
  // Sin conexión, y mientras no contesta nadie, están las que ya se han bajado.
  const traducciones = juntarTraducciones(deFuera.data ?? [], enElTelefono.guardadas);
  const activa = traducciones.find(({ id }) => id === traduccionId) ?? null;
  const libros = useLibros(traduccionId);
  const marcadores = useMarcadores();
  const haySubrayados = useHaySubrayados();
  const hayNotas = useHayNotas();
  const lecturas = useLecturas();

  const enLosLibros = useRef(0);
  const enLosCapitulos = useRef(0);
  const enLoSubrayado = useRef(0);
  const enLosFavoritos = useRef(0);
  const enLasNotas = useRef(0);
  const enElHistorial = useRef(0);
  const elegido = useRef<string | null>(null);

  const irA = (otra: Vista): void => {
    enElTelefono.olvidarFallo();
    // El sitio en los capítulos es el de un libro. En otro no dice nada.
    if (otra.nombre === 'capitulos' && otra.libro !== elegido.current) {
      elegido.current = otra.libro;
      enLosCapitulos.current = 0;
    }
    setVista(otra);
  };

  const libroCon = (codigo: string): Libro | undefined =>
    libros.data?.find((uno) => uno.codigo === codigo);
  const nombreDe = (cual: Lugar): string => tituloDeCapitulo(t, cual, libroCon(cual.libro)?.nombre);
  const leer = (
    otro: Lugar,
    como: Pick<Extract<Vista, { nombre: 'lectura' }>, 'empezarEn' | 'desde'> = {},
  ): void => {
    setTraduccionId(otro.traduccionId);
    irA({ nombre: 'lectura', lugar: otro, ...como });
  };

  const porElegir = vista.nombre === 'capitulos' ? libroCon(vista.libro) : undefined;
  if (porElegir !== undefined && traduccionId !== null) {
    const donde = { traduccionId, libro: porElegir.codigo };
    return (
      <PantallaCapitulos
        libro={porElegir}
        marcados={capitulosMarcados(marcadores.data ?? [], donde)}
        sitio={enLosCapitulos}
        alElegir={(numero) => leer({ ...donde, capitulo: numero })}
        alVolver={() => irA(LOS_LIBROS)}
      />
    );
  }

  if (vista.nombre === 'pasajes') {
    const { cuales } = vista;
    return (
      <PasajesContenedor
        cuales={cuales}
        traducciones={traducciones}
        nombreDe={nombreDe}
        sitio={cuales === 'favoritos' ? enLosFavoritos : enLoSubrayado}
        alAbrir={(otro, versiculo) => leer(otro, { empezarEn: versiculo, desde: vista })}
        alVolver={() => irA(LOS_LIBROS)}
      />
    );
  }

  if (vista.nombre === 'notas') {
    return (
      <NotasContenedor
        sitio={enLasNotas}
        alAbrir={(nota) => irA({ nombre: 'nota', id: nota.id, nota, desde: LAS_NOTAS })}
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
        alAbrir={(otro) => leer(otro, { desde: EL_HISTORIAL })}
        alVolver={() => irA(LOS_LIBROS)}
      />
    );
  }

  if (vista.nombre === 'nota') {
    const { id, nota, desde } = vista;
    return (
      <NotaContenedor
        id={id}
        nota={nota}
        comoLeer={({ traduccionId: suya, libro, capitulo, versiculoInicio }) => {
          // Puede haberse escrito en una que ya no se publica. Se lee en la que haya.
          const enCual = (traducciones.find((una) => una.id === suya) ?? activa ?? traducciones[0])
            ?.id;
          if (desde.nombre === 'lectura' || enCual === undefined) return null;
          return () =>
            leer(
              { traduccionId: enCual, libro, capitulo },
              {
                // Sin la que se traía: al volver, puede haber cambiado.
                desde: { nombre: 'nota', id, desde },
                ...(versiculoInicio === null ? {} : { empezarEn: versiculoInicio }),
              },
            );
        }}
        alTocar={setSinGuardar}
        alVolver={() => irA(desde)}
      />
    );
  }

  if (vista.nombre !== 'lectura' || lugar === null) {
    const faltan = cargaFallida(deFuera);
    const situacion = activa === null ? null : enElTelefono.situacionDe(activa);
    const variasSinElegir = traduccionId === null && traducciones.length > 1;
    // Si no se pudo saber si hay algo, se ofrece igual: al entrar se dice qué ha pasado.
    const pasajes = (cuales: Senalado, hay: boolean): readonly LoGuardado[] =>
      hay
        ? [
            {
              id: cuales,
              icono: ICONO_DE[cuales],
              titulo: t(`biblia.${cuales}.titulo`),
              alAbrir: () => irA({ nombre: 'pasajes', cuales }),
            },
          ]
        : [];
    return (
      <PantallaLibros
        dejados={dondeSeguir(marcadores.data ?? [], traduccionId).map((marcador) => ({
          id: marcador.id,
          nombre: nombreDe(marcador),
          traduccion: variasSinElegir
            ? traducciones.find(({ id }) => id === marcador.traduccionId)?.nombre
            : undefined,
          alAbrir: () =>
            leer({
              traduccionId: marcador.traduccionId,
              libro: marcador.libro,
              capitulo: marcador.capitulo,
            }),
        }))}
        sinDejados={cargaFallida(marcadores)}
        alBuscar={alBuscar}
        guardado={[
          ...pasajes(
            'favoritos',
            marcadores.data?.some((uno) => uno.versiculo !== null) ?? marcadores.isLoadingError,
          ),
          ...pasajes('subrayados', haySubrayados.data ?? haySubrayados.isLoadingError),
          ...((hayNotas.data ?? hayNotas.isLoadingError)
            ? [
                {
                  id: 'notas',
                  icono: 'diario' as const,
                  titulo: t('biblia.misNotas'),
                  alAbrir: () => irA(LAS_NOTAS),
                },
              ]
            : []),
          ...((lecturas.data?.length ?? 0) > 0 || lecturas.isLoadingError
            ? [
                {
                  id: 'historial',
                  icono: 'historial' as const,
                  titulo: t('biblia.historial.titulo'),
                  alAbrir: () => irA(EL_HISTORIAL),
                },
              ]
            : []),
        ]}
        traducciones={traducciones}
        enElTelefono={
          new Set(enElTelefono.guardadas.filter(estaEntera).map(({ traduccion }) => traduccion.id))
        }
        faltanTraducciones={faltan === null ? null : { ...faltan, error: SOLO_LAS_DESCARGADAS }}
        retiradas={enElTelefono.guardadas
          .filter(({ retirada }) => retirada)
          .map(({ traduccion: { id, nombre } }) => ({
            id,
            nombre,
            alEnterarse: () => enElTelefono.quitar(id),
          }))}
        traduccionActiva={activa}
        descarga={
          situacion === null || activa === null || libros.data === undefined
            ? null
            : {
                situacion,
                motivo: enElTelefono.motivo,
                alDescargar: () => enElTelefono.pedir({ traduccion: activa, libros: libros.data }),
                alQuitar: () => enElTelefono.quitar(activa.id),
                alSeguir: enElTelefono.seguir,
              }
        }
        falloAlDescargar={enElTelefono.fallo}
        libros={libros.data ?? []}
        sitio={enLosLibros}
        cargando={
          (traducciones.length === 0 && deFuera.isPending) ||
          (traduccionId !== null && libros.isPending)
        }
        // Solo si no hay nada que enseñar: refrescar sin red no se lleva la lista.
        error={(traducciones.length === 0 && deFuera.isLoadingError) || libros.isLoadingError}
        alReintentar={() => {
          void deFuera.refetch();
          void libros.refetch();
        }}
        alElegirTraduccion={({ id }) => setTraduccionId(id)}
        alCambiarTraduccion={() => {
          setTraduccionId(null);
          irA(LOS_LIBROS);
        }}
        alAbrirLibro={(abierto) => {
          if (hayQueElegir(abierto)) irA({ nombre: 'capitulos', libro: abierto.codigo });
          else if (traduccionId !== null) {
            leer({ traduccionId, libro: abierto.codigo, capitulo: 1 });
          }
        }}
      />
    );
  }

  // Un paso atrás: a los capítulos de este libro, si se sabe cuántos son.
  const elLibro = libroCon(lugar.libro);
  const { empezarEn, desde } = vista;
  const suTraduccion = traducciones.find(({ id }) => id === lugar.traduccionId) ?? null;
  const volver = (): void =>
    irA(
      desde ??
        (elLibro !== undefined && hayQueElegir(elLibro)
          ? { nombre: 'capitulos', libro: elLibro.codigo }
          : LOS_LIBROS),
    );
  const { anterior, siguiente } = vecinosDe(libros.data ?? [], lugar);
  const paso = (otro: Lugar | null) =>
    otro === null
      ? null
      : {
          nombre: nombreDe(otro),
          alIr: () => leer(otro, desde === undefined ? {} : { desde }),
        };

  return (
    <LecturaContenedor
      // Cada capítulo es otro: lo que falló en uno se queda en él.
      key={claveDeLugar(lugar)}
      lugar={lugar}
      titulo={nombreDe(lugar)}
      traduccion={suTraduccion}
      otras={suTraduccion === null ? [] : lasDemas(traducciones, suTraduccion)}
      empezarEn={empezarEn}
      anterior={paso(anterior)}
      siguiente={paso(siguiente)}
      alTocar={setSinGuardar}
      alAbrirNota={(nota) =>
        irA({
          nombre: 'nota',
          id: nota.id,
          nota,
          desde: {
            nombre: 'lectura',
            lugar,
            empezarEn: 'notas',
            ...(desde === undefined ? {} : { desde }),
          },
        })
      }
      alVolver={volver}
      alVerLibros={() => {
        olvidarDeDonde();
        irA(LOS_LIBROS);
      }}
    />
  );
}

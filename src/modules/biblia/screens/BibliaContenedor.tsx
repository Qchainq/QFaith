// Contenedor del módulo: conecta las pantallas puras con los hooks.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { usePorSeguir, useRegresar } from '@modules/borradores/hooks/useBorradores';
import { cargaFallida, falloDeLoUltimo } from '@shared/errores/fallos';
import type { PorSeguir } from '@shared/navigation/tipos';
import { nombreDeLibro } from '@shared/services/contenido/referencia';

import {
  useCapitulo,
  useEliminarNota,
  useGuardarNota,
  useHaySubrayados,
  useLibros,
  useMarcadores,
  useMarcar,
  useNotasDelCapitulo,
  useQuitarMarcador,
  useQuitarSubrayado,
  useSubrayar,
  useSubrayadosDelCapitulo,
  useTraducciones,
} from '../hooks/useBiblia';
import { useBibliasEnElTelefono } from '../hooks/useBibliaGuardada';
import {
  capitulosMarcados,
  claveDeLugar,
  dondeSeguir,
  esquemaContenidoNota,
  lugarDeClave,
  vecinosDe,
  type ContenidoNota,
  type Libro,
  type Lugar,
} from '../models/biblia';
import { estaEntera, juntarTraducciones } from '../models/bibliaGuardada';
import { PantallaCapitulo } from './PantallaCapitulo';
import { PantallaCapitulos } from './PantallaCapitulos';
import { PantallaLibros } from './PantallaLibros';
import { SubrayadosContenedor } from './SubrayadosContenedor';

export interface PropsBibliaContenedor {
  /** Lo que se quiere abrir al llegar: algo a medias, o encontrado al buscar. */
  readonly porSeguir?: PorSeguir | undefined;
  /** Vuelve a donde se estaba antes de abrirlo. */
  readonly alRegresar?: () => void;
}

type Vista =
  | { readonly nombre: 'libros' }
  | { readonly nombre: 'capitulos'; readonly libro: string }
  | { readonly nombre: 'subrayados' }
  | {
      readonly nombre: 'lectura';
      readonly lugar: Lugar;
      /** Por dónde se abre, si no es por el principio. */
      readonly versiculo?: number;
      /** Se ha llegado desde lo subrayado, y ahí se vuelve. */
      readonly repasando?: true;
    };

const LOS_LIBROS: Vista = { nombre: 'libros' };
const LO_SUBRAYADO: Vista = { nombre: 'subrayados' };
const SOLO_LAS_DESCARGADAS = 'biblia.descarga.soloLasDescargadas';

/** Elegir entre un solo capítulo no es elegir. */
const hayQueElegir = (libro: Libro): boolean => libro.capitulos > 1;

export function BibliaContenedor({ porSeguir, alRegresar }: PropsBibliaContenedor = {}) {
  const { t } = useTranslation();
  const [traduccionId, setTraduccionId] = useState<string | null>(null);
  const [vista, setVista] = useState<Vista>(LOS_LIBROS);
  const [sinGuardar, setSinGuardar] = useState(false);

  usePorSeguir(porSeguir, (clave, { versiculo }) => {
    // La pestaña sigue montada, y puede haber otro capítulo abierto. Si solo se
    // estaba leyendo, se cambia por el que se pide; si tiene algo escrito, no.
    if (vista.nombre === 'lectura' && sinGuardar) return;
    const pedido = lugarDeClave(clave);
    setTraduccionId(pedido.traduccionId);
    setVista({
      nombre: 'lectura',
      lugar: pedido,
      ...(versiculo === undefined ? {} : { versiculo }),
    });
  });
  const olvidarDeDonde = useRegresar(porSeguir, vista.nombre !== 'lectura', alRegresar);

  const lugar = vista.nombre === 'lectura' ? vista.lugar : null;
  const libro = lugar?.libro ?? null;
  const capitulo = lugar?.capitulo ?? 1;
  const deFuera = useTraducciones();
  const enElTelefono = useBibliasEnElTelefono();
  // Sin conexión, y mientras no contesta nadie, están las que ya se han bajado.
  const traducciones = juntarTraducciones(deFuera.data ?? [], enElTelefono.guardadas);
  const activa = traducciones.find(({ id }) => id === traduccionId) ?? null;
  const libros = useLibros(traduccionId);
  const versiculos = useCapitulo({ traduccionId, libro, capitulo });
  const notas = useNotasDelCapitulo(libro, capitulo);
  const subrayados = useSubrayadosDelCapitulo(traduccionId, libro, capitulo);

  const marcadores = useMarcadores();
  const haySubrayados = useHaySubrayados();

  const guardar = useGuardarNota();
  const eliminar = useEliminarNota();
  const subrayar = useSubrayar();
  const quitarSubrayado = useQuitarSubrayado();
  const marcar = useMarcar();
  const quitarMarcador = useQuitarMarcador();

  /** Dejar un capítulo. Lo que falló en él se queda en él. */
  const irA = (otra: Vista): void => {
    for (const accion of [subrayar, quitarSubrayado, marcar, quitarMarcador, eliminar]) {
      accion.reset();
    }
    enElTelefono.olvidarFallo();
    setVista(otra);
  };

  const libroCon = (codigo: string): Libro | undefined =>
    libros.data?.find((uno) => uno.codigo === codigo);
  const nombreDe = ({ libro: buscado, capitulo: numero }: Lugar): string => {
    const nombre = libroCon(buscado)?.nombre ?? nombreDeLibro(t, buscado);
    return `${nombre} ${numero}`;
  };
  const leer = (
    otro: Lugar,
    como: { readonly versiculo?: number; readonly repasando?: true } = {},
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
        alElegir={(numero) => leer({ ...donde, capitulo: numero })}
        alVolver={() => irA(LOS_LIBROS)}
      />
    );
  }

  if (vista.nombre === 'subrayados') {
    return (
      <SubrayadosContenedor
        traducciones={traducciones}
        nombreDe={nombreDe}
        alAbrir={(otro, versiculo) => leer(otro, { versiculo, repasando: true })}
        alVolver={() => irA(LOS_LIBROS)}
      />
    );
  }

  if (vista.nombre !== 'lectura' || lugar === null) {
    const faltan = cargaFallida(deFuera);
    const situacion = activa === null ? null : enElTelefono.situacionDe(activa);
    const variasSinElegir = traduccionId === null && traducciones.length > 1;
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
        // Si no se pudo saber, se ofrece igual: al entrar se dice qué ha pasado.
        alVerSubrayados={
          (haySubrayados.data ?? haySubrayados.isLoadingError) ? () => irA(LO_SUBRAYADO) : null
        }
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
        alAbrirLibro={(elegido) => {
          if (hayQueElegir(elegido)) irA({ nombre: 'capitulos', libro: elegido.codigo });
          else if (traduccionId !== null) {
            leer({ traduccionId, libro: elegido.codigo, capitulo: 1 });
          }
        }}
      />
    );
  }

  // Un paso atrás: a los capítulos de este libro, si se sabe cuántos son.
  const elLibro = libroCon(lugar.libro);
  const { versiculo, repasando } = vista;
  const volver = (): void =>
    irA(
      repasando === true
        ? LO_SUBRAYADO
        : elLibro !== undefined && hayQueElegir(elLibro)
          ? { nombre: 'capitulos', libro: elLibro.codigo }
          : LOS_LIBROS,
    );
  const { anterior, siguiente } = vecinosDe(libros.data ?? [], lugar);
  const paso = (otro: Lugar | null) =>
    otro === null
      ? null
      : {
          nombre: nombreDe(otro),
          alIr: () => leer(otro, repasando === undefined ? {} : { repasando }),
        };

  return (
    <FormularioAbierto<ContenidoNota, never>
      tipo="bible_notes"
      clave={claveDeLugar(lugar)}
      esquema={esquemaContenidoNota}
      titulo={nombreDe(lugar)}
      alVolver={volver}
      alTocar={setSinGuardar}
    >
      {({ aMedias }) => (
        <PantallaCapitulo
          titulo={nombreDe(lugar)}
          versiculos={versiculos.data ?? []}
          empezarEn={versiculo}
          notas={notas.data ?? []}
          subrayados={subrayados.data ?? []}
          sinLoMio={cargaFallida(notas, subrayados, marcadores)}
          fallo={falloDeLoUltimo(
            [subrayar, 'errores.cambio'],
            [quitarSubrayado, 'errores.cambio'],
            [marcar, 'errores.cambio'],
            [quitarMarcador, 'errores.cambio'],
            [eliminar, 'errores.eliminar'],
          )}
          cargando={versiculos.isPending}
          error={versiculos.isLoadingError}
          guardando={guardar.isPending}
          aMedias={aMedias}
          alSubrayar={(numero, estilo) =>
            subrayar.mutate({
              ...lugar,
              // Se subraya el versículo entero: seleccionar palabras sueltas en un
              // móvil es un gesto difícil y el resultado se lee peor.
              versiculoInicio: numero,
              versiculoFin: numero,
              estilo,
            })
          }
          alQuitarSubrayado={(id) => quitarSubrayado.mutate(id)}
          marcadorId={
            (marcadores.data ?? []).find(
              (marcador) =>
                marcador.traduccionId === lugar.traduccionId &&
                marcador.libro === lugar.libro &&
                marcador.capitulo === lugar.capitulo &&
                marcador.versiculo === null,
            )?.id ?? null
          }
          alMarcar={() => marcar.mutate(lugar)}
          alQuitarMarcador={(id) => quitarMarcador.mutate(id)}
          alReintentar={() => void versiculos.refetch()}
          alGuardarNota={async (texto: string) => {
            await guardar.mutateAsync({
              ...lugar,
              texto,
              versiculoInicio: null,
              versiculoFin: null,
            });
          }}
          alEliminarNota={(id) => eliminar.mutate(id)}
          anterior={paso(anterior)}
          siguiente={paso(siguiente)}
          alVolver={volver}
          alVerLibros={() => {
            olvidarDeDonde();
            irA(LOS_LIBROS);
          }}
        />
      )}
    </FormularioAbierto>
  );
}

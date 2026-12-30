// El texto bíblico que se ha bajado, en el teléfono.
//
// Como los planes: es una copia del catálogo y no contenido de la persona, así que
// no pasa por el motor, no se sube, no se exporta y se puede volver a bajar. Lo que
// no se entiende cuenta como que no está.
//
// Va por capítulos, que es lo que se abre: uno se descifra al momento, y un libro
// como Salmos no. Se cifra aunque el texto sea público, igual que el resto de lo
// descargado, y con la clave de las notas bíblicas: una clave propia para algo que
// no es de nadie no protegería nada más.
import { z } from 'zod';

import type { AlmacenLocal, Descarga } from '@shared/database/tipos';
import { cifrar, descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido, VinculoRegistro } from '@shared/services/crypto/tipos';

import type { Libro, Lugar, Traduccion, Versiculo } from '../models/biblia';
import type { BibliaGuardada } from '../models/bibliaGuardada';

export const TIPO_BIBLIA_GUARDADA = 'bible_translations';
/** En cuál quiere leer la persona. Aparte: puede no estar descargada. */
const LA_ELEGIDA = { tipo: 'bible_choice', id: 'elegida' } as const;
/**
 * Lo que se vio la última vez que contestó la red: qué traducciones se publican, y qué libros
 * trae cada una. Con esto la Biblia se abre sin esperarla. El texto no va aquí.
 */
const LO_VISTO = { tipo: 'bible_catalog', publicadas: 'publicadas' } as const;
/** Uno por traducción, para poder quitar todo su texto de una vez. */
export const tipoDeTexto = (traduccionId: string): string => `bible_verses:${traduccionId}`;

const esquemaLibros = z.array(
  z.object({
    codigo: z.string(),
    nombre: z.string(),
    testamento: z.enum(['antiguo', 'nuevo']),
    orden: z.number(),
    capitulos: z.number(),
  }),
);

const esquemaBiblia = z.object({
  traduccion: z.object({
    id: z.string(),
    codigo: z.string(),
    nombre: z.string(),
    idioma: z.string(),
    editor: z.string().nullable().default(null),
    disponibleSinConexion: z.boolean(),
    // Lo bajado antes de que existiera se baja una vez más.
    revision: z.string().default(''),
  }),
  libros: esquemaLibros,
  traidos: z.array(z.string()),
  retirada: z.boolean(),
  comprobadaEn: z.string(),
});

const esquemaPublicadas = z.array(
  esquemaBiblia.shape.traduccion.extend({ informacion: z.string().nullable().default(null) }),
);

/** Número y texto. Son treinta y un mil: sin nombres de campo ocupan bastante menos. */
const esquemaCapitulo = z.array(z.tuple([z.number(), z.string()]));

/** Deja que la pantalla responda entre un capítulo y otro. */
const dejarPintar = (): Promise<void> => new Promise((seguir) => setTimeout(seguir, 0));

export interface DependenciasBibliaGuardada {
  readonly almacen: AlmacenLocal;
  readonly usuarioId: string;
  readonly claveNotas: () => ClaveContenido;
  readonly claveHash: () => Uint8Array;
}

export function crearRepositorioBibliaGuardada(dependencias: DependenciasBibliaGuardada) {
  const { almacen, usuarioId } = dependencias;

  const vinculo = (tipoEntidad: string, entidadId: string): VinculoRegistro => ({
    usuarioId,
    tipoEntidad,
    entidadId,
  });
  const idDeCapitulo = (libro: string, capitulo: number): string => `${libro}.${capitulo}`;

  function cerrar(tipo: string, id: string, contenido: unknown, descargadoEn: string): Descarga {
    return {
      tipo,
      id,
      sobre: cifrar({
        contenido: JSON.stringify(contenido),
        // Se pide cada vez, y no una para todo el libro: si la aplicación se bloquea
        // por el camino, la clave que se tuviera guardada ya estaría borrada.
        clave: dependencias.claveNotas(),
        claveHash: dependencias.claveHash(),
        vinculo: vinculo(tipo, id),
      }),
      descargadoEn,
    };
  }

  const cerrarBiblia = (biblia: BibliaGuardada): Descarga =>
    cerrar(TIPO_BIBLIA_GUARDADA, biblia.traduccion.id, biblia, biblia.comprobadaEn);

  function abrir<T>(descarga: Descarga, clave: ClaveContenido, esquema: z.ZodType<T>): T | null {
    try {
      const { sobre, tipo, id } = descarga;
      return esquema.parse(JSON.parse(descifrar({ sobre, clave, vinculo: vinculo(tipo, id) })));
    } catch {
      return null;
    }
  }

  async function listar(): Promise<readonly BibliaGuardada[]> {
    // Fuera de `abrir`: con la aplicación bloqueada no hay clave, y eso no es que no
    // haya nada bajado.
    const clave = dependencias.claveNotas();
    return (await almacen.listarDescargas(TIPO_BIBLIA_GUARDADA)).flatMap(
      (descarga) => abrir(descarga, clave, esquemaBiblia) ?? [],
    );
  }

  /** La que se eligió en este teléfono. `null` si nunca se ha elegido ninguna. */
  async function elegida(): Promise<Traduccion | null> {
    const descarga = await almacen.obtenerDescarga(LA_ELEGIDA.tipo, LA_ELEGIDA.id);
    if (descarga === null) return null;
    return abrir(descarga, dependencias.claveNotas(), esquemaBiblia.shape.traduccion);
  }

  /** Va entera, y no solo cuál es: sin conexión, o si deja de publicarse, hay que nombrarla. */
  async function elegir(traduccion: Traduccion): Promise<void> {
    await almacen.guardarDescargas([cerrar(LA_ELEGIDA.tipo, LA_ELEGIDA.id, traduccion, '')]);
  }

  async function loVisto<T>(id: string, esquema: z.ZodType<T>): Promise<T | null> {
    const descarga = await almacen.obtenerDescarga(LO_VISTO.tipo, id);
    return descarga === null ? null : abrir(descarga, dependencias.claveNotas(), esquema);
  }
  const anotarLoVisto = async (id: string, contenido: unknown): Promise<void> =>
    almacen.guardarDescargas([cerrar(LO_VISTO.tipo, id, contenido, '')]);
  const idDeSusLibros = (traduccionId: string): string => `libros:${traduccionId}`;

  /** `null` si nunca han llegado a este teléfono. */
  const publicadasVistas = (): Promise<readonly Traduccion[] | null> =>
    loVisto(LO_VISTO.publicadas, esquemaPublicadas);
  const anotarPublicadas = (traducciones: readonly Traduccion[]): Promise<void> =>
    anotarLoVisto(LO_VISTO.publicadas, traducciones);
  const librosVistos = (traduccionId: string): Promise<readonly Libro[] | null> =>
    loVisto(idDeSusLibros(traduccionId), esquemaLibros);
  const anotarLibros = (traduccionId: string, losLibros: readonly Libro[]): Promise<void> =>
    anotarLoVisto(idDeSusLibros(traduccionId), losLibros);

  /** Los de una descargada. */
  async function libros(traduccionId: string): Promise<readonly Libro[] | null> {
    const descarga = await almacen.obtenerDescarga(TIPO_BIBLIA_GUARDADA, traduccionId);
    if (descarga === null) return null;
    const biblia = abrir(descarga, dependencias.claveNotas(), esquemaBiblia);
    return biblia === null || biblia.retirada ? null : biblia.libros;
  }

  async function capitulo(lugar: Lugar): Promise<readonly Versiculo[] | null> {
    const descarga = await almacen.obtenerDescarga(
      tipoDeTexto(lugar.traduccionId),
      idDeCapitulo(lugar.libro, lugar.capitulo),
    );
    return descarga === null ? null : versiculosDe(descarga, lugar);
  }

  const versiculosDe = (
    descarga: Descarga,
    { libro, capitulo: numeroDeCapitulo }: Pick<Lugar, 'libro' | 'capitulo'>,
  ): readonly Versiculo[] | null =>
    abrir(descarga, dependencias.claveNotas(), esquemaCapitulo)?.map(([numero, texto]) => ({
      libro,
      capitulo: numeroDeCapitulo,
      numero,
      texto,
    })) ?? null;

  /**
   * El texto entero, capítulo a capítulo y en el orden en que se lee. Son más de mil:
   * entre uno y otro se espera a quien los recibe, que puede dejar respirar a la pantalla.
   */
  async function recorrer(
    { traduccion, libros: losLibros }: BibliaGuardada,
    conCapitulo: (versiculos: readonly Versiculo[]) => Promise<void>,
  ): Promise<void> {
    const porId = new Map(
      (await almacen.listarDescargas(tipoDeTexto(traduccion.id))).map((una) => [una.id, una]),
    );
    for (const { codigo, capitulos } of [...losLibros].sort((a, b) => a.orden - b.orden)) {
      for (let numero = 1; numero <= capitulos; numero += 1) {
        const descarga = porId.get(idDeCapitulo(codigo, numero));
        if (descarga === undefined) continue;
        await conCapitulo(versiculosDe(descarga, { libro: codigo, capitulo: numero }) ?? []);
      }
    }
  }

  async function anotar(biblia: BibliaGuardada): Promise<void> {
    await almacen.guardarDescargas([cerrarBiblia(biblia)]);
  }

  /**
   * Guarda un libro y anota que ya está, las dos cosas a la vez: o está entero, o no
   * consta.
   *
   * Cerrarlo lleva un rato. Si mientras tanto deja de hacer falta —se ha cancelado, o
   * ya no hay wifi— no se escribe nada y devuelve `null`: escribirlo dejaría en el
   * teléfono el texto de algo que se acaba de quitar.
   */
  async function guardarLibro(parametros: {
    readonly biblia: BibliaGuardada;
    readonly libro: string;
    readonly versiculos: readonly Versiculo[];
    readonly sigueHaciendoFalta: () => boolean;
  }): Promise<BibliaGuardada | null> {
    const { biblia, libro, versiculos } = parametros;
    const porCapitulos = new Map<number, [number, string][]>();
    for (const { capitulo: numero, numero: versiculo, texto } of versiculos) {
      const deEste = porCapitulos.get(numero) ?? [];
      deEste.push([versiculo, texto]);
      porCapitulos.set(numero, deEste);
    }

    const tipo = tipoDeTexto(biblia.traduccion.id);
    const cerrados: Descarga[] = [];
    for (const [numero, contenido] of porCapitulos) {
      cerrados.push(cerrar(tipo, idDeCapitulo(libro, numero), contenido, biblia.comprobadaEn));
      await dejarPintar();
      if (!parametros.sigueHaciendoFalta()) return null;
    }

    const conEste = { ...biblia, traidos: [...biblia.traidos, libro] };
    await almacen.guardarDescargas([...cerrados, cerrarBiblia(conEste)]);
    return conEste;
  }

  async function quitar(traduccionId: string): Promise<void> {
    await almacen.quitarDescargas([
      { tipo: TIPO_BIBLIA_GUARDADA, id: traduccionId },
      { tipo: tipoDeTexto(traduccionId) },
    ]);
  }

  /** Quita el texto y deja dicho por qué. */
  async function retirar(biblia: BibliaGuardada): Promise<BibliaGuardada> {
    // Primero el texto. Al revés, si se corta entre medias, constaría como retirado
    // y seguiría aquí.
    await almacen.quitarDescargas([{ tipo: tipoDeTexto(biblia.traduccion.id) }]);
    const retirada = { ...biblia, traidos: [], retirada: true };
    await anotar(retirada);
    return retirada;
  }

  return {
    listar,
    elegida,
    elegir,
    publicadasVistas,
    anotarPublicadas,
    librosVistos,
    anotarLibros,
    libros,
    capitulo,
    recorrer,
    anotar,
    guardarLibro,
    quitar,
    retirar,
  };
}

export type RepositorioBibliaGuardada = ReturnType<typeof crearRepositorioBibliaGuardada>;

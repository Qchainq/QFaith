// Lo que alguien ha ido guardando en su Biblia, junto: lo que ha subrayado, lo que tiene
// entre sus favoritos y lo que ha escrito.
//
// Un pasaje es un versículo, o varios seguidos con lo mismo. Tres versículos subrayados de
// una vez son un pasaje y no tres, y uno que además tiene una nota va aparte: si no, no se
// sabría de cuál es.
import type { EstiloSubrayado, Lugar, Marcador, Referencia } from './biblia';

export const FILTROS_DE_LO_GUARDADO = ['todo', 'favoritos', 'subrayados', 'notas'] as const;
export type FiltroDeLoGuardado = (typeof FILTROS_DE_LO_GUARDADO)[number];

/** Dónde está un subrayado, sin lo que se escribiera al marcarlo. */
export interface SubrayadoSituado extends Lugar {
  readonly id: string;
  readonly versiculoInicio: number;
  readonly versiculoFin: number;
  readonly estilo: EstiloSubrayado;
  readonly creadoEn: string;
}

/** Dónde está una nota, sin lo que dice. */
export interface NotaSituada extends Referencia {
  readonly id: string;
  /** En cuál se leía al escribirla. Las de antes pueden no decirlo. */
  readonly traduccionId: string | null;
  readonly actualizadaEn: string;
}

export interface PasajeGuardado {
  readonly libro: string;
  readonly capitulo: number;
  /** Seguidos y en orden. Ninguno si lo que hay es una nota de todo el capítulo. */
  readonly versiculos: readonly number[];
  /** En cuál se guardó, que es en la que se enseña. */
  readonly traduccionId: string | null;
  readonly favorito: boolean;
  readonly subrayados: readonly SubrayadoSituado[];
  /** Los identificadores de sus notas. */
  readonly notas: readonly string[];
  /** Lo último que se hizo con él. */
  readonly tocadoEn: string;
}

interface EnUnVersiculo {
  readonly libro: string;
  readonly capitulo: number;
  readonly versiculo: number | null;
  traduccionId: string | null;
  favorito: boolean;
  readonly subrayados: SubrayadoSituado[];
  readonly notas: string[];
  tocadoEn: string;
}

/** Nadie subraya tanto de una vez: lo que lo diga está mal guardado. */
const MAXIMO_DE_UN_RANGO = 200;

const hasta = (inicio: number, fin: number): readonly number[] =>
  Array.from(
    { length: Math.min(Math.max(1, fin - inicio + 1), MAXIMO_DE_UN_RANGO) },
    (_, i) => inicio + i,
  );

/** Lo último que se tocó, primero. */
export function pasajesGuardados(
  {
    subrayados,
    marcadores,
    notas,
  }: {
    readonly subrayados: readonly SubrayadoSituado[];
    readonly marcadores: readonly Marcador[];
    readonly notas: readonly NotaSituada[];
  },
  filtro: FiltroDeLoGuardado,
): readonly PasajeGuardado[] {
  const versiculos = new Map<string, EnUnVersiculo>();
  const en = (
    { libro, capitulo }: { readonly libro: string; readonly capitulo: number },
    versiculo: number | null,
    traduccionId: string | null,
    cuando: string,
  ): EnUnVersiculo => {
    const clave = [libro, capitulo, versiculo].join(':');
    let uno = versiculos.get(clave);
    if (uno === undefined) {
      uno = {
        ...{ libro, capitulo, versiculo, traduccionId, tocadoEn: cuando },
        ...{ favorito: false, subrayados: [], notas: [] },
      };
      versiculos.set(clave, uno);
    } else if (cuando > uno.tocadoEn) {
      uno.tocadoEn = cuando;
      uno.traduccionId = traduccionId ?? uno.traduccionId;
    }
    return uno;
  };

  for (const subrayado of subrayados) {
    for (const numero of hasta(subrayado.versiculoInicio, subrayado.versiculoFin)) {
      en(subrayado, numero, subrayado.traduccionId, subrayado.creadoEn).subrayados.push(subrayado);
    }
  }
  for (const marcador of marcadores) {
    // Sin versículo es un capítulo leído, que no es algo guardado.
    if (marcador.versiculo === null) continue;
    en(marcador, marcador.versiculo, marcador.traduccionId, marcador.creadoEn).favorito = true;
  }
  for (const nota of notas) {
    const { versiculoInicio, versiculoFin } = nota;
    const suyos =
      versiculoInicio === null ? [null] : hasta(versiculoInicio, versiculoFin ?? versiculoInicio);
    for (const numero of suyos) {
      en(nota, numero, nota.traduccionId, nota.actualizadaEn).notas.push(nota.id);
    }
  }

  const entra = (uno: EnUnVersiculo): boolean => {
    if (filtro === 'favoritos') return uno.favorito;
    if (filtro === 'subrayados') return uno.subrayados.length > 0;
    return filtro === 'todo' || uno.notas.length > 0;
  };
  const enOrden = [...versiculos.values()]
    .filter(entra)
    .sort(
      (a, b) =>
        a.libro.localeCompare(b.libro) ||
        a.capitulo - b.capitulo ||
        (a.versiculo ?? 0) - (b.versiculo ?? 0),
    );

  const grupos: EnUnVersiculo[][] = [];
  for (const uno of enOrden) {
    const grupo = grupos[grupos.length - 1];
    const anterior = grupo?.[grupo.length - 1];
    if (grupo !== undefined && anterior !== undefined && vanJuntos(anterior, uno)) grupo.push(uno);
    else grupos.push([uno]);
  }

  return grupos
    .map((grupo): PasajeGuardado => {
      const [primero] = grupo as [EnUnVersiculo, ...EnUnVersiculo[]];
      const { libro, capitulo, traduccionId, favorito, notas: suyas } = primero;
      return {
        ...{ libro, capitulo, traduccionId, favorito },
        versiculos: grupo.flatMap(({ versiculo }) => (versiculo === null ? [] : [versiculo])),
        // Uno que cubre varios está en cada uno de ellos.
        subrayados: [...new Set(grupo.flatMap((uno) => uno.subrayados))],
        notas: suyas,
        tocadoEn: grupo.reduce(
          (ultimo, { tocadoEn }) => (tocadoEn > ultimo ? tocadoEn : ultimo),
          '',
        ),
      };
    })
    .sort((a, b) => b.tocadoEn.localeCompare(a.tocadoEn));
}

const vanJuntos = (uno: EnUnVersiculo, otro: EnUnVersiculo): boolean =>
  uno.libro === otro.libro &&
  uno.capitulo === otro.capitulo &&
  uno.versiculo !== null &&
  otro.versiculo === uno.versiculo + 1 &&
  uno.traduccionId === otro.traduccionId &&
  uno.favorito === otro.favorito &&
  uno.notas.join() === otro.notas.join();

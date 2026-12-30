// Lo que dice un pasaje citado fuera de la Biblia: en la traducción que se lee y, si ahora no
// se puede, en otra que sí esté.
import { useMemo } from 'react';

import { cargaFallida, mensajeDeFallo, type CargaFallida } from '@shared/errores/fallos';
import type { Referencia } from '@shared/services/contenido/referencia';

import type { Lugar, Traduccion, Versiculo } from '../models/biblia';
import { useCapitulo, useTextosDe, useTraducciones } from './useBiblia';
import { useOtraDondeLeer } from './useOtraDondeLeer';
import { useEnQueSeLee } from './useTraduccionPreferida';

const NINGUNO = { traduccionId: null, libro: null, capitulo: 0 } as const;

/** Los de ese pasaje. Sin versículos, el capítulo entero. */
export const versiculosDe = (
  capitulo: readonly Versiculo[],
  { versiculoInicio, versiculoFin }: Referencia,
): readonly Versiculo[] =>
  versiculoInicio === null
    ? capitulo
    : capitulo.filter(
        ({ numero }) => numero >= versiculoInicio && numero <= (versiculoFin ?? versiculoInicio),
      );

export interface TextoDelPasaje {
  readonly versiculos: readonly Versiculo[];
  /** De quién es ese texto. `null` mientras no se sepa. */
  readonly traduccion: Traduccion | null;
  readonly buscando: boolean;
  /** Por qué no está, y cómo volver a pedirlo. `error` es clave de i18n. */
  readonly sinTexto: CargaFallida | null;
}

export function useTextoDelPasaje(pasaje: Referencia): TextoDelPasaje {
  const enQueSeLee = useEnQueSeLee();
  const { enCual, traducciones } = enQueSeLee;
  const publicadas = useTraducciones();
  const preferida = enCual?.enOrden[0]?.traduccion ?? null;
  const pedido: Lugar | null =
    preferida === null
      ? null
      : { traduccionId: preferida.id, libro: pasaje.libro, capitulo: pasaje.capitulo };
  const { otra, mirando } = useOtraDondeLeer(pedido, enQueSeLee);
  const lugar = otra?.lugar ?? pedido;
  const capitulo = useCapitulo(lugar ?? NINGUNO);

  const { data } = capitulo;
  const versiculos = useMemo(() => versiculosDe(data ?? [], pasaje), [data, pasaje]);
  const buscando =
    enCual === null ||
    mirando ||
    (preferida === null ? publicadas.isPending : capitulo.isPending && !capitulo.isLoadingError);

  const sinTexto = ((): CargaFallida | null => {
    if (buscando || versiculos.length > 0) return null;
    const fallida = cargaFallida(capitulo, publicadas);
    if (fallida === null) {
      return {
        error: preferida === null ? 'biblia.pasaje.sinBiblia' : 'biblia.pasaje.noLoTrae',
        alReintentar: () => void capitulo.refetch(),
      };
    }
    return {
      ...fallida,
      error: mensajeDeFallo(
        capitulo.error ?? publicadas.error,
        'errores.cargar',
        'biblia.pasaje.sinConexion',
      ),
    };
  })();

  return {
    versiculos,
    traduccion: traducciones.find(({ id }) => id === lugar?.traduccionId) ?? null,
    buscando,
    sinTexto,
  };
}

export interface PasajesAMano {
  /** Todavía se está mirando. */
  readonly mirando: boolean;
  /** Todos se pueden abrir ahora mismo. */
  readonly seAbren: boolean;
  /** Y también sin conexión, porque están en una Biblia que se tiene en el teléfono. */
  readonly sinConexion: boolean;
}

/**
 * Si unos pasajes se podrán abrir cuando hagan falta. Los pide ya: lo que se ha traído una vez
 * se queda mientras la aplicación siga abierta.
 */
export function usePasajesAMano(pasajes: readonly Referencia[]): PasajesAMano {
  const { enCual } = useEnQueSeLee();
  const publicadas = useTraducciones();
  const enOrden = enCual?.enOrden;
  const preferida = enOrden?.[0]?.traduccion.id ?? null;
  const delTelefono = enOrden?.find(({ enElTelefono }) => enElTelefono)?.traduccion.id ?? null;
  const capitulos = useMemo(
    () => [
      ...new Map(
        pasajes.map(({ libro, capitulo }) => [`${libro} ${capitulo}`, { libro, capitulo }]),
      ).values(),
    ],
    [pasajes],
  );
  const lugares = useMemo(
    () =>
      [...new Set([preferida, delTelefono])].flatMap((traduccionId) =>
        traduccionId === null ? [] : capitulos.map((cual) => ({ traduccionId, ...cual })),
      ),
    [capitulos, preferida, delTelefono],
  );
  const { estadoDe, textoDe } = useTextosDe(lugares);
  const estaEn = (traduccionId: string | null, cual: (typeof capitulos)[number]): boolean =>
    traduccionId !== null && textoDe({ traduccionId, ...cual }).length > 0;
  return {
    mirando:
      enCual === null ||
      (preferida === null
        ? publicadas.isPending
        : lugares.some((lugar) => estadoDe(lugar) === 'llegando')),
    seAbren: capitulos.every((cual) => estaEn(preferida, cual) || estaEn(delTelefono, cual)),
    sinConexion: capitulos.every((cual) => estaEn(delTelefono, cual)),
  };
}

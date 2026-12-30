// Lo último que se ha leído: para volver a ello, no para contarlo.
//
// Qué lee una persona, y cuándo, dice mucho de por dónde está pasando. Por eso no sale
// del teléfono, no se guarda para siempre y se puede borrar.
import { z } from 'zod';

import { diaDe } from '@shared/i18n/fechas';

import { claveDeLugar, type Capitulo, type Lugar } from './biblia';

export const esquemaLecturas = z.array(
  z.object({
    traduccionId: z.string(),
    libro: z.string(),
    capitulo: z.number(),
    leidaEn: z.string(),
    versiculos: z.number().optional(),
  }),
);

/** Un capítulo que se ha tenido abierto. */
export interface Lectura extends Lugar {
  /** Instante en UTC. */
  readonly leidaEn: string;
  /** Cuántos tiene. Las de antes no lo dicen. */
  readonly versiculos?: number | undefined;
}

export interface LecturasDeUnDia {
  /** `AAAA-MM-DD`, en la hora del teléfono. */
  readonly dia: string;
  readonly lecturas: readonly Lectura[];
}

/** Más atrás ya no es lo último. */
export const MAXIMO_DE_LECTURAS = 100;

/**
 * Lo leído, con un capítulo más. La última, primero. El que se abre varias veces en un
 * día está una vez, donde se abrió por última vez.
 */
export function conLectura(
  lecturas: readonly Lectura[],
  { traduccionId, libro, capitulo, versiculos }: Omit<Lectura, 'leidaEn'>,
  leidaEn: string,
): readonly Lectura[] {
  const nueva = {
    ...{ traduccionId, libro, capitulo, leidaEn },
    ...(versiculos === undefined ? {} : { versiculos }),
  };
  const esLaMisma = (una: Lectura): boolean =>
    claveDeLugar(una) === claveDeLugar(nueva) && diaDe(una.leidaEn) === diaDe(leidaEn);
  return [nueva, ...lecturas.filter((una) => !esLaMisma(una))].slice(0, MAXIMO_DE_LECTURAS);
}

/**
 * Cada capítulo una vez, por la última que se abrió, y sin el que ya se propone seguir. Da
 * igual en qué traducción: es el mismo capítulo.
 */
export function ultimasSinRepetir(
  lecturas: readonly Lectura[],
  sin: Capitulo | null,
): readonly Lectura[] {
  const clave = ({ libro, capitulo }: Capitulo): string => `${libro}:${capitulo}`;
  const vistas = new Set(sin === null ? [] : [clave(sin)]);
  return lecturas.filter((una) => {
    if (vistas.has(clave(una))) return false;
    vistas.add(clave(una));
    return true;
  });
}

export function lecturasPorDia(lecturas: readonly Lectura[]): readonly LecturasDeUnDia[] {
  const dias = new Map<string, Lectura[]>();
  for (const lectura of lecturas) {
    const dia = diaDe(lectura.leidaEn);
    const deEse = dias.get(dia);
    if (deEse === undefined) dias.set(dia, [lectura]);
    else deEse.push(lectura);
  }
  return [...dias].map(([dia, deEse]) => ({ dia, lecturas: deEse }));
}

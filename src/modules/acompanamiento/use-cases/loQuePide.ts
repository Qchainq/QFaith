// Lo que pide algo ahora de una persona: que quiere hablar, o que toca mirar un objetivo.
import type { Acompanamiento, HojaDeQuienEsAcompanado } from '../models/hojas';
import { estaEnPie, type ContenidoVinculo, type Proceso } from '../models/registros';

export type PideHablar = NonNullable<HojaDeQuienEsAcompanado['hablar']>;

/** Que quiere hablar, si lo ha pedido y todavía no se ha dado por hablado. */
export function pideHablar(
  { acompanamientoId, hablarAtendido }: ContenidoVinculo,
  acompanamientos: readonly Acompanamiento[],
): PideHablar | null {
  if (acompanamientoId === '') return null;
  for (const uno of acompanamientos) {
    if (!uno.soyMentor || uno.id !== acompanamientoId) continue;
    const hablar = uno.hoja?.hablar ?? null;
    return hablar === null || hablar.id === hablarAtendido ? null : hablar;
  }
  return null;
}

/** El primer día en que se quedó en mirar un objetivo, si es ese o uno anterior. */
export function tocaMirarObjetivo(
  proceso: Pick<Proceso, 'objetivos'> | null,
  hasta: string,
): string | null {
  const dias = (proceso?.objetivos ?? []).flatMap((objetivo) =>
    estaEnPie(objetivo) && objetivo.revisar !== null && objetivo.revisar <= hasta
      ? [objetivo.revisar]
      : [],
  );
  return dias.sort()[0] ?? null;
}

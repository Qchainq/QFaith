// Lo de hoy que se marca con un toque desde Inicio: los hábitos, y las metas que se apuntan a mano.
//
// Solo lo que queda. Lo hecho ya se ve arriba, contado; aquí sería una lista más larga.
import { claveDe, type Renglon } from '@modules/agenda/models/renglon';
import { loDeHoyEn, type MetaContada } from '@modules/metas/use-cases/avance';

export type PorMarcar = {
  /** Dice también de qué día es: lo que se marcó ayer no cuenta como marcado hoy. */
  readonly clave: string;
  readonly hecho: boolean;
} & (
  | { readonly de: 'habito'; readonly habito: Renglon }
  | { readonly de: 'meta'; readonly contada: MetaContada }
);

const deLaMeta = (contada: MetaContada, hoy: string): readonly PorMarcar[] => {
  const como = loDeHoyEn(contada, hoy);
  // La que cuenta sola, por una cita, no se marca. Y a la que ya llegó no le queda nada por hoy.
  if (como === null || como === 'sola') return [];
  if (como === 'porPoner' && contada.avance.llego) return [];
  return [{ de: 'meta', clave: `${contada.meta.id}:${hoy}`, hecho: como === 'puesto', contada }];
};

/**
 * Lo que queda por marcar, y lo que se acaba de marcar aquí: si se fuera al tocarlo, un toque sin
 * querer no se podría deshacer.
 */
export function porMarcarHoy(
  habitos: readonly Renglon[],
  metas: readonly MetaContada[],
  { hoy, marcadas }: { readonly hoy: string; readonly marcadas: ReadonlySet<string> },
): readonly PorMarcar[] {
  return [
    ...habitos.map((habito): PorMarcar => ({
      de: 'habito',
      clave: claveDe(habito),
      hecho: habito.hecho === true,
      habito,
    })),
    ...metas.flatMap((contada) => deLaMeta(contada, hoy)),
  ].filter(({ hecho, clave }) => !hecho || marcadas.has(clave));
}

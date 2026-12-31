// «¿Cuándo puedes?»: los ratos libres de estos días, para mandárselos a alguien.
//
// **Solo dice cuándo se puede, nunca qué hay cuando no.** Ni «ocupado con el dentista», ni
// siquiera que hay algo: un día sin sitio no sale.
import { diasDe, libreEse, RATO_DE_CADA_MOMENTO, type Donde, type Momento } from './huecos';
import { aCuartos, enHora, FIN_DEL_DIA, loComun, loQueDura } from './ratos';

export interface DiaLibre {
  readonly dia: string;
  readonly ratos: readonly { readonly desde: string; readonly hasta: string }[];
}

export function cuandoPuedo(
  donde: Donde,
  {
    desde,
    hasta,
    minutos,
    momento = null,
  }: {
    readonly desde: string;
    readonly hasta: string;
    /** Lo que se necesita: un rato más corto no sirve. */
    readonly minutos: number;
    /** Solo por la mañana, por la tarde o por la noche. */
    readonly momento?: Momento | null;
  },
): readonly DiaLibre[] {
  const suyo = momento === null ? { desde: 0, hasta: FIN_DEL_DIA } : RATO_DE_CADA_MOMENTO[momento];
  return diasDe(desde, hasta).flatMap((dia) => {
    const ratos = libreEse(dia, donde)
      .flatMap((rato) => loComun(rato, suyo) ?? [])
      .map((rato) => ({ desde: aCuartos(rato.desde), hasta: Math.floor(rato.hasta / 15) * 15 }))
      .filter((rato) => loQueDura(rato) >= minutos)
      .map((rato) => ({ desde: enHora(rato.desde), hasta: enHora(rato.hasta) }));
    return ratos.length === 0 ? [] : [{ dia, ratos }];
  });
}

// Un día, leído como un día: cuándo hay que salir, qué se junta y dónde queda sitio.
//
// Se calcula con todo lo que hay, aunque solo se esté viendo una parte: que la reunión se junte
// con el médico no depende de lo que se mire. Y de los días que ya pasaron no se dice nada, que
// ya no hay nada que cambiar.
import { claveDe, type Renglon } from '../../models/renglon';
import { camino, choquesDe, type Choque } from '../organizar/choques';
import { comoHueco, libreEse, type Donde, type Hueco } from '../organizar/huecos';
import { loOcupado, type Dias, type Ocupado } from '../organizar/ocupado';
import { aCuartos, enHora, enMinutos } from '../organizar/ratos';

export interface ElDia {
  /** Por la clave de su renglón, la hora de salir hacia cada cosa. */
  readonly salidas: ReadonlyMap<string, string>;
  /** Lo que se junta, sin lo que ya se dijo que está bien así. */
  readonly choques: readonly Choque[];
  /** Los ratos libres. Ninguno si el día entero lo está: no hace falta decirlo. */
  readonly huecos: readonly Hueco[];
}

/** Menos de esto no es un rato en el que quepa algo. */
const UN_RATO = 30;

export const claveDeChoque = ({ uno, otro }: Choque): string => `${claveDe(uno)}|${claveDe(otro)}`;

/** Cuándo salir para cada cosa. Si se acaba de estar en el mismo sitio, ya se está allí. */
function salidasDe(ocupado: readonly Ocupado[], desde: number): ReadonlyMap<string, string> {
  const salidas = new Map<string, string>();
  ocupado.forEach(({ renglon, desde: empieza }, i) => {
    const { hora, traslado } = renglon;
    // Lo que viene de la noche anterior ya empezó.
    if (hora === null || enMinutos(hora) !== empieza || traslado === undefined) return;
    if (empieza <= desde || empieza < traslado) return;
    const antes = ocupado[i - 1];
    // Con tiempo de ir y volver en medio, no se sabe dónde se habrá estado.
    const seguidas = antes !== undefined && empieza - antes.hasta < 2 * traslado;
    if (seguidas && camino(antes.renglon, renglon) === 0) return;
    salidas.set(claveDe(renglon), enHora(empieza - traslado));
  });
  return salidas;
}

function huecosDe(dia: string, donde: Donde): readonly Hueco[] {
  return libreEse(dia, donde).flatMap(({ desde, hasta }) => {
    const [empieza, acaba] = [aCuartos(desde), Math.floor(hasta / 15) * 15];
    return acaba - empieza < UN_RATO ? [] : [comoHueco(dia, empieza, acaba - empieza)];
  });
}

const NADA: ElDia = { salidas: new Map(), choques: [], huecos: [] };

/** `aSabiendas`: las claves de los choques que ya se dijo que están bien así. */
export function verElDia(dia: string, donde: Donde, aSabiendas: readonly string[] = []): ElDia {
  const { hoy, ahora } = donde.cuando;
  if (dia < hoy) return NADA;
  const ocupado = loOcupado(donde.dias, dia);
  if (ocupado.length === 0) return NADA;
  const desde = dia === hoy ? ahora : 0;
  // De lo que ya acabó no hay nada que cambiar.
  const porVenir = ocupado.filter(({ hasta }) => hasta > desde);
  return {
    salidas: salidasDe(ocupado, desde),
    choques: choquesDe(porVenir).filter((choque) => !aSabiendas.includes(claveDeChoque(choque))),
    huecos: huecosDe(dia, donde),
  };
}

/** Lo que dura lo que se apunta en un hueco mientras no se diga otra cosa. */
const LO_QUE_DURA = 60;

/** Para apuntar algo en un hueco largo: una hora desde que empieza, y no las cinco que tiene. */
export function paraApuntarEn({ dia, hora, horaFin }: Hueco): Hueco {
  const desde = enMinutos(hora);
  return comoHueco(dia, desde, Math.min(LO_QUE_DURA, enMinutos(horaFin) - desde));
}

const NINGUNO: readonly Renglon[] = [];

/** Lo que más importa de ese día, por el orden en que se eligió. Lo que ya no está, no sale. */
export function loQueMasImporta(
  dias: Dias,
  dia: string,
  importantes: readonly string[],
): readonly Renglon[] {
  if (importantes.length === 0) return NINGUNO;
  const porClave = new Map((dias.get(dia) ?? NINGUNO).map((uno) => [claveDe(uno), uno]));
  return importantes.flatMap((clave) => {
    const uno = porClave.get(clave);
    return uno === undefined ? [] : [uno];
  });
}

/** Sin las que no tienen hora y ya salen arriba. Las que la tienen siguen también en su sitio. */
export function elRestoDelDia(
  renglones: readonly Renglon[],
  arriba: readonly Renglon[],
): readonly Renglon[] {
  const yaEstan = new Set(arriba.filter(({ hora }) => hora === null).map(claveDe));
  return yaEstan.size === 0 ? renglones : renglones.filter((uno) => !yaEstan.has(claveDe(uno)));
}

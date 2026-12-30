// Lo que se apunta con la mano en las metas, para contarlo con lo demás que se ha hecho.
import type { Hecho } from '@modules/progreso/models/progreso';

import { unaPorDia, type Marca, type Meta } from '../models/meta';

const veces = (cuantas: number, dia: string): readonly string[] => Array<string>(cuantas).fill(dia);

/**
 * Los días de cada encuentro: las citas que ya pasaron y los apuntados a mano, uno por cada vez.
 *
 * Quien apunta «Hoy sí» y además tenía la cita en la agenda ha estado con alguien una vez, y no
 * dos: de cada día vale lo que más diga. Solo suma el que se apuntó sabiendo que la cita ya
 * contaba.
 */
export function juntarEncuentros(
  citas: readonly string[],
  marcas: readonly Marca[],
): readonly string[] {
  const dias = new Set([...citas, ...marcas.map(({ dia }) => dia)]);
  return [...dias].flatMap((dia) => {
    const suyas = marcas.filter((marca) => marca.dia === dia);
    const deMas = suyas.filter(({ ademas }) => ademas === true).length;
    const enLaAgenda = citas.filter((cita) => cita === dia).length;
    return veces(Math.max(enLaAgenda, suyas.length - deMas) + deMas, dia);
  });
}

/** Los días de las citas con alguien que ya pasaron, sin lo apuntado en las metas. */
export const diasDeCita = (hechos: readonly Hecho[]): readonly string[] =>
  hechos.flatMap(({ que, de, dia }) =>
    que === 'encuentros' && de?.tipo === 'agenda_items' ? [dia] : [],
  );

/**
 * Lo apuntado en las metas que no está ya en `hechos`: lo de las propias, y los encuentros que
 * no salen de una cita. Lo de las demás se cuenta donde se hace.
 */
export function loApuntadoEnMetas(
  metas: readonly Meta[],
  hechos: readonly Hecho[],
): readonly Hecho[] {
  const citas = diasDeCita(hechos);
  const cuantasHay = (dias: readonly string[], dia: string) =>
    dias.filter((uno) => uno === dia).length;

  // Dos metas de acompañar pueden llevar apuntado el mismo rato: de cada día, la que más tenga.
  const encuentros = new Map<string, number>();
  for (const { clase, marcas } of metas) {
    if (clase !== 'personas') continue;
    const suyos = juntarEncuentros(citas, marcas);
    for (const dia of new Set(marcas.map((marca) => marca.dia))) {
      const sobreLaAgenda = cuantasHay(suyos, dia) - cuantasHay(citas, dia);
      encuentros.set(dia, Math.max(encuentros.get(dia) ?? 0, sobreLaAgenda));
    }
  }
  return [
    ...[...encuentros].flatMap(([dia, cuantos]) =>
      veces(cuantos, dia).map((cuando): Hecho => ({
        que: 'encuentros',
        dia,
        cuando,
        de: null,
      })),
    ),
    ...metas.flatMap((meta) => {
      if (meta.clase !== 'propia') return [];
      const dias = meta.marcas.map(({ dia }) => dia);
      return (unaPorDia(meta) ? [...new Set(dias)] : dias).map((dia): Hecho => ({
        que: 'metas',
        dia,
        cuando: dia,
        de: { tipo: 'goals', id: meta.id },
        nombre: meta.titulo,
      }));
    }),
  ];
}

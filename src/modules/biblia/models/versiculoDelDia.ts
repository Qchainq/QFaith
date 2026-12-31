// Qué pasaje toca cada día.
//
// Aquí solo hay referencias: el texto es de quien publica cada traducción, y sale de la
// que lea la persona. Son pasajes conocidos, de los que se entienden solos. Cada día es
// el mismo para todo el mundo: no depende de lo que nadie haya escrito ni sentido.
import type { Referencia } from '@shared/services/contenido/referencia';

import type { Versiculo } from './biblia';

/** Dos seguidos no son nunca del mismo libro. */
export const PASAJES_DEL_DIA = [
  'LAM 3:22-23',
  'PSA 23:1-3',
  'JHN 14:27',
  'ISA 41:10',
  'PHP 4:6-7',
  'PRO 3:5-6',
  'MAT 11:28-30',
  'PSA 46:1',
  'ROM 8:38-39',
  'JOS 1:9',
  '1PE 5:7',
  'PSA 121:1-2',
  '2CO 12:9',
  'ISA 40:31',
  'JHN 15:5',
  'PSA 34:18',
  'EPH 2:8',
  'DEU 31:8',
  'MRK 12:30-31',
  'PSA 103:2-4',
  'HEB 4:16',
  'JER 29:11',
  'GAL 5:22-23',
  'PSA 27:1',
  '1JN 4:19',
  'ZEP 3:17',
  'LUK 1:37',
  'PSA 139:23-24',
  'COL 3:12-13',
  'MIC 6:8',
  'JHN 8:12',
  'PSA 91:1-2',
  'ROM 12:2',
  'NAM 1:7',
  'JAS 1:5',
  'PSA 118:24',
  '1CO 13:4-7',
  'ISA 43:2',
  'MAT 6:33-34',
  'PSA 55:22',
  '2TI 1:7',
  'NUM 6:24-26',
  'JHN 3:16',
  'PSA 119:105',
  'ROM 15:13',
  'PRO 16:3',
  'HEB 13:8',
  'ISA 26:3',
  'EPH 4:32',
  'PSA 145:18',
  '1TH 5:16-18',
  'EXO 14:14',
  'JHN 10:10-11',
  'PSA 37:5',
  'ROM 5:8',
  'HAB 3:17-18',
  'MAT 5:14-16',
  'PSA 62:1-2',
  '2CO 5:17',
  'PRO 4:23',
  '1JN 1:9',
  'ISA 55:8-9',
  'JHN 13:34-35',
  'PSA 100:4-5',
  'COL 3:23',
  '1SA 16:7',
  'REV 21:4',
  'PSA 16:11',
  'HEB 11:1',
  'PRO 17:17',
  'LUK 6:31',
  'PSA 90:12',
  'ROM 8:28',
  'ISA 53:5',
  'PHP 4:13',
  'ECC 3:1',
  'MAT 7:7-8',
  'PSA 40:1-2',
  'GAL 6:9',
  'JHN 16:33',
  'PSA 19:14',
  'EPH 3:20-21',
  'DEU 6:4-5',
  'JAS 1:17',
  'PSA 51:10',
  'ROM 12:12',
  'ISA 9:6',
  '1CO 10:13',
  'PSA 30:5',
  'MAT 5:9',
  'JER 17:7',
  'JHN 11:25-26',
  'PSA 143:8',
  'PRO 15:1',
  '2CO 4:16',
  'PSA 56:3',
  'COL 3:16',
  'LUK 12:32',
  'ISA 58:11',
  'PSA 133:1',
  'PHP 1:6',
  'MAT 28:19-20',
  'RUT 1:16',
  'PSA 4:8',
  'ROM 8:1',
  'PRO 18:10',
  '1CO 16:14',
  'PSA 126:5',
  'JHN 1:14',
  'PSA 84:11',
  'EPH 6:10',
  'JER 31:3',
  'MAT 18:20',
  'PSA 32:7-8',
  '2TH 3:3',
  'PSA 73:26',
  '1PE 4:10',
  'JHN 14:6',
  'PSA 42:11',
  'GEN 1:27',
  'ROM 10:17',
  'HOS 6:3',
  'PSA 107:1',
] as const;

export interface PasajeDelDia extends Referencia {
  readonly versiculoInicio: number;
  readonly versiculoFin: number;
}

const MS_POR_DIA = 24 * 60 * 60 * 1000;

function leerPasaje(escrito: string): PasajeDelDia {
  const [libro = '', lugar = ''] = escrito.split(' ');
  const [capitulo, versiculos = ''] = lugar.split(':');
  const [inicio, fin = inicio] = versiculos.split('-');
  return {
    libro,
    capitulo: Number(capitulo),
    versiculoInicio: Number(inicio),
    versiculoFin: Number(fin),
  };
}

/** El pasaje de un día, `AAAA-MM-DD`. Al acabarse la lista, se vuelve a empezar. */
export function pasajeDelDia(dia: string): PasajeDelDia {
  const cuantosDias = Date.parse(`${dia}T00:00:00.000Z`) / MS_POR_DIA;
  return leerPasaje(PASAJES_DEL_DIA[cuantosDias % PASAJES_DEL_DIA.length] ?? PASAJES_DEL_DIA[0]);
}

/**
 * `null` si a la traducción le falta algún versículo: a medias diría otra cosa. Sin decir
 * versículo, es el capítulo entero.
 */
export function textoDelPasaje(
  { versiculoInicio, versiculoFin }: Pick<Referencia, 'versiculoInicio' | 'versiculoFin'>,
  capitulo: readonly Versiculo[],
): string | null {
  const juntos = (cuales: readonly Versiculo[]) => cuales.map(({ texto }) => texto).join(' ');
  if (versiculoInicio === null) return capitulo.length === 0 ? null : juntos(capitulo);
  const hasta = versiculoFin ?? versiculoInicio;
  const suyos = capitulo.filter(({ numero }) => numero >= versiculoInicio && numero <= hasta);
  return suyos.length === hasta - versiculoInicio + 1 ? juntos(suyos) : null;
}

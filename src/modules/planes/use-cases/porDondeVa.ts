// Por qué capítulo se va de una lectura, para abrir la Biblia justo ahí y para decirlo.
import { minutosUnoAUno, type PorDondeVa } from '../models/lectura';
import type { DiaPlan } from '../models/plan';
import { estaLeida, paradasDe } from './lecturaDelCapitulo';

/**
 * El capítulo por el que se sigue: el primero que falta, y si no falta ninguno, el último.
 *
 * `null` si la lectura no es solo abrir la Biblia. En las de un plan publicado hay un texto que
 * sitúa el pasaje y unas preguntas: yendo directamente al capítulo, nadie los vería.
 */
export function porDondeVa(
  dia: Pick<DiaPlan, 'referencias' | 'contenido'>,
  hechos: readonly string[],
): PorDondeVa | null {
  if (dia.contenido !== '') return null;
  const paradas = paradasDe(dia);
  const faltan = paradas.filter((una) => !estaLeida(una, hechos));
  const parada = faltan[0] ?? paradas.at(-1);
  if (parada === undefined) return null;
  const { libro, capitulo, versiculo } = parada;
  return {
    pasaje: { libro, capitulo, versiculoInicio: versiculo, versiculoFin: null },
    aMedias: faltan.length > 0 && faltan.length < paradas.length,
    acabada: faltan.length === 0,
    minutos: minutosUnoAUno(faltan.flatMap(({ claves }) => claves)),
  };
}

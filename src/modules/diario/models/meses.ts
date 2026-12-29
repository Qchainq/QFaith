// El diario, repartido por meses para leerlo.
import type { EntradaEnLista } from './entradaDiario';

export interface MesDelDiario {
  /** `AAAA-MM`. */
  readonly mes: string;
  readonly entradas: readonly EntradaEnLista[];
}

/** Llegan de la más reciente a la más antigua, y así se quedan. */
export function porMeses(entradas: readonly EntradaEnLista[]): readonly MesDelDiario[] {
  const meses: { mes: string; entradas: EntradaEnLista[] }[] = [];
  for (const entrada of entradas) {
    const mes = entrada.fecha.slice(0, 7);
    const ultimo = meses.at(-1);
    if (ultimo?.mes === mes) ultimo.entradas.push(entrada);
    else meses.push({ mes, entradas: [entrada] });
  }
  return meses;
}

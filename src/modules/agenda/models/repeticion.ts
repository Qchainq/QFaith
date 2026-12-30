// Cada cuánto se repite algo, y qué días cae.
//
// Un día es `AAAA-MM-DD` y se cuenta sin horas ni husos: «cada martes» es cada martes
// donde esté la persona, también la semana del cambio de hora.
//
// De una serie se guarda la primera vez y la regla, nunca la lista de días. Lo que se
// aparta de la regla —un martes que no hubo— se guarda como lo que es, una excepción.
import {
  diaDeLaSemanaDe,
  mesDe,
  moverDia,
  moverMes,
  ultimoDiaDe,
  type Mes,
} from '@shared/i18n/calendario';
import { EL_ULTIMO, type Repeticion } from '@shared/services/contenido/agenda';
import { diaDelCumple } from '@shared/services/contenido/lider';

/** Lo que hace falta de algo para saber qué días cae. */
export interface Serie {
  /** El de la primera vez, o `null` si no tiene. */
  readonly fecha: string | null;
  readonly repeticion: Repeticion | null;
  /** Los días que tocaba y no hubo, o que se cambiaron. */
  readonly saltadas: readonly string[];
}

/** Un cumpleaños cae cada año. El 29 de febrero, donde no lo hay, el 28. */
export const serieDelCumple = (cumple: string): Serie => ({
  fecha: diaDelCumple(cumple),
  repeticion: { cada: 'ano', intervalo: 1, dias: [], orden: null, hasta: null },
  saltadas: [],
});

const MS_POR_DIA = 86_400_000;
const enDias = (dia: string): number => new Date(`${dia}T00:00:00.000Z`).getTime() / MS_POR_DIA;

/** Cuántos días van de uno a otro. Negativo si el segundo es anterior. */
export const diasEntre = (uno: string, otro: string): number => enDias(otro) - enDias(uno);

const mesesEntre = (uno: Mes, otro: Mes): number =>
  (otro.ano - uno.ano) * 12 + (otro.mes - uno.mes);

/** El mismo número en otro mes. El 31, donde no lo hay, es el último. */
function mismoNumero(dia: string, mes: Mes): string {
  const ultimo = ultimoDiaDe(mes);
  const numero = dia.slice(8);
  return numero > ultimo.slice(8) ? ultimo : `${ultimo.slice(0, 8)}${numero}`;
}

/** El segundo jueves de un mes, o el último. */
export function porOrden(mes: Mes, diaDeLaSemana: number, orden: number): string {
  const ultimo = ultimoDiaDe(mes);
  if (orden === EL_ULTIMO) {
    return moverDia(ultimo, -((diaDeLaSemanaDe(ultimo) - diaDeLaSemana + 7) % 7));
  }
  const primero = `${ultimo.slice(0, 8)}01`;
  const hastaElPrimero = (diaDeLaSemana - diaDeLaSemanaDe(primero) + 7) % 7;
  return moverDia(primero, hastaElPrimero + (orden - 1) * 7);
}

/** Qué orden es el de un día en su mes. Del 29 en adelante solo puede ser el último. */
export const ordenDe = (dia: string): number => Math.ceil(Number(dia.slice(8)) / 7);

/** Los días de una vuelta, en orden. La 0 es la de la primera vez. */
function diasDeLaVuelta(fecha: string, repeticion: Repeticion, vuelta: number): readonly string[] {
  const { cada, intervalo, dias, orden } = repeticion;
  const saltos = vuelta * intervalo;
  switch (cada) {
    case 'dia':
      return [moverDia(fecha, saltos)];
    case 'semana': {
      const suyo = diaDeLaSemanaDe(fecha);
      const lunes = moverDia(fecha, 1 - suyo + saltos * 7);
      const cuales = dias.length === 0 ? [suyo] : [...dias].sort();
      return cuales.map((dia) => moverDia(lunes, dia - 1));
    }
    case 'mes': {
      const mes = moverMes(mesDe(fecha), saltos);
      return [
        orden === null ? mismoNumero(fecha, mes) : porOrden(mes, diaDeLaSemanaDe(fecha), orden),
      ];
    }
    case 'ano':
      return [mismoNumero(fecha, moverMes(mesDe(fecha), saltos * 12))];
  }
}

/** Una vuelta que seguro que no se pasa de ese día, para no empezar siempre por la primera. */
function vueltaCercaDe(fecha: string, { cada, intervalo }: Repeticion, dia: string): number {
  const pasadas = {
    dia: () => diasEntre(fecha, dia),
    semana: () => diasEntre(fecha, dia) / 7,
    mes: () => mesesEntre(mesDe(fecha), mesDe(dia)),
    ano: () => mesesEntre(mesDe(fecha), mesDe(dia)) / 12,
  }[cada]();
  return Math.max(0, Math.floor(pasadas / intervalo) - 1);
}

/**
 * Recorre los días en que cae, desde uno en adelante y en orden.
 *
 * `mirar` dice si se sigue. Quien llama pone el final: hay series que no lo tienen.
 */
function recorrer(serie: Serie, desde: string, mirar: (dia: string) => boolean): void {
  const { fecha, repeticion, saltadas } = serie;
  if (fecha === null) return;
  if (repeticion === null) {
    if (fecha >= desde) mirar(fecha);
    return;
  }
  const primero = desde > fecha ? desde : fecha;
  const saltado = new Set(saltadas);
  for (let vuelta = vueltaCercaDe(fecha, repeticion, primero); ; vuelta += 1) {
    for (const dia of diasDeLaVuelta(fecha, repeticion, vuelta)) {
      if (repeticion.hasta !== null && dia > repeticion.hasta) return;
      if (dia < primero || saltado.has(dia)) continue;
      if (!mirar(dia)) return;
    }
  }
}

/** Los días en que cae entre dos, los dos incluidos. */
export function diasEnQueCae(serie: Serie, desde: string, hasta: string): readonly string[] {
  const dias: string[] = [];
  recorrer(serie, desde, (dia) => {
    if (dia > hasta) return false;
    dias.push(dia);
    return true;
  });
  return dias;
}

/** Las próximas veces, ese día incluido. */
export function proximasVeces(serie: Serie, desde: string, cuantas: number): readonly string[] {
  const dias: string[] = [];
  if (cuantas <= 0) return dias;
  recorrer(serie, desde, (dia) => {
    dias.push(dia);
    return dias.length < cuantas;
  });
  return dias;
}

/** La próxima vez, ese día incluido, o `null` si no hay más. */
export const proximaVez = (serie: Serie, desde: string): string | null =>
  proximasVeces(serie, desde, 1)[0] ?? null;

/** ¿Cae ese día? */
export const caeEn = (serie: Serie, dia: string): boolean => proximaVez(serie, dia) === dia;

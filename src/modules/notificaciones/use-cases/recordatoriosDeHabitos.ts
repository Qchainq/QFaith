// De hábitos a recordatorios.
//
// Es la traducción entre lo que el módulo de Hábitos sabe —qué hábitos hay,
// cuáles tienen recordatorio y a qué hora— y lo que el servicio de
// notificaciones necesita. Vive aquí, junto a la de las oraciones y la de los
// propósitos, porque la forma de pedirlo debe ser una sola.
//
// **No pasa el nombre del hábito.** Lo que se manda es el identificador, y el
// texto lo elige el catálogo cerrado. Un hábito puede llamarse «dejar de
// beber» o «llamar a mi madre», y eso no aparece en una pantalla bloqueada
// por muy útil que resultara.
import type { Habito } from '@modules/habitos/models/habito';
import { aMinutoDelDia, type Repeticion } from '@shared/services/notificaciones/programacion';
import type { RecordatorioPedido } from '@shared/services/notificaciones/servicioNotificaciones';

/** Lo único de un hábito que hace falta para avisar. Ni título ni descripción. */
export type HabitoConAviso = Pick<
  Habito,
  | 'id'
  | 'activo'
  | 'recordatorioActivo'
  | 'horaRecordatorio'
  | 'frecuencia'
  | 'configuracion'
  | 'fechaInicio'
  | 'fechaFin'
> &
  // El que se está escribiendo todavía no lo tiene.
  Partial<Pick<Habito, 'creadoEn'>>;

/** Un hábito se repite: nunca avisa una sola vez. */
export type RepeticionDeHabito = Exclude<Repeticion, { tipo: 'unica' }>;

/**
 * Cada cuánto avisa un hábito.
 *
 * Los días elegidos mandan. Si no hay, uno semanal avisa el día de la semana
 * en que se empezó y uno mensual, ese día del mes: avisar a diario de algo que
 * se hace una vez al mes es insistir. El mensual no pasa del 28, porque el 31
 * no existe en la mitad de los meses y el aviso se perdería o cambiaría de día.
 */
export function repeticionDeHabito(
  habito: Pick<Habito, 'frecuencia' | 'configuracion' | 'fechaInicio'>,
): RepeticionDeHabito {
  const { dias } = habito.configuracion;
  if (dias.length > 0) return { tipo: 'semanal', dias: [...new Set(dias)].sort() };

  const inicio = new Date(`${habito.fechaInicio}T00:00:00.000Z`);
  if (Number.isNaN(inicio.getTime())) return { tipo: 'diaria' };
  if (habito.frecuencia === 'weekly') {
    return { tipo: 'semanal', dias: [inicio.getUTCDay() || 7] };
  }
  if (habito.frecuencia === 'monthly') {
    return { tipo: 'mensual', dia: Math.min(28, inicio.getUTCDate()) };
  }
  return { tipo: 'diaria' };
}

/**
 * El recordatorio que corresponde a un hábito, si tiene.
 *
 * No lo tiene el que no lo ha encendido, el que no tiene hora ni el inactivo. Un hábito que
 * alguien pausó y sigue avisando es de las cosas que más rápido llevan a apagar las
 * notificaciones enteras.
 */
export function recordatorioDeHabito(habito: HabitoConAviso): RecordatorioPedido | undefined {
  if (!habito.activo || !habito.recordatorioActivo) return undefined;
  if (habito.horaRecordatorio === null) return undefined;

  const minutoDelDia = aMinutoDelDia(habito.horaRecordatorio);
  // Una hora mal escrita se salta, no tumba el resto: el mismo criterio que
  // en toda la aplicación, donde un registro ilegible no se lleva por
  // delante a los demás.
  if (minutoDelDia === null) return undefined;

  return {
    entidadId: habito.id,
    categoria: 'habito',
    recordatorio: { minutoDelDia, repeticion: repeticionDeHabito(habito) },
    ruta: 'Habitos',
    ...(habito.fechaFin === null ? {} : { hastaEl: habito.fechaFin }),
    ...(habito.creadoEn === undefined ? {} : { creadoEn: habito.creadoEn }),
  };
}

/** Los que pueden avisar, que son de los que hace falta saber si ya se han hecho hoy. */
export const conAviso = <Uno extends HabitoConAviso>(habitos: readonly Uno[]): readonly Uno[] =>
  habitos.filter((habito) => recordatorioDeHabito(habito) !== undefined);

/**
 * El hábito de leer que ya avisa, el primero del día, para poder decirlo a quien le pone hora a
 * un plan de lectura. Se le conoce por su categoría: por el título sería adivinar.
 */
export function habitoDeLeer(
  habitos: readonly Habito[],
  hoy: string,
): { readonly titulo: string; readonly hora: string } | null {
  const [primero] = conAviso(habitos)
    .filter(({ categoria, fechaFin }) => categoria === 'lectura' && (fechaFin ?? hoy) >= hoy)
    .sort((uno, otro) => (uno.horaRecordatorio ?? '').localeCompare(otro.horaRecordatorio ?? ''));
  return primero === undefined || primero.horaRecordatorio === null
    ? null
    : { titulo: primero.titulo, hora: primero.horaRecordatorio };
}

/**
 * Los de todos. Del que ya está hecho hoy no se avisa hoy: recordarle a alguien lo que
 * acaba de hacer es decirle que nadie se ha enterado.
 */
export const recordatoriosDeHabitos = (
  habitos: readonly HabitoConAviso[],
  cumplidos: ReadonlyMap<string, readonly string[]> = new Map(),
  hoy = '',
): readonly RecordatorioPedido[] =>
  habitos.flatMap((habito) => {
    const pedido = recordatorioDeHabito(habito);
    if (pedido === undefined) return [];
    return cumplidos.get(habito.id)?.includes(hoy) === true ? { ...pedido, hechoEl: hoy } : pedido;
  });

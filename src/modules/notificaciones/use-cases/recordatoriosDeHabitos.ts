// De hábitos a recordatorios.
//
// Es la traducción entre lo que el módulo de Hábitos sabe —qué hábitos hay,
// cuáles tienen recordatorio y a qué hora— y lo que el servicio de
// notificaciones necesita. Vive aquí y no dentro del módulo de Hábitos porque
// mañana los planes de lectura y las oraciones pedirán lo mismo, y la forma
// de pedirlo debe ser una sola.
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
>;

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
): Repeticion {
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
 * Los recordatorios que corresponden a estos hábitos.
 *
 * Se descartan los que no tienen recordatorio activo, los que no tienen hora
 * y los hábitos inactivos. Un hábito que alguien pausó y sigue avisando es de
 * las cosas que más rápido llevan a apagar las notificaciones enteras.
 */
export function recordatoriosDeHabitos(
  habitos: readonly HabitoConAviso[],
): readonly RecordatorioPedido[] {
  const pedidos: RecordatorioPedido[] = [];

  for (const habito of habitos) {
    if (!habito.activo || !habito.recordatorioActivo) continue;
    if (habito.horaRecordatorio === null) continue;

    const minutoDelDia = aMinutoDelDia(habito.horaRecordatorio);
    // Una hora mal escrita se salta, no tumba el resto: el mismo criterio que
    // en toda la aplicación, donde un registro ilegible no se lleva por
    // delante a los demás.
    if (minutoDelDia === null) continue;

    pedidos.push({
      entidadId: habito.id,
      categoria: 'habito',
      recordatorio: { minutoDelDia, repeticion: repeticionDeHabito(habito) },
      ruta: 'Habitos',
    });
  }

  return pedidos;
}

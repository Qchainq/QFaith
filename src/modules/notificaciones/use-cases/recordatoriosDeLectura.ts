// De los planes de lectura a recordatorios.
//
// **No pasa ni el nombre del plan ni el pasaje.** El de un plan a medida lo escribe la persona,
// y lo que alguien está leyendo tampoco es de la pantalla bloqueada. El texto lo pone el
// catálogo cerrado, y de aquí solo sale de qué inscripción es.
import type { DiaLeido } from '@modules/planes/repositories/repositorioSeguimiento';
import type { Inscripcion } from '@modules/planes/models/plan';
import { avisosDeLectura, type AvisoDeLectura } from '@modules/planes/use-cases/recorrido';
import { diaDe } from '@shared/i18n/fechas';
import { aMinutoDelDia } from '@shared/services/notificaciones/programacion';
import type { RecordatorioPedido } from '@shared/services/notificaciones/servicioNotificaciones';

const LA_SEMANA_ENTERA = 7;

/** El de un plan. También sirve para el que se está poniendo, antes de guardarlo. */
export function recordatorioDeLectura({
  inscripcionId,
  hora,
  dias,
  desde,
  descansos,
}: AvisoDeLectura): RecordatorioPedido | undefined {
  const minutoDelDia = aMinutoDelDia(hora);
  if (minutoDelDia === null) return undefined;
  const elegidos = [...new Set(dias)].sort();
  return {
    entidadId: inscripcionId,
    categoria: 'lectura',
    recordatorio: {
      minutoDelDia,
      repeticion:
        elegidos.length === 0 || elegidos.length === LA_SEMANA_ENTERA
          ? { tipo: 'diaria' }
          : { tipo: 'semanal', dias: elegidos },
    },
    ruta: 'Planes',
    ...(desde === null ? {} : { desdeEl: desde }),
    ...(descansos.length === 0 ? {} : { descansos }),
  };
}

/**
 * Los de todos los planes en marcha; en pausa, terminado o aparcado no avisa. Los que llevan más
 * tiempo, antes: empezar otro no puede callar al de siempre.
 *
 * Si hoy ya se ha leído de ese plan, hoy no se avisa de él, se leyera la lectura que fuera.
 */
export function recordatoriosDeLectura(
  inscripciones: readonly Inscripcion[],
  leidos: ReadonlyMap<string, readonly Pick<DiaLeido, 'completadoEn'>[]>,
  hoy: string,
): readonly RecordatorioPedido[] {
  const porOrden = [...inscripciones].sort((una, otra) =>
    una.empezadoEn.localeCompare(otra.empezadoEn),
  );
  const empezoEl = new Map(porOrden.map(({ id, empezadoEn }) => [id, empezadoEn]));
  return avisosDeLectura(porOrden, hoy).flatMap((aviso) => {
    const pedido = recordatorioDeLectura(aviso);
    if (pedido === undefined) return [];
    const { inscripcionId: id } = aviso;
    const yaLeyo = leidos.get(id)?.some(({ completadoEn }) => diaDe(completadoEn) === hoy) === true;
    const creadoEn = empezoEl.get(id);
    return {
      ...pedido,
      ...(creadoEn === undefined ? {} : { creadoEn }),
      ...(yaLeyo ? { hechoEl: hoy } : {}),
    };
  });
}

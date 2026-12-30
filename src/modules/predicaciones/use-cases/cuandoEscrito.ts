// El día, la hora y el aviso mientras se escriben: la hora puede estar a medias.
import {
  avisoDePredicacion,
  proximoAvisoDe,
  type PredicacionConAviso,
} from '@modules/notificaciones/use-cases/recordatoriosDeAgenda';
import { ErrorApp } from '@shared/errores/erroresApp';
import { leerHora } from '@shared/services/notificaciones/programacion';
import type { RecordatorioPedido } from '@shared/services/notificaciones/servicioNotificaciones';

/** Vacío es que no está puesto. */
export interface CuandoEscrito {
  readonly fecha: string;
  readonly hora: string;
  readonly aviso: number | null;
}

/** Hay algo en la hora que todavía no es una hora. */
export const horaAMedias = ({ fecha, hora }: Pick<CuandoEscrito, 'fecha' | 'hora'>): boolean =>
  // Sin día la hora no se ve, ni se guarda: no se puede pedir que se corrija.
  fecha !== '' && hora.trim() !== '' && leerHora(hora) === null;

/** Como se guarda. Lanza si la hora no se entiende. */
export function cuandoAlGuardar(cuando: CuandoEscrito): {
  readonly fecha: string | null;
  readonly hora: string | null;
  readonly aviso: number | null;
} {
  if (horaAMedias(cuando)) {
    throw new ErrorApp({
      codigo: 'PREDICACION_INVALIDA',
      categoria: 'validacion',
      claveMensaje: 'agenda.errores.hora',
      puedeReintentarse: false,
    });
  }
  const { fecha, hora, aviso } = cuando;
  return fecha === ''
    ? { fecha: null, hora: null, aviso: null }
    : { fecha, hora: leerHora(hora), aviso };
}

export function avisoPedido(
  predicacion: PredicacionConAviso,
  ahora: Date,
): RecordatorioPedido | undefined {
  const { apunte, ruta } = avisoDePredicacion(predicacion);
  return proximoAvisoDe(apunte, ahora, ruta);
}

/** El de lo que hay escrito, o nada mientras no se entienda cuándo es. */
export const avisoDeLoEscrito = (
  cuando: CuandoEscrito,
  ahora: Date,
): RecordatorioPedido | undefined =>
  cuando.fecha === '' || horaAMedias(cuando)
    ? undefined
    : avisoPedido({ id: 'esta', ...cuandoAlGuardar(cuando) }, ahora);

// El próximo aviso del cumpleaños de alguien, para decir antes de guardar si va a sonar.
import {
  avisoDeCumple,
  proximoAvisoDe,
  type PersonaConAviso,
} from '@modules/notificaciones/use-cases/recordatoriosDeAgenda';
import type { RecordatorioPedido } from '@shared/services/notificaciones/servicioNotificaciones';

export function proximoAvisoDeCumple(
  persona: PersonaConAviso,
  ahora: Date,
): RecordatorioPedido | undefined {
  const suyo = avisoDeCumple(persona);
  return suyo === null ? undefined : proximoAvisoDe(suyo.apunte, ahora, suyo.ruta);
}

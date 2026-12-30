// Mantiene los avisos al día mientras la aplicación está abierta, también los de los eventos
// de la iglesia, que pueden cambiar sin que la persona haga nada.
//
// No pinta nada. Existe como componente porque los hooks solo se pueden usar
// dentro de uno, y ponerlo en una pantalla lo ataría a ella: los
// recordatorios de alguien no dependen de en qué pestaña esté.
//
// Va **dentro** de los proveedores de sincronización y de notificaciones,
// porque necesita lo que hay que recordar —que vive en la base local— y el servicio.
import { useRecordatorios } from '../hooks/useRecordatorios';
import { EventosAlDia } from './EventosAlDia';

export function AvisosAlDia() {
  useRecordatorios();
  return <EventosAlDia />;
}

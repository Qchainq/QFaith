// El sistema de avisos de un teléfono, de mentira y a la vista.
//
// No es una suite. Guarda lo que se le programa para poder mirar qué sonaría,
// y cuenta las veces que se pregunta por el permiso.
import type { AvisoProgramable, Permiso, PuertoNotificaciones } from '../puertoNotificaciones';

export function puertoDePrueba(permiso: Permiso = 'concedido') {
  const programados = new Map<string, AvisoProgramable>();
  const telefono = {
    permiso,
    /** Lo que contesta la persona cuando el teléfono le pregunta. */
    respuesta: 'concedido' as Permiso,
    preguntas: 0,
  };

  const puerto: PuertoNotificaciones = {
    permisoActual: async () => telefono.permiso,
    pedirPermiso: async () => {
      telefono.preguntas += 1;
      telefono.permiso = telefono.respuesta;
      return telefono.permiso;
    },
    programar: async (aviso) => {
      programados.set(aviso.id, aviso);
    },
    cancelar: async (id) => {
      programados.delete(id);
    },
    programados: async () => [...programados.keys()],
    cancelarTodos: async () => programados.clear(),
    tokenPush: async () => null,
  };

  return { puerto, programados, telefono };
}

// El sistema de avisos de un teléfono, de mentira y a la vista.
//
// No es una suite. Guarda lo que se le programa para poder mirar qué sonaría,
// y cuenta las veces que se pregunta por el permiso.
import type { AvisoTocado } from '../aperturaDeNotificacion';
import type {
  AvisoDePrueba,
  AvisoProgramable,
  Permiso,
  PuertoNotificaciones,
} from '../puertoNotificaciones';

export function puertoDePrueba(permiso: Permiso = 'concedido') {
  const programados = new Map<string, AvisoProgramable>();
  const deMuestra: AvisoDePrueba[] = [];
  const oyentes = new Set<(tocado: AvisoTocado) => void>();
  const telefono = {
    permiso,
    /** Lo que contesta la persona cuando el teléfono le pregunta. */
    respuesta: 'concedido' as Permiso,
    /** Lo que tarda en contestar. */
    pensando: Promise.resolve(),
    preguntas: 0,
  };

  const puerto: PuertoNotificaciones = {
    permisoActual: async () => telefono.permiso,
    pedirPermiso: async () => {
      telefono.preguntas += 1;
      await telefono.pensando;
      telefono.permiso = telefono.respuesta;
      return telefono.permiso;
    },
    programar: async (aviso) => {
      programados.set(aviso.id, aviso);
    },
    probar: async (aviso) => {
      deMuestra.push(aviso);
    },
    cancelar: async (id) => {
      programados.delete(id);
    },
    programados: async () => [...programados.keys()],
    cancelarTodos: async () => programados.clear(),
    alTocar: (oyente) => {
      oyentes.add(oyente);
      return () => oyentes.delete(oyente);
    },
    tokenPush: async () => null,
  };

  /** La persona toca un aviso. */
  const tocar = (tocado: AvisoTocado) => oyentes.forEach((oyente) => oyente(tocado));

  return { puerto, programados, deMuestra, telefono, oyentes, tocar };
}

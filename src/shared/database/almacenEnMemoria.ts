// Implementación en memoria del almacén local.
//
// Se usa en pruebas y como respaldo en entornos donde SQLite no está
// disponible. No es código simulado: implementa el contrato completo y se
// comporta igual que la de SQLite, incluido el orden de envío.
import type {
  AlmacenLocal,
  BorradorLocal,
  ConflictoLocal,
  Descarga,
  EstadoSincronizacion,
  RegistroLocal,
} from './tipos';

/**
 * Orden de envío del Documento 7: primero las eliminaciones, después las
 * actualizaciones y por último las creaciones. Mandar antes una creación que
 * una eliminación pendiente puede resucitar en el servidor algo que el
 * usuario ya había borrado.
 */
const PRIORIDAD_ENVIO: Record<EstadoSincronizacion, number> = {
  eliminado: 0,
  modificado: 1,
  nuevo: 2,
  pendiente: 3,
  conflicto: 99,
  sincronizado: 99,
};

const ESTADOS_ENVIABLES: readonly EstadoSincronizacion[] = [
  'eliminado',
  'modificado',
  'nuevo',
  'pendiente',
];

export function crearAlmacenEnMemoria(): AlmacenLocal {
  const registros = new Map<string, RegistroLocal>();
  const conflictos = new Map<string, ConflictoLocal>();
  const descargas = new Map<string, Descarga>();
  const borradores = new Map<string, BorradorLocal>();
  let cursor = 0;
  let trajoTodo = false;

  const clave = (tipoEntidad: string, id: string): string => `${tipoEntidad}:${id}`;

  return {
    async guardar(registro) {
      registros.set(clave(registro.tipoEntidad, registro.id), registro);
    },

    async obtener(tipoEntidad, id) {
      return registros.get(clave(tipoEntidad, id)) ?? null;
    },

    async listar(tipoEntidad, opciones) {
      const incluirEliminados = opciones?.incluirEliminados ?? false;
      return [...registros.values()]
        .filter((registro) => registro.tipoEntidad === tipoEntidad)
        .filter((registro) => incluirEliminados || registro.eliminadoEn === null)
        .filter((registro) => registro.actualizadoEn >= (opciones?.desde ?? ''))
        .sort((a, b) => b.actualizadoEn.localeCompare(a.actualizadoEn));
    },

    async listarEliminados() {
      return [...registros.values()]
        .filter((registro) => registro.eliminadoEn !== null)
        .sort((a, b) => (b.eliminadoEn ?? '').localeCompare(a.eliminadoEn ?? ''));
    },

    async listarDetenidos() {
      return [...registros.values()]
        .filter((registro) => registro.estado === 'conflicto')
        .sort((a, b) => a.actualizadoEn.localeCompare(b.actualizadoEn));
    },

    async quitar(tipoEntidad, id) {
      registros.delete(clave(tipoEntidad, id));
      for (const conflicto of [...conflictos.values()]) {
        if (conflicto.tipoEntidad === tipoEntidad && conflicto.entidadId === id) {
          conflictos.delete(conflicto.id);
        }
      }
    },

    async pendientesDeEnvio() {
      return [...registros.values()]
        .filter((registro) => ESTADOS_ENVIABLES.includes(registro.estado))
        .sort((a, b) => {
          const porEstado = PRIORIDAD_ENVIO[a.estado] - PRIORIDAD_ENVIO[b.estado];
          // A igualdad de estado, se respeta el orden cronológico para que
          // los cambios lleguen como los hizo el usuario.
          return porEstado !== 0 ? porEstado : a.actualizadoEn.localeCompare(b.actualizadoEn);
        });
    },

    async guardarConflicto(conflicto) {
      conflictos.set(conflicto.id, conflicto);
    },

    async listarConflictos() {
      return [...conflictos.values()];
    },

    async eliminarConflicto(id) {
      conflictos.delete(id);
    },

    async leerCursorSincronizacion() {
      return cursor;
    },

    async escribirCursorSincronizacion(revision) {
      // El cursor nunca retrocede: si dos sincronizaciones se solapan, la
      // más atrasada no debe hacer que se vuelvan a pedir cambios ya vistos.
      cursor = Math.max(cursor, revision);
    },

    async seTrajoTodo() {
      return trajoTodo;
    },

    async anotarQueSeTrajoTodo() {
      trajoTodo = true;
    },

    async guardarDescargas(nuevas) {
      for (const descarga of nuevas) {
        descargas.set(clave(descarga.tipo, descarga.id), descarga);
      }
    },

    async obtenerDescarga(tipo, id) {
      return descargas.get(clave(tipo, id)) ?? null;
    },

    async listarDescargas(tipo) {
      return [...descargas.values()].filter((descarga) => descarga.tipo === tipo);
    },

    async quitarDescargas(cuales) {
      for (const [llave, descarga] of descargas) {
        const toca = cuales.some(
          ({ tipo, id }) => tipo === descarga.tipo && (id === undefined || id === descarga.id),
        );
        if (toca) descargas.delete(llave);
      }
    },

    async guardarBorrador(borrador) {
      borradores.set(clave(borrador.tipo, borrador.clave), borrador);
    },

    async obtenerBorrador(tipo, deFormulario) {
      return borradores.get(clave(tipo, deFormulario)) ?? null;
    },

    async listarBorradores() {
      return [...borradores.values()]
        .sort((a, b) => b.guardadoEn.localeCompare(a.guardadoEn))
        .map(({ tipo, clave: deFormulario, guardadoEn }) => ({
          tipo,
          clave: deFormulario,
          guardadoEn,
        }));
    },

    async quitarBorrador(tipo, deFormulario) {
      borradores.delete(clave(tipo, deFormulario));
    },

    async vaciar() {
      registros.clear();
      conflictos.clear();
      descargas.clear();
      borradores.clear();
      cursor = 0;
    },
  };
}

// Servidor en memoria que replica la semántica del esquema real: control de
// versión optimista, revisión monótona y borrado lógico.
//
// No sustituye a las pruebas contra PostgreSQL, que ya existen en
// `supabase/tests`. Sirve para ejercitar el motor de sincronización y el
// escenario de dos dispositivos sin depender de la red.
import type { SobreCifrado } from '@shared/services/crypto/tipos';
import type { Metadatos, OperacionSincronizacion } from '@shared/database/tipos';

import type {
  CambioEntrante,
  CambioSaliente,
  PuertoRemoto,
  ResultadoCambio,
} from '../puertoRemoto';

interface FilaServidor {
  readonly id: string;
  readonly tipoEntidad: string;
  sobre: SobreCifrado;
  metadatos: Metadatos;
  version: number;
  revision: number;
  eliminadoEn: string | null;
  readonly creadoEn: string;
  actualizadoEn: string;
}

export interface ServidorEnMemoria extends PuertoRemoto {
  /** Estado bruto, tal y como lo vería alguien con acceso a la base. */
  filas(): readonly FilaServidor[];
  /** Lo que hace el servidor cada noche: quita lo que está en la papelera. */
  purgar(): void;
  /** Simula la caída de la red. */
  desconectar(): void;
  conectar(): void;
}

export function crearServidorEnMemoria(
  ahora: () => string = () => new Date().toISOString(),
): ServidorEnMemoria {
  const filas = new Map<string, FilaServidor>();
  const purgas = new Map<string, CambioEntrante>();
  let revisionActual = 0;
  let conectado = true;

  const clave = (tipoEntidad: string, id: string): string => `${tipoEntidad}:${id}`;

  function exigirConexion(): void {
    if (!conectado) {
      const error = new Error('sin conexión');
      error.name = 'ErrorRed';
      throw error;
    }
  }

  function aplicar(cambio: CambioSaliente): ResultadoCambio {
    const existente = filas.get(clave(cambio.tipoEntidad, cambio.id));

    if (cambio.operacion === 'create' && cambio.versionBase !== 0) {
      throw new Error('Lo que se crea no parte de ninguna versión');
    }
    if (existente === undefined && cambio.operacion !== 'create') {
      return { estado: 'ausente', id: cambio.id };
    }

    if (
      existente !== undefined &&
      // La revisión, porque lo que renace vuelve a empezar por la versión 1.
      (existente.version !== cambio.versionBase || existente.revision > cambio.revisionBase)
    ) {
      // Otro dispositivo escribió antes. El servidor nunca decide por el
      // usuario: devuelve su versión y deja que el cliente resuelva.
      return {
        estado: 'conflicto',
        id: cambio.id,
        revisionRemota: existente.revision,
        versionRemota: existente.version,
        sobreRemoto: existente.sobre,
        metadatosRemotos: existente.metadatos,
        eliminadoRemotoEn: existente.eliminadoEn,
        actualizadoRemotoEn: existente.actualizadoEn,
      };
    }

    revisionActual += 1;
    const version = (existente?.version ?? 0) + 1;
    // Como el de verdad (migración 0022): la fecha la pone él, y no la mueve.
    const eliminadoEn = cambio.operacion === 'delete' ? (existente?.eliminadoEn ?? ahora()) : null;

    filas.set(clave(cambio.tipoEntidad, cambio.id), {
      id: cambio.id,
      tipoEntidad: cambio.tipoEntidad,
      sobre: cambio.sobre,
      metadatos: cambio.metadatos,
      version,
      revision: revisionActual,
      eliminadoEn,
      creadoEn: existente?.creadoEn ?? cambio.creadoEn,
      actualizadoEn: ahora(),
    });

    return { estado: 'aceptado', id: cambio.id, revision: revisionActual, version, eliminadoEn };
  }

  return {
    async enviar(cambios) {
      exigirConexion();
      return cambios.map(aplicar);
    },

    async descargar({ desdeRevision, limite }) {
      exigirConexion();
      const deFilas = [...filas.values()].map((fila): CambioEntrante => {
        const operacion: OperacionSincronizacion = fila.eliminadoEn !== null ? 'delete' : 'update';
        return {
          id: fila.id,
          tipoEntidad: fila.tipoEntidad,
          operacion,
          revision: fila.revision,
          version: fila.version,
          sobre: fila.sobre,
          metadatos: fila.metadatos,
          eliminadoEn: fila.eliminadoEn,
          creadoEn: fila.creadoEn,
          actualizadoEn: fila.actualizadoEn,
        };
      });
      const cambios = [...deFilas, ...purgas.values()]
        .filter((cambio) => cambio.revision > desdeRevision)
        .sort((a, b) => a.revision - b.revision)
        .slice(0, limite);

      const revisionFinal =
        cambios.length === 0
          ? desdeRevision
          : (cambios[cambios.length - 1]?.revision ?? desdeRevision);

      return { cambios, revisionFinal };
    },

    filas: () => [...filas.values()],
    purgar: () => {
      for (const [llave, fila] of [...filas]) {
        if (fila.eliminadoEn === null) continue;
        revisionActual += 1;
        filas.delete(llave);
        purgas.set(llave, {
          id: fila.id,
          tipoEntidad: fila.tipoEntidad,
          operacion: 'purge',
          revision: revisionActual,
          version: 0,
          sobre: null,
          metadatos: {},
          eliminadoEn: null,
          creadoEn: null,
          actualizadoEn: null,
        });
      }
    },
    desconectar: () => {
      conectado = false;
    },
    conectar: () => {
      conectado = true;
    },
  };
}

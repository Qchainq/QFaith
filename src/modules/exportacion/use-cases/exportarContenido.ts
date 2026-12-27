// Generar la exportación.
//
// Recorre el almacén local módulo a módulo, descifra cada sobre con la clave
// de su dominio y arma un JSON legible. **Nunca toca la red**: todo lo que
// hace falta ya está en el dispositivo, y salir a buscarlo sería pedirle al
// servidor algo que no puede dar.
//
// Qué tipos existen y con qué clave se abren está en el catálogo de contenido.
//
// Los archivos privados salen como ficha, no como bytes: un JSON con cincuenta
// megas de fotografías dentro no lo abre nadie. Llevarse las fotos necesita la
// pantalla de adjuntos, que todavía no existe.
import type { AlmacenLocal, RegistroLocal } from '@shared/database/tipos';
import { DOMINIO_POR_TIPO, TIPOS_DE_CONTENIDO } from '@shared/services/contenido/catalogo';
import { descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { ClaveContenido, DominioCifrado } from '@shared/services/crypto/tipos';

import {
  camposSensiblesEn,
  VERSION_EXPORTACION,
  type Exportacion,
  type ModuloExportado,
  type RegistroExportado,
} from '../models/exportacion';

export interface DependenciasExportacion {
  readonly almacen: AlmacenLocal;
  readonly usuarioId: string;
  readonly claveDeDominio: (dominio: DominioCifrado) => ClaveContenido;
  readonly ahora?: () => string;
  readonly version?: string;
}

/**
 * Datos que sí puede ver el servidor y que conviene conservar en la copia.
 *
 * Se filtran los del sobre —criptograma, nonce, identificador de clave— porque
 * en un archivo ya descifrado no significan nada y solo darían a entender que
 * ahí queda algo cifrado por abrir.
 */
const CAMPOS_DE_SOBRE = new Set([
  'encrypted_payload',
  'encryption_version',
  'key_id',
  'nonce',
  'content_hash',
  // Los archivos privados guardan su sobre en los metadatos, con nombres
  // propios: la clave del archivo envuelta y el nonce de su contenido. Sin
  // estas dos líneas acabarían en el archivo exportado, que es exactamente
  // donde no deben estar.
  'encrypted_file_key',
  'file_nonce',
]);

const datosVisibles = (registro: RegistroLocal): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(registro.metadatos).filter(([clave]) => !CAMPOS_DE_SOBRE.has(clave)),
  );

export async function exportarContenido(
  dependencias: DependenciasExportacion,
): Promise<Exportacion> {
  const ahora = dependencias.ahora ?? (() => new Date().toISOString());
  const modulos: ModuloExportado[] = [];
  const resumen: Record<string, number> = {};
  let ilegiblesEnTotal = 0;

  for (const tipo of TIPOS_DE_CONTENIDO) {
    // Con la papelera incluida: lo que espera sus treinta días sigue siendo
    // suyo, y quien exporta antes de borrar la cuenta querría justo eso.
    const registros = await dependencias.almacen.listar(tipo, { incluirEliminados: true });

    const exportados: RegistroExportado[] = [];
    let ilegibles = 0;

    for (const registro of registros) {
      let contenido: unknown = null;

      if (registro.sobre.encryptedPayload.length > 0) {
        try {
          contenido = JSON.parse(
            descifrar({
              sobre: registro.sobre,
              clave: dependencias.claveDeDominio(DOMINIO_POR_TIPO[tipo]),
              vinculo: {
                usuarioId: dependencias.usuarioId,
                tipoEntidad: tipo,
                entidadId: registro.id,
              },
            }),
          );
        } catch {
          // Un registro que no abre no detiene la exportación: el resto de la
          // vida de la persona sí se puede llevar. Se cuenta para poder
          // decírselo, que es lo que no se puede callar.
          ilegibles += 1;
          continue;
        }
      }

      exportados.push({
        id: registro.id,
        creadoEn: registro.creadoEn,
        actualizadoEn: registro.actualizadoEn,
        ...(registro.eliminadoEn === null ? {} : { enPapeleraDesde: registro.eliminadoEn }),
        contenido,
        datos: datosVisibles(registro),
      });
    }

    modulos.push({ tipo, registros: exportados, ilegibles });
    resumen[tipo] = exportados.length;
    ilegiblesEnTotal += ilegibles;
  }

  const exportacion: Exportacion = {
    version: VERSION_EXPORTACION,
    generadaEn: ahora(),
    usuarioId: dependencias.usuarioId,
    aplicacion: `QFaith ${dependencias.version ?? ''}`.trim(),
    modulos,
    resumen,
    ilegiblesEnTotal,
  };

  // Red de seguridad, no sustituto de haberlo construido bien: si alguien
  // añade un campo al modelo sin pensarlo, esto lo para **antes** de que el
  // archivo salga del dispositivo. Un archivo con la clave maestra dentro no
  // se puede desandar una vez compartido.
  const sensibles = camposSensiblesEn(exportacion);
  if (sensibles.length > 0) {
    // El mensaje no dice cuál: acabaría en un informe de errores.
    throw new Error('La exportación contenía material que nunca debe salir del dispositivo');
  }

  return exportacion;
}

/** Serializa con sangría: hay que poder leerlo, no solo procesarlo. */
export const comoTexto = (exportacion: Exportacion): string => JSON.stringify(exportacion, null, 2);

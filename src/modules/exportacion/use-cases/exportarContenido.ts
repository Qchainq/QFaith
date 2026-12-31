// Generar la exportación.
//
// Recorre el almacén local módulo a módulo, descifra cada sobre con la clave
// de su dominio y arma un JSON legible. **Nunca toca la red**: todo lo que
// hace falta ya está en el dispositivo, y salir a buscarlo sería pedirle al
// servidor algo que no puede dar.
//
// Qué tipos existen y con qué clave se abren está en el catálogo de contenido.
//
// De las fotos y los archivos sale aquí la ficha. Los bytes van aparte, al guardar la
// copia: ver `guardarCopia`.
import { abrirNotaParaLlevar } from '@modules/acompanamiento/use-cases/notas';
import { cifrasParaLlevar } from '@modules/finanzas/use-cases/cifrasParaLlevar';
import type { CuentaGuardada } from '@modules/perfil/use-cases/cuentaGuardada';
import type { AlmacenLocal, RegistroLocal } from '@shared/database/tipos';
import { abrirContenido } from '@shared/services/contenido/abrirContenido';
import { TIPOS_DE_CONTENIDO, type TipoContenido } from '@shared/services/contenido/catalogo';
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
  readonly cuenta: CuentaGuardada;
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

/** El archivo entero va al lado: su miniatura solo sería ruido en medio del texto. */
function sinMiniatura(contenido: unknown): unknown {
  if (typeof contenido !== 'object' || contenido === null) return contenido;
  return Object.fromEntries(Object.entries(contenido).filter(([clave]) => clave !== 'miniatura'));
}

/** Lo que sale de un registro ya abierto. `undefined` si dentro queda algo que no se puede abrir. */
function loQueSeLleva(
  dependencias: DependenciasExportacion,
  tipo: TipoContenido,
  contenido: unknown,
): unknown {
  switch (tipo) {
    case 'private_media':
      return sinMiniatura(contenido);
    case 'accompaniment_records':
      // Una nota protegida lleva dentro otro sobre: cerrado no le serviría a nadie.
      return abrirNotaParaLlevar(dependencias, contenido);
    default:
      return contenido;
  }
}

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
      const abierto = abrirContenido(dependencias, {
        tipo,
        id: registro.id,
        sobre: registro.sobre,
      });
      if (!abierto.legible) {
        // Un registro que no abre no detiene la exportación: el resto de la
        // vida de la persona sí se puede llevar. Se cuenta para poder
        // decírselo, que es lo que no se puede callar.
        ilegibles += 1;
        continue;
      }
      const contenido = loQueSeLleva(dependencias, tipo, abierto.contenido);
      if (contenido === undefined) {
        ilegibles += 1;
        continue;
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

    const registrosDeAqui = tipo === 'finance_records' ? cifrasParaLlevar(exportados) : exportados;
    modulos.push({ tipo, registros: registrosDeAqui, ilegibles });
    resumen[tipo] = exportados.length;
    ilegiblesEnTotal += ilegibles;
  }

  const exportacion: Exportacion = {
    version: VERSION_EXPORTACION,
    generadaEn: ahora(),
    usuarioId: dependencias.usuarioId,
    aplicacion: `Agenda de Líder ${dependencias.version ?? ''}`.trim(),
    cuenta: dependencias.cuenta,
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

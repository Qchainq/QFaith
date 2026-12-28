// Dejar la copia en la carpeta que elija la persona, con sus fotos y sus archivos.
//
// Sin archivos es un solo JSON. Con ellos es una carpeta: el JSON dentro, y al lado
// cada archivo con su nombre. Meterlos en el JSON daría uno que no abre nadie.
//
// Se abren y se escriben **de uno en uno**: todos a la vez no caben en la memoria de un
// teléfono. El JSON va el último, porque dice qué archivos van y cuáles no se han podido
// traer.
import { esTipoAdmitido } from '@modules/archivos/models/archivo';
import { nombreDeCopia } from '@modules/archivos/models/copia';
import {
  borrarSiDeja,
  enUnaCarpeta,
  escribirEn,
  sinPisar,
  type ResultadoGuardar,
  type SelectorDeCarpeta,
} from '@shared/services/storage/guardarEnCarpeta';

import {
  nombreDeArchivo,
  nombreDeCarpeta,
  type Exportacion,
  type RegistroExportado,
} from '../models/exportacion';
import { comoTexto } from './exportarContenido';

const MODULO = 'private_media';

export interface CopiaGuardada {
  readonly resultado: ResultadoGuardar;
  /** Los que no se han podido traer. Quien borra después su cuenta tiene que saberlo. */
  readonly sinIncluir: number;
}

export interface DependenciasGuardarCopia {
  readonly selector: SelectorDeCarpeta;
  readonly abrirArchivo: (id: string) => Promise<Uint8Array>;
}

const archivosDe = ({ modulos }: Exportacion): readonly RegistroExportado[] =>
  modulos.find(({ tipo }) => tipo === MODULO)?.registros ?? [];

/** El número delante: dos fotos del mismo día se llamarían igual. */
function nombreDe(registro: RegistroExportado, posicion: number, total: number): string {
  const { mime_type: tipo } = registro.datos;
  const { nombre } = registro.contenido as { nombre?: unknown };
  const numero = String(posicion + 1).padStart(String(total).length, '0');
  const suyo = nombreDeCopia({
    nombre: typeof nombre === 'string' ? nombre : '',
    tipo: esTipoAdmitido(tipo) ? tipo : 'application/pdf',
    creadoEn: registro.creadoEn,
  });
  return `${numero}-${suyo}`;
}

export async function guardarCopia(
  { selector, abrirArchivo }: DependenciasGuardarCopia,
  exportacion: Exportacion,
): Promise<CopiaGuardada> {
  const { generadaEn } = exportacion;
  const archivos = archivosDe(exportacion);
  const elJson = (cual: Exportacion) => ({
    nombre: (intento: number) => nombreDeArchivo(generadaEn, intento),
    contenido: comoTexto(cual),
  });

  const sinIncluir = await enUnaCarpeta(selector, async (elegida) => {
    if (archivos.length === 0) {
      escribirEn(elegida, elJson(exportacion));
      return 0;
    }

    const carpeta = sinPisar((intento) =>
      elegida.crearCarpeta(nombreDeCarpeta(generadaEn, intento)),
    );
    try {
      const donde = new Map<string, string>();
      for (const [posicion, registro] of archivos.entries()) {
        const nombre = nombreDe(registro, posicion, archivos.length);
        try {
          escribirEn(carpeta, {
            nombre: () => nombre,
            contenido: await abrirArchivo(registro.id),
            tipo: String(registro.datos.mime_type),
          });
          donde.set(registro.id, nombre);
        } catch {
          // Uno que no llega no deja a la persona sin los demás. Se cuenta.
        }
      }
      escribirEn(carpeta, elJson(conSusArchivos(exportacion, donde)));
      return archivos.length - donde.size;
    } catch (causa) {
      borrarSiDeja(carpeta);
      throw causa;
    }
  });

  return sinIncluir === null
    ? { resultado: 'cancelado', sinIncluir: 0 }
    : { resultado: 'guardado', sinIncluir };
}

/** Cada ficha dice qué archivo de la carpeta es el suyo, o que no está. */
const conSusArchivos = (
  exportacion: Exportacion,
  donde: ReadonlyMap<string, string>,
): Exportacion => ({
  ...exportacion,
  modulos: exportacion.modulos.map((modulo) =>
    modulo.tipo === MODULO
      ? {
          ...modulo,
          registros: modulo.registros.map((registro) => ({
            ...registro,
            archivo: donde.get(registro.id) ?? null,
          })),
        }
      : modulo,
  ),
});

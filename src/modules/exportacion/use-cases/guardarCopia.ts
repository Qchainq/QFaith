// Dejar la copia en la carpeta que elija la persona, con sus fotos y sus archivos.
//
// Sin archivos ni foto de perfil es un solo JSON. Con ellos es una carpeta: el JSON dentro, y al
// lado cada archivo con su nombre. Meterlos en el JSON daría uno que no abre nadie.
//
// Se abren y se escriben **de uno en uno**: todos a la vez no caben en la memoria de un
// teléfono. El JSON va el último, porque dice qué archivos van y cuáles no se han podido
// traer.
import { esquemaRetrato } from '@modules/agenda/models/organizacion';
import { TIPO_ORGANIZACION } from '@modules/agenda/repositories/repositorioOrganizacion';
import { esTipoAdmitido } from '@modules/archivos/models/archivo';
import { nombreDeCopia } from '@modules/archivos/models/copia';
import { desdeBase64 } from '@shared/services/crypto/codificacion';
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
const FOTO_DE_PERFIL = 'foto-de-perfil.jpg';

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

/** La suya, si tiene. No va aparte como las demás, sino dentro de su registro. */
const fotoDe = ({ contenido }: RegistroExportado): string | null =>
  esquemaRetrato.safeParse(contenido).data?.foto ?? null;

const fotoDePerfilDe = ({ modulos }: Exportacion): string | null =>
  modulos
    .find(({ tipo }) => tipo === TIPO_ORGANIZACION)
    ?.registros.map(fotoDe)
    .find((foto) => foto !== null) ?? null;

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
  const fotoDePerfil = fotoDePerfilDe(exportacion);
  const elJson = (cual: Exportacion) => ({
    nombre: (intento: number) => nombreDeArchivo(generadaEn, intento),
    contenido: comoTexto(cual),
  });

  const sinIncluir = await enUnaCarpeta(selector, async (elegida) => {
    if (archivos.length === 0 && fotoDePerfil === null) {
      escribirEn(elegida, elJson(exportacion));
      return 0;
    }

    const carpeta = sinPisar((intento) =>
      elegida.crearCarpeta(nombreDeCarpeta(generadaEn, intento)),
    );
    try {
      if (fotoDePerfil !== null) {
        escribirEn(carpeta, {
          nombre: () => FOTO_DE_PERFIL,
          contenido: desdeBase64(fotoDePerfil),
          tipo: 'image/jpeg',
        });
      }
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

/**
 * Cada ficha dice qué archivo de la carpeta es el suyo, o que no está. La foto de perfil ya está al
 * lado: escrita en letras, en medio del texto, solo estorbaría.
 */
const conSusArchivos = (
  exportacion: Exportacion,
  donde: ReadonlyMap<string, string>,
): Exportacion => ({
  ...exportacion,
  modulos: exportacion.modulos.map((modulo) => ({
    ...modulo,
    registros: modulo.registros.map((registro) => {
      if (modulo.tipo === MODULO) return { ...registro, archivo: donde.get(registro.id) ?? null };
      return modulo.tipo === TIPO_ORGANIZACION && fotoDe(registro) !== null
        ? { ...registro, contenido: { clase: 'retrato' }, archivo: FOTO_DE_PERFIL }
        : registro;
    }),
  })),
});

// Fotos, cámara y documentos del teléfono.
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat, type ImageRef } from 'expo-image-manipulator';
import {
  launchCameraAsync,
  launchImageLibraryAsync,
  requestCameraPermissionsAsync,
  type ImagePickerOptions,
  type ImagePickerResult,
} from 'expo-image-picker';

import { ErrorApp } from '@shared/errores/erroresApp';

import type {
  ArchivoElegido,
  DeDondeElRetrato,
  QueSePuedeElegir,
  SelectorDeArchivos,
} from './selectorDeArchivos';
import { borrarCopia, borrarTemporales, borrarTemporalesDeFotos } from './temporales';

/** Lado mayor. Se lee una carta fotografiada, y ocupa una décima parte del original. */
const LADO_FOTO = 2048;
const LADO_MINIATURA = 240;
const FOTOS_POR_VEZ = 10;
/** Se ve en un círculo de 68 puntos como mucho, y hay pantallas con tres píxeles por punto. */
const LADO_RETRATO = 256;

const rechazo = (codigo: string, clave: string): ErrorApp =>
  new ErrorApp({
    codigo,
    categoria: 'validacion',
    claveMensaje: `errores.archivos.${clave}`,
    puedeReintentarse: false,
  });

/** Lanza sin permiso, y no la abre. */
async function abrirCamara(opciones: ImagePickerOptions): Promise<ImagePickerResult> {
  if (!(await requestCameraPermissionsAsync()).granted) {
    throw rechazo('SIN_PERMISO_DE_CAMARA', 'sinCamara');
  }
  return launchCameraAsync(opciones);
}

async function aTamano(foto: ImageRef, lado: number): Promise<ImageRef> {
  if (Math.max(foto.width, foto.height) <= lado) return foto;
  const medida = foto.width >= foto.height ? { width: lado } : { height: lado };
  return ImageManipulator.manipulate(foto).resize(medida).renderAsync();
}

/**
 * Una foto lista para guardarse: a un tamaño razonable y en JPEG, que lo abren todos
 * los teléfonos. Al volver a dibujarla se queda sin lo que la cámara escribió en ella,
 * que incluye dónde se hizo.
 */
async function prepararFoto(uri: string): Promise<ArchivoElegido> {
  const temporales: string[] = [];
  try {
    const original = await ImageManipulator.manipulate(uri).renderAsync();
    const foto = await aTamano(original, LADO_FOTO);
    const guardada = await foto.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
    temporales.push(guardada.uri);
    const pequena = await aTamano(foto, LADO_MINIATURA);
    const miniatura = await pequena.saveAsync({
      compress: 0.6,
      format: SaveFormat.JPEG,
      base64: true,
    });
    temporales.push(miniatura.uri);
    return {
      tipo: 'image/jpeg',
      nombre: '',
      miniatura: miniatura.base64 ?? '',
      contenido: await new File(guardada.uri).bytes(),
    };
  } catch {
    // Sin la causa: lleva dentro la ruta (invariante 2).
    throw rechazo('FOTO_ILEGIBLE', 'fotoIlegible');
  } finally {
    temporales.forEach(borrarCopia);
  }
}

type AlTener = (elegido: ArchivoElegido) => Promise<void>;

async function entregarFotos({ assets }: ImagePickerResult, alTener: AlTener): Promise<void> {
  const uris = (assets ?? []).map(({ uri }) => uri);
  const fallos: unknown[] = [];
  try {
    // De una en una: diez fotos abiertas a la vez no caben en un teléfono modesto.
    for (const uri of uris) {
      try {
        await alTener(await prepararFoto(uri));
      } catch (causa) {
        fallos.push(causa);
      }
    }
  } finally {
    uris.forEach(borrarCopia);
  }
  if (fallos.length > 0) throw fallos[0];
}

async function entregarDocumento(
  { tipos, maximoBytes }: QueSePuedeElegir,
  alTener: AlTener,
): Promise<void> {
  const { result: archivo } = await File.pickFileAsync({ mimeTypes: [...tipos] });
  if (archivo === null) return;
  try {
    if (archivo.type.startsWith('image/')) {
      await alTener(await prepararFoto(archivo.uri));
      return;
    }
    // Antes de leerlo: un archivo enorme entero en memoria cierra la aplicación.
    if (archivo.size > maximoBytes) throw rechazo('ARCHIVO_DEMASIADOGRANDE', 'demasiadoGrande');
    await alTener({
      tipo: archivo.type,
      nombre: archivo.name,
      miniatura: '',
      contenido: await archivo.bytes(),
    });
  } finally {
    borrarCopia(archivo.uri);
  }
}

export const selectorDeArchivosExpo: SelectorDeArchivos = {
  elegir: async (deDonde, admite, alTener) => {
    // Si el sistema cerró la aplicación a media foto, su copia sigue ahí.
    borrarTemporales();
    if (deDonde === 'documento') {
      await entregarDocumento(admite, alTener);
      return;
    }
    if (deDonde === 'fotos') {
      const elegidas = await launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: FOTOS_POR_VEZ,
      });
      await entregarFotos(elegidas, alTener);
      return;
    }
    await entregarFotos(await abrirCamara({ mediaTypes: ['images'] }), alTener);
  },
};

/** El cuadrado de en medio. La persona ya ha encuadrado; esto es por si el sistema no la dejó. */
async function cuadrada(foto: ImageRef): Promise<ImageRef> {
  const { width, height } = foto;
  if (width === height) return foto;
  const lado = Math.min(width, height);
  return ImageManipulator.manipulate(foto)
    .crop({
      originX: Math.floor((width - lado) / 2),
      originY: Math.floor((height - lado) / 2),
      width: lado,
      height: lado,
    })
    .renderAsync();
}

/**
 * Una foto para el retrato de la persona, que la encuadra ella: un JPEG cuadrado de 256 puntos
 * como mucho, en base64 y sin lo que la cámara escribió dentro. `null` si se cierra sin elegir.
 *
 * Como en `elegir`, no queda ninguna copia en claro, se elija, se cancele o falle.
 */
export async function elegirRetrato(deDonde: DeDondeElRetrato): Promise<string | null> {
  borrarTemporales();
  const opciones: ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    shape: 'oval',
  };
  try {
    const { assets } =
      deDonde === 'camara' ? await abrirCamara(opciones) : await launchImageLibraryAsync(opciones);
    const elegida = assets?.[0];
    if (elegida === undefined) return null;
    try {
      const entera = await ImageManipulator.manipulate(elegida.uri).renderAsync();
      const { base64 } = await (
        await aTamano(await cuadrada(entera), LADO_RETRATO)
      ).saveAsync({ compress: 0.8, format: SaveFormat.JPEG, base64: true });
      if (base64 === undefined || base64 === '') throw rechazo('FOTO_ILEGIBLE', 'fotoIlegible');
      return base64;
    } catch {
      // Sin la causa: lleva dentro la ruta (invariante 2).
      throw rechazo('FOTO_ILEGIBLE', 'fotoIlegible');
    } finally {
      borrarCopia(elegida.uri);
    }
  } finally {
    borrarTemporalesDeFotos();
  }
}

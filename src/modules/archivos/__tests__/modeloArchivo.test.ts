// Reglas del modelo de archivos, sueltas del repositorio.
//
// Son funciones pequeñas y aburridas, y por eso mismo conviene fijarlas: cómo se
// llama lo que se guarda fuera, el tamaño legible y el orden en que se comprueban
// las cosas antes de cifrar.
import {
  motivoDeRechazo,
  rutaEnCubo,
  TAMANO_MAXIMO_BYTES,
  tamanoLegible,
  tipoConocido,
  TIPOS_QUE_SE_PIDEN,
} from '../models/archivo';
import { nombreDeCopia } from '../models/copia';

describe('cómo lo llama cada teléfono', () => {
  it.each([
    ['audio/x-m4a', 'audio/m4a'],
    ['audio/mp4', 'audio/m4a'],
    ['audio/mp3', 'audio/mpeg'],
    ['audio/vnd.wave', 'audio/wav'],
    ['image/heif', 'image/heic'],
    ['application/pdf', 'application/pdf'],
  ])('%s es %s', (dicho, conocido) => {
    expect(tipoConocido(dicho)).toBe(conocido);
  });

  it('lo que no conoce lo deja como está, y se rechaza después', () => {
    expect(tipoConocido('video/mp4')).toBe('video/mp4');
  });

  it('se piden todos los nombres: si no, en ese teléfono no se podría elegir', () => {
    expect(TIPOS_QUE_SE_PIDEN).toEqual(expect.arrayContaining(['audio/x-m4a', 'image/jpeg']));
    for (const pedido of TIPOS_QUE_SE_PIDEN) {
      expect(motivoDeRechazo({ tipo: tipoConocido(pedido), contenido: new Uint8Array(1) })).toBe(
        null,
      );
    }
  });
});

describe('cómo se llama la copia que se guarda fuera', () => {
  const creadoEn = '2026-08-03T10:00:00.000Z';

  it.each([
    ['carta.pdf', 'application/pdf' as const, 'carta.pdf'],
    ['Carta.PDF', 'application/pdf' as const, 'Carta.pdf'],
    ['nota de voz', 'audio/m4a' as const, 'nota de voz.m4a'],
    ['../../a/b:c.pdf', 'application/pdf' as const, '-..-a-b-c.pdf'],
    ['', 'image/jpeg' as const, 'agenda-de-lider-foto-2026-08-03.jpg'],
    ['...', 'audio/mpeg' as const, 'agenda-de-lider-archivo-2026-08-03.mp3'],
  ])('«%s» de tipo %s se guarda como %s', (nombre, tipo, esperado) => {
    expect(nombreDeCopia({ nombre, tipo, creadoEn })).toBe(esperado);
  });

  it('si ya hay una igual, se numera antes de la extensión', () => {
    expect(nombreDeCopia({ nombre: 'carta.pdf', tipo: 'application/pdf', creadoEn }, 2)).toBe(
      'carta-2.pdf',
    );
  });

  it('uno larguísimo se recorta, sin perder la extensión', () => {
    const largo = nombreDeCopia({ nombre: 'a'.repeat(400), tipo: 'application/pdf', creadoEn });
    expect(largo).toBe(`${'a'.repeat(100)}.pdf`);
  });
});

describe('tamaño legible', () => {
  it.each([
    [512, 'es', '512 B'],
    [2048, 'es', '2 KB'],
    [5 * 1024 * 1024, 'es', '5 MB'],
    [2_300_000, 'es', '2,2 MB'],
    [2_300_000, 'en', '2.2 MB'],
  ])('%i bytes en «%s» se enseñan como %s', (bytes, idioma, esperado) => {
    expect(tamanoLegible(bytes, idioma)).toBe(esperado);
  });

  it('no enseña decimales por debajo del mega', () => {
    // «1,37 KB» no ayuda a nadie a decidir nada.
    expect(tamanoLegible(1400, 'es')).toBe('1 KB');
  });
});

describe('qué se puede adjuntar', () => {
  it('el tipo se comprueba antes que el tamaño', () => {
    // Al revés, un vídeo de un giga con extensión rara haría recorrer todo el
    // búfer antes de decir que no vale por el tipo.
    expect(
      motivoDeRechazo({ tipo: 'video/mp4', contenido: new Uint8Array(TAMANO_MAXIMO_BYTES + 1) }),
    ).toBe('tipoNoAdmitido');
  });

  it('justo en el límite se acepta', () => {
    // Un `>=` en vez de un `>` dejaría fuera el archivo del tamaño exacto que
    // el esquema sí admite.
    expect(
      motivoDeRechazo({ tipo: 'application/pdf', contenido: new Uint8Array(TAMANO_MAXIMO_BYTES) }),
    ).toBeNull();
  });

  it('un byte por encima se rechaza', () => {
    expect(
      motivoDeRechazo({
        tipo: 'application/pdf',
        contenido: new Uint8Array(TAMANO_MAXIMO_BYTES + 1),
      }),
    ).toBe('demasiadoGrande');
  });
});

describe('ruta en el cubo', () => {
  it('es exactamente usuario y archivo separados por una barra', () => {
    // La restricción `private_media_ruta_propia` de la migración 0016 exige
    // esta forma literal: cualquier otra cosa deja de escribir.
    expect(rutaEnCubo('usuario-1', 'archivo-1')).toBe('usuario-1/archivo-1');
  });
});

// El icono está entero, en el tamaño que piden los sistemas.
//
// Si falta un archivo o mide otra cosa, no se nota hasta compilar; y si el de
// iPhone lleva transparencia, no se nota hasta que la tienda lo rechaza.
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

import crearConfiguracion from '../../../../app.config';
import { coloresClaro, coloresOscuro } from '../../theme/tokens';

const RAIZ = join(__dirname, '../../../..');

const configuracion = crearConfiguracion({ config: {} } as Parameters<
  typeof crearConfiguracion
>[0]);

/** Lo que dice de sí mismo un PNG en su cabecera. */
function leer(ruta: string) {
  const datos = readFileSync(join(RAIZ, ruta));
  expect(datos.subarray(1, 4).toString()).toBe('PNG');
  const tipoDeColor = datos.readUInt8(25);
  return {
    ancho: datos.readUInt32BE(16),
    alto: datos.readUInt32BE(20),
    transparencia: tipoDeColor === 4 || tipoDeColor === 6,
  };
}

function opciones(complemento: string) {
  const puesto = (configuracion.plugins ?? []).find(
    (uno) => Array.isArray(uno) && uno[0] === complemento,
  );
  return (puesto as [string, Record<string, unknown>])[1];
}

const { icon, ios, android } = configuracion;
const deIphone = ios?.icon as { light: string; dark: string; tinted: string };
const deAndroid = android?.adaptiveIcon ?? {};

it.each([
  ['el general', icon as string, false],
  ['el claro de iPhone', deIphone.light, false],
  ['el oscuro de iPhone', deIphone.dark, false],
  ['el tintado de iPhone', deIphone.tinted, false],
  ['el dibujo de Android', deAndroid.foregroundImage as string, true],
  ['el fondo de Android', deAndroid.backgroundImage as string, false],
  ['el de un color de Android', deAndroid.monochromeImage as string, true],
])('%s mide lo que debe', (_cual, ruta, transparencia) => {
  expect(leer(ruta)).toEqual({ ancho: 1024, alto: 1024, transparencia });
});

it('el de los avisos es pequeño y sin fondo', () => {
  expect(leer(opciones('expo-notifications')['icon'] as string)).toEqual({
    ancho: 96,
    alto: 96,
    transparencia: true,
  });
});

it('la pantalla de arranque lleva los fondos del tema', () => {
  const arranque = opciones('expo-splash-screen');
  const oscuro = arranque['dark'] as { backgroundColor: string; image: string };
  expect(arranque['backgroundColor']).toBe(coloresClaro.fondo);
  expect(oscuro.backgroundColor).toBe(coloresOscuro.fondo);
  expect(leer(arranque['image'] as string).transparencia).toBe(true);
  expect(leer(oscuro.image).transparencia).toBe(true);
});

describe('el sonido de los avisos', () => {
  const [ruta = ''] = opciones('expo-notifications')['sounds'] as string[];
  const datos = readFileSync(join(RAIZ, ruta));

  it('es el que pide el servicio, con un nombre que Android admite', () => {
    const servicio = readFileSync(
      join(RAIZ, 'src/shared/services/notificaciones/notificacionesExpo.ts'),
      'utf8',
    );
    expect(servicio).toContain(`'${basename(ruta)}'`);
    expect(basename(ruta)).toMatch(/^[a-z][a-z0-9_]*\.wav$/);
  });

  it('es un WAV sin comprimir y corto: con más de 30 segundos, iOS pone el suyo', () => {
    expect(datos.toString('latin1', 0, 4) + datos.toString('latin1', 8, 12)).toBe('RIFFWAVE');
    expect(datos.readUInt16LE(20)).toBe(1);
    const segundos = datos.readUInt32LE(40) / datos.readUInt32LE(28);
    expect(segundos).toBeGreaterThan(1);
    expect(segundos).toBeLessThan(5);
  });
});

it('el aviso de Android lleva una imagen cuadrada en color', () => {
  expect(leer('./assets/icono/aviso-grande.png')).toMatchObject({ ancho: 256, alto: 256 });
});

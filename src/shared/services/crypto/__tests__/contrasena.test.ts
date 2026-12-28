// De la contraseña salen las llaves de la cuenta. Si un día dejan de salir las
// mismas, nadie se entera hasta que una persona escribe su contraseña de siempre
// en un teléfono nuevo y la aplicación le dice que no es: para entonces no hay
// arreglo. Basta con actualizar una biblioteca o normalizar el texto de otra
// manera, y ninguna otra prueba lo vería.
import { argon2idAsync } from '@noble/hashes/argon2.js';

import { aBase64, desdeBase64 } from '../codificacion';
import {
  abrirSobreRecuperacion,
  crearSobreRecuperacion,
  derivarDeContrasena,
  derivarParaSobre,
  mismoCorreo,
  PARAMETROS_KDF,
} from '../contrasena';
import { generarClaveMaestra } from '../servicioCriptografia';
import { KDF_RAPIDO, llaveDePrueba } from '@shared/testing/llave';

// El de verdad, vigilado: hay que ver qué queda en lo que recibe y en lo que da.
jest.mock('@noble/hashes/argon2.js', () => {
  const real = jest.requireActual('@noble/hashes/argon2.js');
  return { ...real, argon2idAsync: jest.fn(real.argon2idAsync) };
});

const CORREO = 'persona@ejemplo.test';
const CONTRASENA = 'lámpara violín montaña 7';
const USUARIO = '11111111-1111-4111-8111-111111111111';

const derivar = (cambios: Partial<Parameters<typeof derivarDeContrasena>[0]> = {}) =>
  derivarDeContrasena({
    correo: CORREO,
    contrasena: CONTRASENA,
    ajustesKdf: KDF_RAPIDO,
    ...cambios,
  });

// Calculados fuera de este proyecto, con la implementación de referencia de
// Argon2 en C y la HKDF de OpenSSL. No se generaron con la biblioteca que aquí
// se prueba: si no, la prueba diría que hace lo que hace.
describe('vectores de referencia', () => {
  it('con los parámetros de producción', async () => {
    // Lenta a propósito: es la que impide que alguien los baje.
    expect(PARAMETROS_KDF).toEqual({
      algoritmo: 'argon2id',
      memoriaKiB: 19456,
      iteraciones: 2,
      paralelismo: 1,
    });

    const { secretoDeAcceso, llaveDeSobre } = await derivarDeContrasena({
      correo: CORREO,
      contrasena: CONTRASENA,
    });

    expect(secretoDeAcceso).toBe('Q1.lTEIqnrcFm44SQ6g7nioIGqvXCBMB0igdFX4HRMtXXk=');
    expect(aBase64(llaveDeSobre.material)).toBe('O0tmRDF7tXTo2lILk3HbBdQw+6nHG/HsNutHIcO715g=');
    expect(llaveDeSobre.parametrosKdf).toEqual({
      ...PARAMETROS_KDF,
      salBase64: 'GP4mjoRD+VhmJDv0nxm38w==',
    });
  }, 120_000);

  it('con otros parámetros salen otras llaves, también las esperadas', async () => {
    const { secretoDeAcceso, llaveDeSobre } = await derivar();

    expect(secretoDeAcceso).toBe('Q1.JLHTzGbMhga1oKwFHzXMmRiTOgis4O38gwG3paR0Qic=');
    expect(aBase64(llaveDeSobre.material)).toBe('dx5x+8u2I13A0n0q0LhxSk0PG+k2t3t+BKQ23mKpMI8=');
  });
});

it('no deja en memoria la contraseña ni la raíz de la que salen las llaves', async () => {
  await derivar();

  const vigilado = jest.mocked(argon2idAsync);
  const contrasena = vigilado.mock.lastCall?.[0] as Uint8Array;
  const raiz = await vigilado.mock.results.at(-1)?.value;
  expect(contrasena.length).toBeGreaterThan(0);
  expect(contrasena.every((octeto) => octeto === 0)).toBe(true);
  expect(raiz).toHaveLength(32);
  expect(raiz?.every((octeto: number) => octeto === 0)).toBe(true);
});

describe('lo que recibe el servidor', () => {
  it('no es la contraseña, ni la llave del sobre, ni nada que la contenga', async () => {
    const { secretoDeAcceso, llaveDeSobre } = await derivar();

    expect(secretoDeAcceso).not.toContain(CONTRASENA);
    expect(secretoDeAcceso).not.toContain(aBase64(llaveDeSobre.material));
  });

  it('no abre el sobre', async () => {
    // Es la prueba de que la empresa no puede leer nada: tiene el sobre y tiene
    // el secreto de acceso, y con los dos no basta.
    const { secretoDeAcceso, llaveDeSobre } = await derivar();
    const sobre = crearSobreRecuperacion({
      usuarioId: USUARIO,
      claveMaestra: generarClaveMaestra(),
      llave: llaveDeSobre,
    });

    const conElSecreto = {
      ...llaveDeSobre,
      material: desdeBase64(secretoDeAcceso.replace('Q1.', '')),
    };
    expect(abrirSobreRecuperacion({ usuarioId: USUARIO, sobre, llave: conElSecreto })).toBeNull();
  });

  it('cumple las reglas de contraseña que puede tener puestas el proyecto', async () => {
    const { secretoDeAcceso } = await derivar();

    for (const regla of [/[a-z]/, /[A-Z]/, /[0-9]/, /[^a-zA-Z0-9]/]) {
      expect(secretoDeAcceso).toMatch(regla);
    }
    // Supabase no admite más de 72.
    expect(secretoDeAcceso.length).toBeLessThanOrEqual(72);
  });
});

describe('la misma persona llega siempre a las mismas llaves', () => {
  it.each([
    ['el correo con mayúsculas y espacios', { correo: '  Persona@Ejemplo.Test ' }],
    [
      'los acentos en dos piezas, como los mandan algunos teclados',
      {
        contrasena: CONTRASENA.normalize('NFD'),
      },
    ],
  ])('%s', async (_caso, cambios) => {
    expect((await derivar(cambios)).secretoDeAcceso).toBe((await derivar()).secretoDeAcceso);
  });

  it.each([
    ['otra contraseña', { contrasena: `${CONTRASENA} ` }],
    ['la misma con mayúsculas', { contrasena: CONTRASENA.toUpperCase() }],
    ['la misma en otra cuenta', { correo: 'otra@ejemplo.test' }],
  ])('y con %s, a otras', async (_caso, cambios) => {
    const una = await derivar();
    const otra = await derivar(cambios);

    expect(otra.secretoDeAcceso).not.toBe(una.secretoDeAcceso);
    expect(aBase64(otra.llaveDeSobre.material)).not.toBe(aBase64(una.llaveDeSobre.material));
  });

  it('deja que se pinte la espera antes de ponerse a calcular', async () => {
    // Argon2id ocupa el hilo entero. Si empezara en el acto, quien pulsa
    // «Entrar» no vería nada moverse en muchos segundos.
    const orden: string[] = [];
    const derivando = derivar().then(() => orden.push('derivada'));
    setTimeout(() => orden.push('pintado'), 0);

    await derivando;

    expect(orden).toEqual(['pintado', 'derivada']);
  });
});

describe('el sobre de la clave maestra', () => {
  const cerrar = (claveMaestra: Uint8Array) =>
    crearSobreRecuperacion({ usuarioId: USUARIO, claveMaestra, llave: llaveDePrueba() });

  it('devuelve la clave maestra a quien tiene la llave', () => {
    const claveMaestra = generarClaveMaestra();
    const sobre = cerrar(claveMaestra);

    expect(JSON.stringify(sobre)).not.toContain(aBase64(claveMaestra));
    expect(abrirSobreRecuperacion({ usuarioId: USUARIO, sobre, llave: llaveDePrueba() })).toEqual(
      claveMaestra,
    );
  });

  it('cerrar dos veces la misma no da el mismo sobre', () => {
    const claveMaestra = generarClaveMaestra();

    expect(cerrar(claveMaestra).envoltorioBase64).not.toBe(cerrar(claveMaestra).envoltorioBase64);
  });

  it('se abre con la misma contraseña aunque la cuenta tenga ya otro correo', async () => {
    const claveMaestra = generarClaveMaestra();
    const { llaveDeSobre } = await derivar();
    const sobre = crearSobreRecuperacion({ usuarioId: USUARIO, claveMaestra, llave: llaveDeSobre });
    const abre = (llave: typeof llaveDeSobre) =>
      abrirSobreRecuperacion({ usuarioId: USUARIO, sobre, llave }) !== null;

    const { llaveDeSobre: conOtro } = await derivar({ correo: 'otra@ejemplo.test' });
    expect([mismoCorreo(llaveDeSobre, sobre), mismoCorreo(conOtro, sobre)]).toEqual([true, false]);
    expect(abre(conOtro)).toBe(false);

    const con = (contrasena: string) =>
      derivarParaSobre({ sobre, contrasena, ajustesKdf: KDF_RAPIDO });
    expect(abre(await con(CONTRASENA))).toBe(true);
    expect(abre(await con('otra que no es'))).toBe(false);
    // Lo que cuesta probar contraseñas no lo decide quien manda el sobre.
    const barato = { ...sobre, parametrosKdf: { ...sobre.parametrosKdf, iteraciones: 1 } };
    const conBarato = await derivarParaSobre({
      sobre: barato,
      contrasena: CONTRASENA,
      ajustesKdf: { ...KDF_RAPIDO, iteraciones: 2 },
    });
    expect(conBarato.parametrosKdf.iteraciones).toBe(2);
    // Solo la llave que no se manda a nadie: la sal la ha dado el servidor.
    expect(Object.keys(await con(CONTRASENA)).sort()).toEqual(['material', 'parametrosKdf']);
  });

  it('no abre con otra llave, ni en otra cuenta, ni si alguien lo ha tocado', () => {
    const sobre = cerrar(generarClaveMaestra());
    const bytes = desdeBase64(sobre.envoltorioBase64);
    bytes[0] = (bytes[0] ?? 0) ^ 1;

    const abrir = (cambios: Partial<Parameters<typeof abrirSobreRecuperacion>[0]>) =>
      abrirSobreRecuperacion({ usuarioId: USUARIO, sobre, llave: llaveDePrueba(), ...cambios });

    expect(abrir({ llave: llaveDePrueba(8) })).toBeNull();
    expect(abrir({ usuarioId: '22222222-2222-4222-8222-222222222222' })).toBeNull();
    expect(abrir({ sobre: { ...sobre, envoltorioBase64: aBase64(bytes) } })).toBeNull();
    expect(abrir({ sobre: { ...sobre, nonceBase64: 'esto no es base64' } })).toBeNull();
  });
});

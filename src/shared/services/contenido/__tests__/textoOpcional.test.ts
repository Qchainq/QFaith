// Que «no se puede abrir» no se confunda nunca con «no escribió nada».
import {
  cifrar,
  crearClaveContenido,
  derivarClaves,
  generarClaveMaestra,
} from '@shared/services/crypto/servicioCriptografia';
import type { SobreCifrado } from '@shared/services/crypto/tipos';

import { abrirTextoOpcional, sobreQueConserva } from '../textoOpcional';

const CLAVE = crearClaveContenido('pulso');
const CLAVE_HASH = derivarClaves(generarClaveMaestra()).claveHash;
const VINCULO = { usuarioId: 'usuario-1', tipoEntidad: 'spiritual_pulses', entidadId: 'pulso-1' };

const sobreCon = (contenido: unknown): SobreCifrado =>
  cifrar({
    contenido: JSON.stringify(contenido),
    clave: CLAVE,
    claveHash: CLAVE_HASH,
    vinculo: VINCULO,
  });

const leer = (contenido: unknown): string => {
  const { nota } = contenido as { nota?: unknown };
  if (typeof nota !== 'string') throw new Error('Sin nota');
  return nota;
};

const abrir = (sobre: SobreCifrado, clave = () => CLAVE) =>
  abrirTextoOpcional({ sobre, clave, vinculo: VINCULO, leer });

describe('abrir', () => {
  it('lo escrito vuelve entero', () => {
    expect(abrir(sobreCon({ nota: 'Hoy mejor' }))).toEqual({
      texto: 'Hoy mejor',
      ilegible: false,
    });
  });

  it('sin nada escrito no hay nada ilegible', () => {
    expect(abrir(sobreCon({ nota: '' }))).toEqual({ texto: '', ilegible: false });
    // Lo que llega sin sobre no necesita ni la clave.
    const sinClave = () => {
      throw new Error('No debería pedirse');
    };
    expect(abrir({ ...sobreCon({}), encryptedPayload: '' }, sinClave)).toEqual({
      texto: '',
      ilegible: false,
    });
  });

  it('lo que no abre, o no tiene la forma esperada, se dice', () => {
    const ILEGIBLE = { texto: '', ilegible: true };
    expect(abrir(sobreCon({ nota: 'Hoy mejor' }), () => crearClaveContenido('pulso'))).toEqual(
      ILEGIBLE,
    );
    expect(abrir(sobreCon({ otraCosa: 1 }))).toEqual(ILEGIBLE);
  });

  it('quedarse sin clave no es que la nota no se abra', () => {
    // Al bloquear la aplicación se borran las claves. Darlo por ilegible dejaría
    // el aviso puesto sobre una nota que está perfectamente.
    const bloqueada = () => {
      throw new Error('Sesión bloqueada');
    };
    expect(() => abrir(sobreCon({ nota: 'Hoy mejor' }), bloqueada)).toThrow('Sesión bloqueada');
  });
});

describe('guardar encima', () => {
  const previo = sobreCon({ nota: 'de antes' });
  const nuevo = sobreCon({ nota: 'nueva' });
  const guardar = (hay: { ilegible: boolean } | null, texto: string) =>
    sobreQueConserva({
      previo: hay === null ? null : { sobre: previo, ...hay },
      texto,
      cifrar: () => nuevo,
    });

  it('lo que se puede leer se sustituye, también por nada', () => {
    expect(guardar(null, 'nueva')).toBe(nuevo);
    expect(guardar({ ilegible: false }, 'nueva')).toBe(nuevo);
    expect(guardar({ ilegible: false }, '')).toBe(nuevo);
  });

  it('lo que no se puede leer se queda como estaba', () => {
    expect(guardar({ ilegible: true }, '')).toBe(previo);
  });

  it('con algo escrito se falla antes que perder una de las dos cosas', () => {
    expect(() => guardar({ ilegible: true }, 'nueva')).toThrow();
  });
});

// Una llave de sobre para las pruebas que necesitan claves y no contraseñas.
//
// Sacarla de una contraseña cuesta segundos por caso, y lo que prueban los
// módulos es lo que pasa después.
import { PARAMETROS_KDF, type LlaveDeSobre } from '@shared/services/crypto/contrasena';

export const llaveDePrueba = (relleno = 7): LlaveDeSobre => ({
  material: new Uint8Array(32).fill(relleno),
  parametrosKdf: { ...PARAMETROS_KDF, salBase64: 'c2FsIGRlIHBydWViYSEhIQ==' },
});

/** Los mínimos que admite Argon2id, para las que sí derivan. */
export const KDF_RAPIDO = {
  algoritmo: 'argon2id',
  memoriaKiB: 256,
  iteraciones: 1,
  paralelismo: 1,
} as const;

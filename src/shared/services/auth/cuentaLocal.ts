// Lo que este teléfono necesita para abrir la cuenta sin preguntar a nadie.
//
// Antes, abrir la aplicación descargaba los sobres de clave y daba de alta el
// dispositivo cada vez. Sin cobertura no se entraba: la persona se quedaba sin
// su propio diario con el diario entero en el teléfono.
//
// **Aquí no hay nada que descifre por sí solo.** Los sobres son claves
// envueltas, los mismos que guarda el servidor; quien los abre es la clave
// maestra, que está en otra entrada del almacén seguro. Aun así van también en
// él: dicen de quién es la cuenta y qué módulos usa.
import { z } from 'zod';

import {
  DOMINIOS_CIFRADO,
  MAESTRA_ANTERIOR,
  type SobreRecuperacion,
} from '@shared/services/crypto/tipos';
import type { SobreClavePersistido } from '@shared/services/keys/servicioClaves';
import type { UsuarioSesion } from '@shared/state/estadoSesion';

// Trocea los valores largos: los sobres pasan del límite del almacén seguro.
import { almacenamientoSesionSegura } from '../supabase/almacenamientoSesion';

const CLAVE = 'qfaith.cuenta_local';

const esquema = z.object({
  usuario: z.object({ id: z.string().min(1), correo: z.string() }),
  dispositivoId: z.string().min(1),
  sobres: z.array(
    z.object({
      keyId: z.string(),
      dominio: z.enum([...DOMINIOS_CIFRADO, MAESTRA_ANTERIOR]),
      envoltorioBase64: z.string(),
      nonceBase64: z.string(),
      keyType: z.enum(['contenido', 'maestra_envuelta']),
      encryptionMethod: z.literal('xchacha20poly1305'),
      keyVersion: z.number(),
    }),
  ),
  sobrePorSubir: z
    .object({
      envoltorioBase64: z.string(),
      nonceBase64: z.string(),
      parametrosKdf: z.object({
        algoritmo: z.literal('argon2id'),
        memoriaKiB: z.number(),
        iteraciones: z.number(),
        paralelismo: z.number(),
        salBase64: z.string(),
      }),
      version: z.number(),
      enLugarDe: z.string(),
      siSeCambio: z.boolean().default(false),
    })
    .nullable()
    .default(null),
});

/** Una clave maestra cerrada que el servidor todavía no tiene. */
export interface SobrePorSubir extends SobreRecuperacion {
  /** El que había en el servidor cuando se cerró. Solo se sustituye ese. */
  readonly enLugarDe: string;
  /**
   * Se cerró **antes** de cambiar la contraseña y no se sabe si el cambio llegó.
   * Subirlo sin comprobarlo dejaría la cuenta cerrada con una que no es.
   */
  readonly siSeCambio: boolean;
}

export interface CuentaLocal {
  readonly usuario: UsuarioSesion;
  readonly dispositivoId: string;
  readonly sobres: readonly SobreClavePersistido[];
  /**
   * La clave maestra cerrada con la contraseña nueva, si no se pudo subir.
   *
   * Mientras el servidor siga con la de antes, un teléfono nuevo no se podría
   * abrir con la contraseña que la persona cree que es la suya.
   */
  readonly sobrePorSubir: SobrePorSubir | null;
}

/**
 * La cuenta guardada, o `null` si no hay ninguna que se pueda usar.
 *
 * Una copia estropeada cuenta como que no hay: se entra por el servidor, que
 * es lo que se hacía siempre, y al entrar se vuelve a escribir.
 */
export async function leerCuentaLocal(): Promise<CuentaLocal | null> {
  try {
    const bruto = await almacenamientoSesionSegura.getItem(CLAVE);
    if (bruto === null) return null;
    const resultado = esquema.safeParse(JSON.parse(bruto));
    return resultado.success ? resultado.data : null;
  } catch {
    return null;
  }
}

export async function guardarCuentaLocal(cuenta: CuentaLocal): Promise<void> {
  await almacenamientoSesionSegura.setItem(CLAVE, JSON.stringify(cuenta));
}

/**
 * Apunta, o quita, lo que falta por subir de esta cuenta.
 *
 * `false` si la que hay guardada ya no es la suya. Escribirla entonces volvería a
 * abrir la aplicación a quien acaba de cerrar sesión.
 */
export async function guardarSobrePorSubir(
  usuarioId: string,
  sobrePorSubir: SobrePorSubir | null,
): Promise<boolean> {
  const cuenta = await leerCuentaLocal();
  if (cuenta?.usuario.id !== usuarioId) return false;
  await guardarCuentaLocal({ ...cuenta, sobrePorSubir });
  return true;
}

export async function borrarCuentaLocal(): Promise<void> {
  await almacenamientoSesionSegura.removeItem(CLAVE);
}

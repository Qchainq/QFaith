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

import { crearTurno } from '@shared/services/concurrencia/turno';
import type { SecretoDeAcceso } from '@shared/services/crypto/contrasena';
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

const esquemaSobre = z.object({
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
});

const esquemaSecreto = z.string().transform((valor) => valor as SecretoDeAcceso);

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
  sobrePorSubir: esquemaSobre
    .extend({ enLugarDe: z.string(), siSeCambio: z.boolean().default(false) })
    .nullable()
    .default(null),
  correoPorCambiar: z
    .object({
      correo: z.string(),
      actual: esquemaSecreto,
      nueva: esquemaSecreto,
      sobre: esquemaSobre,
      enLugarDe: z.string(),
      pedidoEn: z.number(),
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

/**
 * Un cambio de correo a la espera del código (ver `cambiarCorreo.ts`).
 *
 * Lleva los dos secretos con los que se entra. No es la contraseña ni sirve para
 * abrir el contenido, y está junto a la clave maestra, que vale mucho más. Se quita
 * al terminar o cuando el código ya no puede valer.
 */
export interface CorreoPorCambiar {
  readonly correo: string;
  /** El que sale del correo de ahora. */
  readonly actual: SecretoDeAcceso;
  /** El que sale del nuevo, con la misma contraseña. */
  readonly nueva: SecretoDeAcceso;
  readonly sobre: SobreRecuperacion;
  readonly enLugarDe: string;
  readonly pedidoEn: number;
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
  readonly correoPorCambiar: CorreoPorCambiar | null;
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

// Cambiarla es leerla y volver a escribirla. Sin turno, un cambio que empezara antes de
// cerrar sesión la volvería a escribir después, y la cuenta se abriría sola la próxima vez.
const enTurno = crearTurno();

const escribir = (cuenta: CuentaLocal): Promise<void> =>
  almacenamientoSesionSegura.setItem(CLAVE, JSON.stringify(cuenta));

export function guardarCuentaLocal(cuenta: CuentaLocal): Promise<void> {
  return enTurno(() => escribir(cuenta));
}

/**
 * Cambia la que hay guardada, sin que nada se cuele entre leerla y escribirla.
 *
 * `false` si ya no es la de esta persona. Escribirla entonces volvería a abrir la
 * aplicación a quien acaba de cerrar sesión.
 */
export function cambiarCuentaLocal(
  usuarioId: string,
  cambio: (cuenta: CuentaLocal) => CuentaLocal,
): Promise<boolean> {
  return enTurno(async () => {
    const cuenta = await leerCuentaLocal();
    if (cuenta?.usuario.id !== usuarioId) return false;
    await escribir(cambio(cuenta));
    return true;
  });
}

/** Apunta, o quita, lo que falta por subir de esta cuenta. `false` si ya no es la suya. */
export async function guardarSobrePorSubir(
  usuarioId: string,
  sobrePorSubir: SobrePorSubir | null,
): Promise<boolean> {
  return apuntar(usuarioId, { sobrePorSubir });
}

/** Lo mismo con cualquier cosa que esté a medias, de una sola vez. */
export async function apuntar(
  usuarioId: string,
  cambio: Partial<Omit<CuentaLocal, 'dispositivoId' | 'sobres'>>,
): Promise<boolean> {
  return cambiarCuentaLocal(usuarioId, (cuenta) => ({ ...cuenta, ...cambio }));
}

export function borrarCuentaLocal(): Promise<void> {
  return enTurno(() => almacenamientoSesionSegura.removeItem(CLAVE));
}

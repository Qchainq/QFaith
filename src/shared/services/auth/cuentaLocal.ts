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

import { DOMINIOS_CIFRADO } from '@shared/services/crypto/tipos';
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
      dominio: z.enum(DOMINIOS_CIFRADO),
      envoltorioBase64: z.string(),
      nonceBase64: z.string(),
      keyType: z.literal('contenido'),
      encryptionMethod: z.literal('xchacha20poly1305'),
      keyVersion: z.number(),
    }),
  ),
});

export interface CuentaLocal {
  readonly usuario: UsuarioSesion;
  readonly dispositivoId: string;
  readonly sobres: readonly SobreClavePersistido[];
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

export async function borrarCuentaLocal(): Promise<void> {
  await almacenamientoSesionSegura.removeItem(CLAVE);
}

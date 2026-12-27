// Copia en el dispositivo de lo que la persona ha elegido sobre los avisos.
//
// Los ajustes viven en el servidor, y un recordatorio se puede poner sin
// cobertura: sin esta copia no se sabría a qué hora empieza el silencio ni si
// los avisos están encendidos, y no se podría programar nada hasta tener red.
import * as AlmacenSeguro from 'expo-secure-store';
import { z } from 'zod';

import { DETALLES } from './contenidoVisible';
import type { Preferencias } from './servicioNotificaciones';

const CLAVE = 'qfaith.preferencias_avisos';

const OPCIONES = {
  keychainAccessible: AlmacenSeguro.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
} as const;

const esquema = z.object({
  usuarioId: z.string(),
  preferencias: z.object({
    activas: z.boolean(),
    detalle: z.enum(DETALLES),
    silencio: z.object({ desdeMinuto: z.number(), hastaMinuto: z.number() }),
    limites: z.object({
      espiritualesAlDia: z.number(),
      resumenesAlDia: z.number(),
      promocionalesALaSemana: z.number(),
    }),
    aceptaPromocionales: z.boolean(),
  }),
});

/** Lo último que se supo de esta cuenta, o `null` si no se sabe nada fiable. */
export async function leerPreferencias(usuarioId: string): Promise<Preferencias | null> {
  try {
    const bruto = await AlmacenSeguro.getItemAsync(CLAVE, OPCIONES);
    if (bruto === null) return null;
    const guardado = esquema.safeParse(JSON.parse(bruto));
    if (!guardado.success || guardado.data.usuarioId !== usuarioId) return null;
    return guardado.data.preferencias;
  } catch {
    return null;
  }
}

export async function guardarPreferencias(
  usuarioId: string,
  preferencias: Preferencias,
): Promise<void> {
  await AlmacenSeguro.setItemAsync(CLAVE, JSON.stringify({ usuarioId, preferencias }), OPCIONES);
}

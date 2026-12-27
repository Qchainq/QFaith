// El perfil y los ajustes de una cuenta, guardados en el teléfono.
//
// Viven en el almacén seguro y no en la base local porque aquella solo guarda
// sobres cifrados con las claves de la persona, y los ajustes hacen falta
// antes de tenerlas: el plazo de bloqueo se aplica con la aplicación cerrada.
//
// Cada cuenta tiene su sitio. En un teléfono compartido, que entre otra
// persona no puede llevarse por delante lo que la anterior cambió sin red.
import * as AlmacenSeguro from 'expo-secure-store';
import { z } from 'zod';

const OPCIONES = {
  keychainAccessible: AlmacenSeguro.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
} as const;

const PARTES = ['perfil', 'ajustes'] as const;
export type ParteDeCuenta = (typeof PARTES)[number];

const esquemaValor = z.union([z.string(), z.number(), z.boolean(), z.null()]);
export type ValorDeColumna = z.infer<typeof esquemaValor>;

const esquemaCambio = z.object({
  /** Lo que decía el servidor cuando se cambió aquí. */
  antes: esquemaValor,
  ahora: esquemaValor,
  /** Lo último que se le envió: pudo llegar aunque la respuesta se perdiera. */
  enviado: esquemaValor.optional(),
});
/** Un cambio hecho aquí que el servidor aún no ha confirmado. */
export type CambioSinEnviar = Readonly<z.infer<typeof esquemaCambio>>;

const esquemaCopia = z.object({
  fila: z.record(z.string(), esquemaValor),
  cambios: z.record(z.string(), esquemaCambio),
});

export interface Copia<Fila> {
  /** La fila tal y como se vio por última vez en el servidor. */
  readonly fila: Fila;
  /** Por columna. */
  readonly cambios: Readonly<Record<string, CambioSinEnviar>>;
}

const clave = (parte: ParteDeCuenta, usuarioId: string): string => `qfaith.${parte}.${usuarioId}`;

/**
 * La copia de esta cuenta, o `null` si no hay ninguna que se entienda.
 *
 * Que el almacén falle al leer **no** es «no hay copia», y por eso el error
 * sale: tomarlo por vacío haría que lo siguiente que se guardara borrase los
 * cambios sin enviar.
 *
 * `partida` rellena las columnas que no existían cuando se guardó la copia.
 */
export async function leerCopia<Fila extends object>(
  parte: ParteDeCuenta,
  usuarioId: string,
  partida: Fila,
): Promise<Copia<Fila> | null> {
  const bruto = await AlmacenSeguro.getItemAsync(clave(parte, usuarioId), OPCIONES);
  if (bruto === null) return null;
  let guardada: ReturnType<typeof esquemaCopia.safeParse>;
  try {
    guardada = esquemaCopia.safeParse(JSON.parse(bruto));
  } catch {
    return null;
  }
  if (!guardada.success) return null;
  return { fila: { ...partida, ...guardada.data.fila }, cambios: guardada.data.cambios };
}

export async function guardarCopia<Fila extends object>(
  parte: ParteDeCuenta,
  usuarioId: string,
  copia: Copia<Fila>,
): Promise<void> {
  await AlmacenSeguro.setItemAsync(clave(parte, usuarioId), JSON.stringify(copia), OPCIONES);
}

/** Para una cuenta que ya no existe. */
export async function borrarCopias(usuarioId: string): Promise<void> {
  await Promise.all(
    PARTES.map((parte) => AlmacenSeguro.deleteItemAsync(clave(parte, usuarioId), OPCIONES)),
  );
}

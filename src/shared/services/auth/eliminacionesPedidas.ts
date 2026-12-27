// Las eliminaciones de cuenta que este teléfono sabe que se han pedido.
//
// Cuando el servidor borra una cuenta, el teléfono solo ve que su sesión ya no
// vale, que es lo mismo que ve si alguien la cerró desde otro sitio. No se
// pueden confundir: en un caso hay que borrar lo que queda aquí y en el otro
// eso sería perderlo. Guardar el identificador de la solicitud permite
// preguntar **por ella** y salir de dudas.
//
// Se guarda por cuenta: en un teléfono pueden entrar varias personas. Y
// sobrevive a cerrar sesión, porque el plazo sigue corriendo igual.
import { z } from 'zod';

import { almacenamientoSesionSegura } from '../supabase/almacenamientoSesion';

const CLAVE = 'qfaith.eliminaciones_pedidas';

const esquema = z.record(z.string(), z.string().min(1));

/** Identificador de la solicitud, por cada cuenta. */
export type EliminacionesPedidas = Readonly<Record<string, string>>;

export async function leerEliminacionesPedidas(): Promise<EliminacionesPedidas> {
  try {
    const bruto = await almacenamientoSesionSegura.getItem(CLAVE);
    if (bruto === null) return {};
    const resultado = esquema.safeParse(JSON.parse(bruto));
    return resultado.success ? resultado.data : {};
  } catch {
    return {};
  }
}

/** Anota la solicitud de una cuenta, o la olvida si es `null`. */
export async function recordarEliminacion(
  usuarioId: string,
  solicitudId: string | null,
): Promise<void> {
  const { [usuarioId]: anterior, ...resto } = await leerEliminacionesPedidas();
  if (anterior === (solicitudId ?? undefined)) return;

  const pedidas = solicitudId === null ? resto : { ...resto, [usuarioId]: solicitudId };
  if (Object.keys(pedidas).length === 0) {
    await almacenamientoSesionSegura.removeItem(CLAVE);
    return;
  }
  await almacenamientoSesionSegura.setItem(CLAVE, JSON.stringify(pedidas));
}

// Cambiar la contraseña estando dentro.
//
// ── Decisiones de diseño (Opus) ───────────────────────────────────────────
//
// La contraseña son dos cosas en dos sitios: el secreto con el que se entra, que
// guarda Supabase Auth, y la llave que cierra la clave maestra, cuyo sobre está
// en una tabla nuestra. No se pueden cambiar a la vez, así que lo que importa es
// qué queda si se corta entre una y otra.
//
// 1. **Primero el secreto y después el sobre.** Al revés, un corte dejaría una
//    cuenta en la que se entra con la contraseña de antes y se abre con una que
//    quizá nadie llegó a confirmar. Así se entra con la nueva, y lo peor que
//    puede pasar es que un teléfono nuevo pida además la anterior.
//
// 2. **El sobre nuevo se guarda en el teléfono antes de cambiar nada.** Desde ahí
//    lo sube `confirmarCuenta` si aquí no se pudo, aunque se cierre la
//    aplicación. Más tarde no habría contraseña con la que volver a hacerlo.
//
// 3. **Va con una marca que el servidor guarda junto a la contraseña**, en la
//    misma operación. Sin ella, perder la respuesta dejaría sin saber si ese
//    sobre vale, y subirlo a ciegas podría cerrar la cuenta con una contraseña
//    que no es la suya. La marca es el nonce del sobre: es único y ya es público.
//
// 4. **Se pide la actual, y la comprueba el servidor.** Un teléfono que alguien
//    se dejó abierto no puede bastar para quedarse con la cuenta. Volver a entrar
//    con ella sirve además para los proyectos que exigen una sesión reciente.
//
// La clave maestra no cambia: es la misma con otra cerradura. Los otros teléfonos
// la conservan, y cuando entren con la contraseña nueva no habrán perdido nada.
import { apuntar, guardarSobrePorSubir } from '@shared/services/auth/cuentaLocal';
import { cambiarContrasena as cambiarEnElServidor } from '@shared/services/auth/servicioAutenticacion';
import { subirSobreRecuperacion } from '@shared/services/supabase/repositorioClaves';
import type { UsuarioSesion } from '@shared/state/estadoSesion';

import {
  apuntarQueSeEscribio,
  clienteDe,
  errorAcceso,
  type DependenciasAcceso,
} from './accesoACuenta';
import { prepararRelevo } from './relevoDeLlaves';
import { enTurnoDeCuenta } from './turnoDeCuenta';

export interface CambioDeContrasena {
  readonly actual: string;
  readonly nueva: string;
}

/**
 * - `hecho`: no falta nada.
 * - `faltaSubir`: ya vale la nueva, pero el servidor sigue con el sobre de antes.
 * - `noSeSabe`: se cortó justo al cambiarla.
 *
 * Las dos últimas las termina `confirmarCuenta`. Si falla de otra manera, sigue
 * valiendo la de antes.
 */
export type ResultadoDelCambio = 'hecho' | 'faltaSubir' | 'noSeSabe';

export function cambiarContrasena(
  dependencias: DependenciasAcceso,
  usuario: UsuarioSesion,
  cambio: CambioDeContrasena,
): Promise<ResultadoDelCambio> {
  return enTurnoDeCuenta(() => cambiar(dependencias, usuario, cambio));
}

async function cambiar(
  dependencias: DependenciasAcceso,
  usuario: UsuarioSesion,
  { actual, nueva }: CambioDeContrasena,
): Promise<ResultadoDelCambio> {
  const { deAntes, deAhora, sobreRecuperacion, enLugarDe } = await prepararRelevo(
    dependencias,
    usuario,
    { actual, nueva: { correo: usuario.correo, contrasena: nueva } },
  );
  const pendiente = {
    ...sobreRecuperacion,
    enLugarDe,
    siSeCambio: true,
  };
  // Un cambio de correo a medias llevaba el secreto de la contraseña de antes.
  if (!(await apuntar(usuario.id, { sobrePorSubir: pendiente, correoPorCambiar: null }))) {
    throw errorAcceso('SIN_DONDE_GUARDAR', 'errores.generico');
  }

  // Desde aquí ya no hacen falta las claves: aunque se bloquee, se termina.
  const cambio = await cambiarEnElServidor({
    actual: deAntes,
    nueva: deAhora,
    marca: sobreRecuperacion.nonceBase64,
  });
  if (cambio === 'noSeSabe') return 'noSeSabe';

  try {
    await subirSobreRecuperacion({
      rest: clienteDe(dependencias, usuario.id),
      usuarioId: usuario.id,
      sobreRecuperacion,
      sustituye: true,
    });
  } catch {
    await guardarSobrePorSubir(usuario.id, { ...pendiente, siSeCambio: false }).catch(
      () => undefined,
    );
    return 'faltaSubir';
  }
  // Si no se pudiera quitar no pasa nada: `confirmarCuenta` verá que ya está.
  await guardarSobrePorSubir(usuario.id, null).catch(() => undefined);
  await apuntarQueSeEscribio(usuario.id, sobreRecuperacion, sobreRecuperacion.nonceBase64);
  return 'hecho';
}

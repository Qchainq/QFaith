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
import { esErrorApp } from '@shared/errores/erroresApp';
import { guardarSobrePorSubir } from '@shared/services/auth/cuentaLocal';
import {
  cambiarContrasena as cambiarEnElServidor,
  cerrarSesion,
  iniciarSesion,
} from '@shared/services/auth/servicioAutenticacion';
import {
  derivarDeContrasena,
  type LlaveDeSobre,
  type LlavesDeContrasena,
} from '@shared/services/crypto/contrasena';
import type { SobreRecuperacion } from '@shared/services/crypto/tipos';
import {
  cerrarConContrasena,
  compararConSobre,
  estaDesbloqueada,
} from '@shared/services/keys/servicioClaves';
import {
  descargarMaterialCuenta,
  subirSobreRecuperacion,
} from '@shared/services/supabase/repositorioClaves';
import type { ClienteRest } from '@shared/services/supabase/rest';
import type { UsuarioSesion } from '@shared/state/estadoSesion';

import {
  anunciarDispositivo,
  clienteDe,
  errorAcceso,
  type DependenciasAcceso,
} from './accesoACuenta';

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

export const CLAVE_NO_ES_LA_ACTUAL = 'autenticacion.cambiar.noEsLaActual';

export async function cambiarContrasena(
  dependencias: DependenciasAcceso,
  usuario: UsuarioSesion,
  { actual, nueva }: CambioDeContrasena,
): Promise<ResultadoDelCambio> {
  const { correo } = usuario;
  const deAntes = await derivarDeContrasena({ correo, contrasena: actual });
  await comprobarQueEsEsta(usuario, deAntes);

  // Se acaba de estrenar una sesión. Si no se dijera, retirar luego este teléfono
  // cerraría la anterior y dejaría viva esta.
  const { retirado } = await anunciarDispositivo(dependencias, usuario.id);
  if (retirado) throw errorAcceso('DISPOSITIVO_RETIRADO', 'errores.cuenta.vuelveAEntrar');

  const rest = clienteDe(dependencias);
  const enElServidor = await sobreAlDia(rest, usuario.id, deAntes.llaveDeSobre);

  const deAhora = await derivarDeContrasena({ correo, contrasena: nueva });
  exigirQueSigaAbierta();
  const sobreRecuperacion = cerrarConContrasena(deAhora.llaveDeSobre);
  const pendiente = {
    ...sobreRecuperacion,
    enLugarDe: enElServidor.envoltorioBase64,
    siSeCambio: true,
  };
  if (!(await guardarSobrePorSubir(usuario.id, pendiente))) {
    throw errorAcceso('SIN_DONDE_GUARDAR', 'errores.generico');
  }

  // Desde aquí ya no hacen falta las claves: aunque se bloquee, se termina.
  const cambio = await cambiarEnElServidor({
    actual: deAntes.secretoDeAcceso,
    nueva: deAhora.secretoDeAcceso,
    marca: sobreRecuperacion.nonceBase64,
  });
  if (cambio === 'noSeSabe') return 'noSeSabe';

  try {
    await subirSobreRecuperacion({
      rest,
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
  return 'hecho';
}

async function comprobarQueEsEsta(
  { id, correo }: UsuarioSesion,
  { secretoDeAcceso }: LlavesDeContrasena,
): Promise<void> {
  const { usuario } = await iniciarSesion({ correo, secreto: secretoDeAcceso }).catch(
    (causa: unknown) => {
      if (esErrorApp(causa) && causa.codigo === 'CREDENCIALES_INVALIDAS') {
        throw errorAcceso('NO_ES_LA_ACTUAL', CLAVE_NO_ES_LA_ACTUAL);
      }
      throw causa;
    },
  );
  if (usuario.id !== id) {
    // La cuenta de este teléfono se borró y alguien creó otra con su correo. Lo
    // que hay aquí no es suyo: se sale, y que entre en la que toca.
    await cerrarSesion().catch(() => undefined);
    throw errorAcceso('OTRA_CUENTA', 'errores.autenticacion');
  }
}

/**
 * El sobre que hay en el servidor, cerrado con la contraseña actual.
 *
 * Si seguía con una anterior se arregla antes de empezar, porque es lo que hay
 * que dejar en su sitio si el cambio no sale.
 */
async function sobreAlDia(
  rest: ClienteRest,
  usuarioId: string,
  llave: LlaveDeSobre,
): Promise<SobreRecuperacion> {
  const { sobreRecuperacion } = await descargarMaterialCuenta({ rest });
  exigirQueSigaAbierta();
  const estado =
    sobreRecuperacion === null ? 'cerradoConOtra' : compararConSobre(llave, sobreRecuperacion);

  if (sobreRecuperacion !== null && estado === 'estaClave') return sobreRecuperacion;
  if (estado === 'otraClave') {
    // Se empezó de nuevo en otro teléfono. Juntar las dos claves cambia las que
    // están en uso, y eso solo se hace al entrar.
    throw errorAcceso('CLAVE_DE_OTRO_TELEFONO', 'errores.cuenta.vuelveAEntrar');
  }
  const nuevo = cerrarConContrasena(llave);
  await subirSobreRecuperacion({ rest, usuarioId, sobreRecuperacion: nuevo, sustituye: true });
  return nuevo;
}

/** Derivar tarda, y entretanto la aplicación puede haberse bloqueado. */
function exigirQueSigaAbierta(): void {
  if (!estaDesbloqueada()) {
    throw errorAcceso('BLOQUEADA_A_MITAD', 'errores.cuenta.bloqueadaAMitad');
  }
}

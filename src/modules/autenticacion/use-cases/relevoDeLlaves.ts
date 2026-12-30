// Cerrar la clave maestra con otras llaves, estando dentro.
//
// Es lo que tienen en común cambiar la contraseña y cambiar el correo: de los dos
// salen las llaves. Aquí se comprueba quién es, se deja el servidor al día y se
// prepara lo nuevo. **No se cambia nada todavía**: eso lo hace cada uno, porque lo
// que queda si se corta a mitad es distinto.
//
// Se pide la contraseña, y la comprueba el servidor. Un teléfono que alguien se
// dejó abierto no puede bastar para quedarse con la cuenta. Volver a entrar con
// ella sirve además para los proyectos que exigen una sesión reciente.
import { esErrorApp } from '@shared/errores/erroresApp';
import { cerrarSesion, iniciarSesion } from '@shared/services/auth/servicioAutenticacion';
import {
  derivarDeContrasena,
  type LlaveDeSobre,
  type LlavesDeContrasena,
  type SecretoDeAcceso,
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
import type { Credenciales } from './validacion';

export interface Relevo {
  /** El secreto con el que se entra ahora. */
  readonly deAntes: SecretoDeAcceso;
  readonly deAhora: SecretoDeAcceso;
  /** La clave maestra, cerrada con las llaves nuevas. */
  readonly sobreRecuperacion: SobreRecuperacion;
  /** El sobre que hay en el servidor, que es el único que se puede sustituir. */
  readonly enLugarDe: string;
}

export const CLAVE_NO_ES_LA_ACTUAL = 'autenticacion.cambiar.noEsLaActual';

export async function prepararRelevo(
  dependencias: DependenciasAcceso,
  usuario: UsuarioSesion,
  { actual, nueva }: { readonly actual: string; readonly nueva: Credenciales },
): Promise<Relevo> {
  const deAntes = await derivarDeContrasena({ correo: usuario.correo, contrasena: actual });
  await comprobarQueEsEsta(usuario, deAntes);

  // Se acaba de estrenar una sesión. Si no se dijera, retirar luego este teléfono
  // cerraría la anterior y dejaría viva esta.
  const { retirado } = await anunciarDispositivo(dependencias, usuario.id);
  if (retirado) throw errorAcceso('DISPOSITIVO_RETIRADO', 'errores.cuenta.vuelveAEntrar');

  const enElServidor = await sobreAlDia(
    clienteDe(dependencias, usuario.id),
    usuario.id,
    deAntes.llaveDeSobre,
  );

  const deAhora = await derivarDeContrasena(nueva);
  exigirQueSigaAbierta();
  return {
    deAntes: deAntes.secretoDeAcceso,
    deAhora: deAhora.secretoDeAcceso,
    sobreRecuperacion: cerrarConContrasena(deAhora.llaveDeSobre),
    enLugarDe: enElServidor.envoltorioBase64,
  };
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

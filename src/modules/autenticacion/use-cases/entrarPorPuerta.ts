// Entrar con Google o con Apple.
//
// ── Decisiones de diseño (Opus) ───────────────────────────────────────────
//
// 1. **Una cuenta es siempre un correo y una contraseña.** Google y Apple son otra forma de
//    decir quién es, y no abren nada: lo escrito sigue cerrado con una contraseña que ellos
//    no conocen. Si abriera con lo que ellos dan, podrían abrirlo ellos.
//
// 2. **Hay tres casos, y los decide lo que haya en el servidor y en el teléfono**, no por
//    dónde se vino. Por eso quien cierra la aplicación a medias vuelve a entrar por la misma
//    puerta y sigue donde estaba.
//    - Sin nada escrito: se elige la contraseña, y la cuenta queda como las demás.
//    - Con la clave en el teléfono: se entra sin escribirla.
//    - Con la clave en otro sitio: se escribe, y se comprueba **aquí**, contra el sobre. Al
//      servidor no le llega nada de ella.
//
// 3. **Un teléfono al que se le retiró el acceso siempre la pide**, aunque conserve la
//    clave. Con el correo hay que escribirla para volver, y esta puerta no puede ser un
//    atajo.
import {
  entrarConApple,
  entrarConGoogle,
  recogerVueltaDeGoogle,
  type Puerta,
} from '@shared/services/auth/puertas';
import { cambiarContrasena as ponerContrasena } from '@shared/services/auth/servicioAutenticacion';
import { generarBytesAleatorios } from '@shared/services/crypto/aleatoriedad';
import { aBase64 } from '@shared/services/crypto/codificacion';
import { derivarDeContrasena, derivarParaSobre } from '@shared/services/crypto/contrasena';
import {
  abreLoVigente,
  bloquear,
  desbloquear,
  seCerroCon,
} from '@shared/services/keys/servicioClaves';
import {
  descargarMaterialCuenta,
  type MaterialRemoto,
} from '@shared/services/supabase/repositorioClaves';
import type { UsuarioSesion } from '@shared/state/estadoSesion';

import {
  abrirLoDescargado,
  anunciarDispositivo,
  clienteDe,
  errorAcceso,
  estrenarCuenta,
  terminarDeEntrar,
  type DependenciasAcceso,
  type ElegirContrasena,
  type EscribirContrasena,
  type SiguientePaso,
} from './accesoACuenta';
import { enTurnoDeCuenta } from './turnoDeCuenta';

export { puertasAbiertas, type Puerta } from '@shared/services/auth/puertas';

/** Quién es y por dónde ha venido. */
interface Identificado {
  readonly usuario: UsuarioSesion;
  readonly puerta: Puerta;
}

/** `null` si la persona lo deja a medias: no es un error, y no hay nada que decir. */
export function entrarPorPuerta(
  dependencias: DependenciasAcceso,
  puerta: Puerta,
): Promise<SiguientePaso | null> {
  return seguirCon(dependencias, puerta, puerta === 'google' ? entrarConGoogle : entrarConApple);
}

/** Lo que quedara de Google si el teléfono cerró la aplicación mientras tanto. */
export function retomarGoogle(dependencias: DependenciasAcceso): Promise<SiguientePaso | null> {
  return seguirCon(dependencias, 'google', recogerVueltaDeGoogle);
}

async function seguirCon(
  dependencias: DependenciasAcceso,
  puerta: Puerta,
  identificar: () => Promise<UsuarioSesion | null>,
): Promise<SiguientePaso | null> {
  // Fuera del turno: elegir la cuenta en el navegador puede llevar minutos.
  const usuario = await identificar();
  return usuario === null
    ? null
    : enTurnoDeCuenta(() => abrirLoSuyo(dependencias, { usuario, puerta }));
}

const descargar = (dependencias: DependenciasAcceso, usuarioId: string): Promise<MaterialRemoto> =>
  descargarMaterialCuenta({ rest: clienteDe(dependencias, usuarioId) });

async function abrirLoSuyo(
  dependencias: DependenciasAcceso,
  quien: Identificado,
): Promise<SiguientePaso> {
  const { usuario } = quien;
  const { sobresClaves, sobreRecuperacion } = await descargar(dependencias, usuario.id);
  if (sobreRecuperacion === null) return pedirQueLaElija(dependencias, quien);

  const { retirado } = await anunciarDispositivo(dependencias, usuario.id);
  if (!retirado && (await desbloquear(usuario.id, sobresClaves))) {
    if (abreLoVigente(sobresClaves)) return terminarDeEntrar(dependencias, usuario, sobresClaves);
    // Mientras se pregunta no se queda nada abierto.
    bloquear();
  }
  return pedirQueLaEscriba(dependencias, quien);
}

function pedirQueLaElija(dependencias: DependenciasAcceso, quien: Identificado): ElegirContrasena {
  const { usuario, puerta } = quien;
  return {
    tipo: 'elegirContrasena',
    puerta,
    correo: usuario.correo,

    async conContrasena(contrasena) {
      const { secretoDeAcceso, llaveDeSobre } = await derivarDeContrasena({
        correo: usuario.correo,
        contrasena,
      });
      return enTurnoDeCuenta(async () => {
        // Puede haberse terminado mientras tanto en otro teléfono. Poner esta la cambiaría.
        const { sobreRecuperacion } = await descargar(dependencias, usuario.id);
        if (sobreRecuperacion !== null) return abrirLoSuyo(dependencias, quien);

        // Primero la contraseña y después las claves. Si se corta en medio sigue siendo una
        // cuenta sin nada escrito, y la próxima vez se vuelve a pedir.
        const estado = await ponerContrasena({
          actual: null,
          nueva: secretoDeAcceso,
          // Aún no hay sobre del que sacarla. Aquí solo sirve para saber si llegó.
          marca: aBase64(generarBytesAleatorios(24)),
        });
        if (estado === 'noSeSabe') {
          throw errorAcceso('CONTRASENA_NO_SE_SABE', 'errores.cuenta.sinConexion');
        }
        return estrenarCuenta(dependencias, usuario, llaveDeSobre, { sustituye: false });
      });
    },
  };
}

function pedirQueLaEscriba(
  dependencias: DependenciasAcceso,
  quien: Identificado,
): EscribirContrasena {
  const { usuario, puerta } = quien;
  return {
    tipo: 'escribirContrasena',
    puerta,
    correo: usuario.correo,

    conContrasena: (contrasena) =>
      enTurnoDeCuenta(async () => {
        const { sobresClaves, sobreRecuperacion } = await descargar(dependencias, usuario.id);
        if (sobreRecuperacion === null) return pedirQueLaElija(dependencias, quien);

        // Con la sal del sobre: puede ser de cuando la cuenta tenía otro correo.
        const llave = await derivarParaSobre({ sobre: sobreRecuperacion, contrasena });
        // Antes de tocar nada. Aquí no la ha comprobado el servidor, y seguir con una mal
        // escrita volvería a cerrar la cuenta con ella.
        const vale = seCerroCon({ usuarioId: usuario.id, llave, sobre: sobreRecuperacion });
        const paso = vale
          ? await abrirLoDescargado(dependencias, usuario, llave, {
              sobresClaves,
              sobreRecuperacion,
            })
          : null;
        if (paso === null) {
          throw errorAcceso('CONTRASENA_NO_ABRE', 'errores.cuenta.contrasenaNoAbre');
        }
        return paso;
      }),
  };
}

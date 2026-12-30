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
//    - Con la clave en el teléfono: se entra sin escribirla, pero **por el bloqueo**, si está
//      puesto (ver `porElBloqueo`).
//    - Con la clave en otro sitio: se escribe, y desde ahí es lo mismo que con el correo.
//
// 3. **Tener la clave no basta si la contraseña ha cambiado** desde que se escribió en este
//    teléfono. Quien la cambia, o cambia el correo, espera que los demás se queden fuera; y
//    si fue con «Olvidé mi contraseña», aquí es donde se arregla que la nueva abra lo escrito.
//    Entrar sin pedirla dejaría las dos cosas sin hacer y sin decirlo.
//
// 4. **Un teléfono al que se le retiró el acceso siempre la pide**, aunque conserve la
//    clave. Con el correo hay que escribirla para volver, y esta puerta no puede ser un
//    atajo.
import { esErrorApp, type ErrorApp } from '@shared/errores/erroresApp';
import {
  entrarConApple,
  entrarConGoogle,
  recogerVueltaDeGoogle,
  type Puerta,
} from '@shared/services/auth/puertas';
import {
  marcaDeLaContrasena,
  cambiarContrasena as ponerContrasena,
  sesionActual,
} from '@shared/services/auth/servicioAutenticacion';
import { generarBytesAleatorios } from '@shared/services/crypto/aleatoriedad';
import { aBase64 } from '@shared/services/crypto/codificacion';
import {
  derivarDeContrasena,
  derivarParaSobre,
  mismoCorreo,
  type LlavesDeContrasena,
} from '@shared/services/crypto/contrasena';
import type { SobreRecuperacion } from '@shared/services/crypto/tipos';
import { leerContrasenaEscrita } from '@shared/services/keys/almacenSeguro';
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
  entrarConLlaves,
  errorAcceso,
  estrenarCuenta,
  porElBloqueo,
  terminarDeEntrar,
  type DependenciasAcceso,
  type ElegirContrasena,
  type EscribirContrasena,
  type SiguientePaso,
} from './accesoACuenta';
import { enTurnoDeCuenta } from './turnoDeCuenta';

export { puertasAbiertas, type Puerta } from '@shared/services/auth/puertas';

/** ¿Se ha entrado alguna vez por una en la cuenta de quien está dentro? Lo dice su sesión. */
export async function seVinoPorUna(): Promise<boolean> {
  return (await sesionActual())?.porPuerta === true;
}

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

/** ¿Es la misma contraseña que se escribió aquí, y sigue abriendo lo que hay en el servidor? */
async function nadaHaCambiado(usuarioId: string, sobre: SobreRecuperacion): Promise<boolean> {
  const escrita = await leerContrasenaEscrita(usuarioId);
  return (
    escrita !== null &&
    escrita.sobre === sobre.nonceBase64 &&
    escrita.marca === (await marcaDeLaContrasena())
  );
}

async function abrirLoSuyo(
  dependencias: DependenciasAcceso,
  quien: Identificado,
  { identificado = false }: { readonly identificado?: boolean } = {},
): Promise<SiguientePaso> {
  const { usuario } = quien;
  const { sobresClaves, sobreRecuperacion } = await descargar(dependencias, usuario.id);
  if (sobreRecuperacion === null) return pedirQueLaElija(dependencias, quien);

  const { retirado } = await anunciarDispositivo(dependencias, usuario.id);
  if (
    !retirado &&
    (await nadaHaCambiado(usuario.id, sobreRecuperacion)) &&
    (await desbloquear(usuario.id, sobresClaves))
  ) {
    if (abreLoVigente(sobresClaves)) {
      const antes = identificado
        ? null
        : await porElBloqueo(usuario, () =>
            abrirLoSuyo(dependencias, quien, { identificado: true }),
          );
      return antes ?? terminarDeEntrar(dependencias, usuario, sobresClaves);
    }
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

    async conContrasena(contrasena) {
      const llaves = await derivarDeContrasena({ correo: usuario.correo, contrasena });
      return enTurnoDeCuenta(async () => {
        const { sobreRecuperacion } = await descargar(dependencias, usuario.id);
        if (sobreRecuperacion === null) return pedirQueLaElija(dependencias, quien);
        try {
          return await entrarConLlaves(dependencias, usuario.correo, llaves, contrasena);
        } catch (causa) {
          if (!esErrorApp(causa) || causa.codigo !== 'CREDENCIALES_INVALIDAS') throw causa;
          return abrirConUnaQueNoEsLaDeAhora(dependencias, usuario, llaves, contrasena);
        }
      });
    },
  };
}

/**
 * Lo que se hace con una que el servidor no reconoce.
 *
 * Hay un caso en que es la buena: el correo ya ha cambiado y falta que el teléfono que lo pidió
 * ponga el secreto nuevo. Se sabe porque el sobre se cerró con otro correo, y se entra: él
 * terminará lo suyo. Si se cerró con el de ahora, es la de antes de «Olvidé mi contraseña». No
 * se entra con ella, porque el sobre se quedaría así y la siguiente vez pasaría lo mismo.
 */
async function abrirConUnaQueNoEsLaDeAhora(
  dependencias: DependenciasAcceso,
  usuario: UsuarioSesion,
  { llaveDeSobre }: LlavesDeContrasena,
  contrasena: string,
): Promise<SiguientePaso> {
  const noAbre = (): ErrorApp =>
    errorAcceso('CONTRASENA_NO_ABRE', 'errores.cuenta.contrasenaNoAbre');
  const { sobresClaves, sobreRecuperacion } = await descargar(dependencias, usuario.id);
  if (sobreRecuperacion === null) throw noAbre();

  const conElCorreoDeAhora = mismoCorreo(llaveDeSobre, sobreRecuperacion);
  const llave = conElCorreoDeAhora
    ? llaveDeSobre
    : await derivarParaSobre({ sobre: sobreRecuperacion, contrasena });
  if (!seCerroCon({ usuarioId: usuario.id, llave, sobre: sobreRecuperacion })) throw noAbre();
  if (conElCorreoDeAhora) {
    throw errorAcceso('CONTRASENA_DE_ANTES', 'errores.cuenta.contrasenaDeAntes');
  }

  const paso = await abrirLoDescargado(
    dependencias,
    usuario,
    llave,
    { sobresClaves, sobreRecuperacion },
    { sinComprobar: true },
  );
  if (paso === null) throw noAbre();
  return paso;
}

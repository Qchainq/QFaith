// Cambiar el correo con el que se entra, estando dentro.
//
// ── Decisiones de diseño (Opus) ───────────────────────────────────────────
//
// Las dos llaves salen de la contraseña **y del correo** (ver `contrasena.ts`). Al
// cambiar el correo cambian aunque la contraseña sea la misma, así que son tres
// cosas en tres momentos: el correo, el secreto con el que se entra y el sobre. El
// correo lo cambia el servidor cuando recibe el código; lo demás, este teléfono.
//
// 1. **Primero el correo, después el secreto y al final el sobre.** El correo es lo
//    único que puede no llegar a pasar nunca, y mientras tanto todo tiene que seguir
//    como estaba.
//
// 2. **Lo que falta por hacer se guarda en el teléfono antes de pedir nada.** Entre
//    que el servidor cambia el correo y se cambia el secreto no se puede entrar en
//    ningún otro sitio. Es un instante, pero la aplicación se puede cerrar justo
//    ahí, y al volver ya no habría contraseña con la que terminar. Así lo termina
//    `terminarCambioDeCorreo` cada vez que se abre, también si el correo se confirmó
//    desde un enlace y no con el código.
//
// 3. **Si ni eso llega, no se pierde nada.** Queda «Olvidé mi contraseña» con el
//    correo nuevo, y el contenido se abre con la contraseña de siempre: el sobre
//    lleva la sal con la que se cerró.
//
// 4. **Al cambiar el secreto se cierran las demás sesiones**, como al cambiar la
//    contraseña. Quien cambia el correo porque alguien entraba en él espera que esa
//    persona se quede fuera.
import { esErrorApp } from '@shared/errores/erroresApp';
import { apuntar, leerCuentaLocal, type CorreoPorCambiar } from '@shared/services/auth/cuentaLocal';
import {
  cambiarContrasena as cambiarSecreto,
  confirmarCambioDeCorreo as canjearCodigo,
  cuentaEnVigor,
  iniciarSesion,
  pedirCambioDeCorreo as pedirAlServidor,
} from '@shared/services/auth/servicioAutenticacion';
import type { UsuarioSesion } from '@shared/state/estadoSesion';

import { errorAcceso, type DependenciasAcceso } from './accesoACuenta';
import { prepararRelevo } from './relevoDeLlaves';
import { enTurnoDeCuenta } from './turnoDeCuenta';
import { revisarContrasenaNueva, type Credenciales } from './validacion';

/** Lo más que Supabase deja durar un código. */
const CADUCA_MS = 24 * 60 * 60 * 1000;

/**
 * - `porConfirmar`: hace falta el código que ha llegado al correo nuevo.
 * - `faltaElOtro`: ese vale, y además hace falta el que ha llegado al de ahora.
 * - `faltaTerminar`: el correo ya es el nuevo y lo demás se hará cuando se pueda.
 */
export type EstadoDelCambio =
  | { readonly tipo: 'porConfirmar' | 'faltaElOtro' | 'faltaTerminar' }
  | { readonly tipo: 'hecho'; readonly usuario: UsuarioSesion };

export interface CodigoRecibido {
  readonly en: 'nuevo' | 'actual';
  readonly codigo: string;
}

/** El correo que se está esperando confirmar, o `null`. */
export async function correoPorConfirmar(
  usuarioId: string,
  ahora = Date.now(),
): Promise<string | null> {
  return (await cambioEnMarcha(usuarioId, ahora))?.correo ?? null;
}

async function cambioEnMarcha(usuarioId: string, ahora: number): Promise<CorreoPorCambiar | null> {
  const local = await leerCuentaLocal();
  const cambio = local?.usuario.id === usuarioId ? local.correoPorCambiar : null;
  return cambio === null || ahora - cambio.pedidoEn > CADUCA_MS ? null : cambio;
}

export function pedirCambioDeCorreo(
  dependencias: DependenciasAcceso,
  usuario: UsuarioSesion,
  credenciales: Credenciales,
): Promise<EstadoDelCambio> {
  return enTurnoDeCuenta(() => empezar(dependencias, usuario, credenciales));
}

async function empezar(
  dependencias: DependenciasAcceso,
  usuario: UsuarioSesion,
  { correo, contrasena }: Credenciales,
): Promise<EstadoDelCambio> {
  const { deAntes, deAhora, sobreRecuperacion, enLugarDe } = await prepararRelevo(
    dependencias,
    usuario,
    { actual: contrasena, nueva: { correo, contrasena } },
  );
  // Después de comprobar que es la suya: antes, hablaría de una mal escrita.
  if (revisarContrasenaNueva(contrasena, correo) !== null) {
    throw errorAcceso('CONTRASENA_PARECIDA', 'autenticacion.cambiarCorreo.contrasenaParecida');
  }
  return pedir(usuario, {
    correo,
    actual: deAntes,
    nueva: deAhora,
    sobre: sobreRecuperacion,
    enLugarDe,
    pedidoEn: Date.now(),
  });
}

/** Otro código para el mismo correo. Ya no hace falta la contraseña. */
export function pedirOtroCodigo(usuario: UsuarioSesion): Promise<EstadoDelCambio> {
  return enTurnoDeCuenta(async () =>
    pedir(usuario, { ...(await exigirCambio(usuario)), pedidoEn: Date.now() }),
  );
}

async function pedir(usuario: UsuarioSesion, cambio: CorreoPorCambiar): Promise<EstadoDelCambio> {
  // El sobre del servidor se acaba de dejar al día: lo que hubiera por subir es viejo.
  if (!(await apuntar(usuario.id, { correoPorCambiar: cambio, sobrePorSubir: null }))) {
    throw errorAcceso('SIN_DONDE_GUARDAR', 'errores.generico');
  }
  try {
    const estado = await pedirAlServidor(cambio.correo);
    return estado === 'confirmado' ? await terminar(usuario, cambio) : { tipo: 'porConfirmar' };
  } catch (causa) {
    if (!esErrorApp(causa) || causa.categoria === 'conectividad') throw causa;
    // Ha contestado que no: ningún código va a llegar.
    await apuntar(usuario.id, { correoPorCambiar: null });
    if (causa.codigo === 'CORREO_YA_REGISTRADO') {
      throw errorAcceso(causa.codigo, 'autenticacion.cambiarCorreo.yaEnUso');
    }
    throw causa;
  }
}

export function confirmarCambioDeCorreo(
  usuario: UsuarioSesion,
  recibido: CodigoRecibido,
): Promise<EstadoDelCambio> {
  return enTurnoDeCuenta(() => canjear(usuario, recibido));
}

async function canjear(
  usuario: UsuarioSesion,
  { en, codigo }: CodigoRecibido,
): Promise<EstadoDelCambio> {
  const cambio = await exigirCambio(usuario);
  const estado = await canjearCodigo({
    direccion: en === 'nuevo' ? cambio.correo : usuario.correo,
    codigo,
    nuevo: cambio.correo,
  });
  return estado === 'faltaElOtro' ? { tipo: 'faltaElOtro' } : terminar(usuario, cambio);
}

async function exigirCambio(usuario: UsuarioSesion): Promise<CorreoPorCambiar> {
  const cambio = await cambioEnMarcha(usuario.id, Date.now());
  if (cambio === null) {
    throw errorAcceso('SIN_CAMBIO_EN_MARCHA', 'autenticacion.cambiarCorreo.empiezaDeNuevo');
  }
  return cambio;
}

/** El correo ya es el nuevo. Un fallo aquí no lo deshace: se dirá que falta algo. */
async function terminar(
  usuario: UsuarioSesion,
  { correo }: CorreoPorCambiar,
): Promise<EstadoDelCambio> {
  // Ya se está en el turno: pedir otro sería esperarse a sí mismo.
  const deAhora = await hacerLoQueFalte(usuario);
  return deAhora.correo === correo
    ? { tipo: 'hecho', usuario: deAhora }
    : { tipo: 'faltaTerminar' };
}

/**
 * Hace lo que falte de un cambio de correo, si el servidor ya lo ha confirmado.
 *
 * Devuelve la persona con su correo de ahora, o la misma si no ha cambiado nada. No
 * falla nunca: lo que no se pueda hacer ahora se queda apuntado. El sobre no se sube
 * aquí, sino en `confirmarCuenta`, que ya sabe hacerlo sin pisar el de nadie.
 */
export function terminarCambioDeCorreo(usuario: UsuarioSesion): Promise<UsuarioSesion> {
  return enTurnoDeCuenta(() => hacerLoQueFalte(usuario));
}

async function hacerLoQueFalte(usuario: UsuarioSesion): Promise<UsuarioSesion> {
  try {
    const local = await leerCuentaLocal();
    if (local?.usuario.id !== usuario.id) return usuario;
    const cambio = local.correoPorCambiar;
    if (cambio === null) {
      // Ya se terminó, y quien lo pidió no llegó a enterarse.
      return local.usuario.correo === usuario.correo ? usuario : local.usuario;
    }

    const enElServidor = await cuentaEnVigor();
    if (enElServidor.correo !== cambio.correo) {
      if (Date.now() - cambio.pedidoEn > CADUCA_MS) {
        await apuntar(usuario.id, { correoPorCambiar: null });
      }
      return usuario;
    }

    const deAhora: UsuarioSesion = { id: usuario.id, correo: cambio.correo };
    if (enElServidor.marca !== cambio.sobre.nonceBase64) {
      if (!(await sigueSiendoLaSuya(cambio))) {
        await apuntar(usuario.id, { usuario: deAhora, correoPorCambiar: null });
        return deAhora;
      }
      const estado = await cambiarSecreto({
        actual: cambio.actual,
        nueva: cambio.nueva,
        marca: cambio.sobre.nonceBase64,
      });
      if (estado === 'noSeSabe') return usuario;
    }

    await apuntar(usuario.id, {
      usuario: deAhora,
      correoPorCambiar: null,
      sobrePorSubir: { ...cambio.sobre, enLugarDe: cambio.enLugarDe, siSeCambio: false },
    });
    return deAhora;
  } catch {
    // Nunca se registra el motivo: puede llevar dentro el correo (invariante 2).
    return usuario;
  }
}

/**
 * ¿Se sigue entrando con el secreto de antes?
 *
 * Si no, la contraseña se cambió después en otro sitio, y poner esta la desharía.
 * Entrar otra vez sirve además para los proyectos que exigen una sesión reciente.
 */
async function sigueSiendoLaSuya({ correo, actual }: CorreoPorCambiar): Promise<boolean> {
  try {
    await iniciarSesion({ correo, secreto: actual });
    return true;
  } catch (causa) {
    if (esErrorApp(causa) && causa.codigo === 'CREDENCIALES_INVALIDAS') return false;
    throw causa;
  }
}

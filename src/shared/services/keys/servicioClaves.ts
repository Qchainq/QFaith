// Ciclo de vida de las claves del usuario. Servicio único: ningún módulo
// deriva ni guarda claves por su cuenta.
//
// El material sensible solo existe en memoria mientras la sesión está
// desbloqueada. Al bloquear se sobrescribe y se descarta.
import { ErrorApp } from '@shared/errores/erroresApp';

import { generarUuid } from '../crypto/aleatoriedad';
import { aBase64, desdeBase64, limpiar } from '../crypto/codificacion';
import { derivarParDeCompartir, type ParDeClavesComparticion } from '../crypto/comparticion';
import {
  abrirSobreRecuperacion,
  crearSobreRecuperacion,
  type LlaveDeSobre,
} from '../crypto/contrasena';
import {
  crearClaveContenido,
  derivarClaves,
  desenvolverConAlguna,
  envolverClaveContenido,
  generarClaveMaestra,
  type ClaveEnvolvible,
  type ClavesDerivadas,
} from '../crypto/servicioCriptografia';
import {
  DOMINIOS_CIFRADO,
  MAESTRA_ANTERIOR,
  type ClaveContenido,
  type DominioCifrado,
  type DominioEnvuelto,
  type SobreRecuperacion,
} from '../crypto/tipos';
import { borrarClaveMaestra, guardarClaveMaestra, leerClaveMaestra } from './almacenSeguro';

/** Sobre de clave tal y como se sube a `user_key_envelopes`. */
export interface SobreClavePersistido {
  readonly keyId: string;
  readonly dominio: DominioEnvuelto;
  readonly envoltorioBase64: string;
  readonly nonceBase64: string;
  /** `maestra_envuelta` es siempre una de antes. Ver `MAESTRA_ANTERIOR`. */
  readonly keyType: 'contenido' | 'maestra_envuelta';
  readonly encryptionMethod: 'xchacha20poly1305';
  readonly keyVersion: number;
}

export interface MaterialCuentaNueva {
  /** La clave maestra cerrada con la contraseña. */
  readonly sobreRecuperacion: SobreRecuperacion;
  readonly sobresClaves: readonly SobreClavePersistido[];
}

/** Lo que se puede abrir con una clave maestra. */
interface Llavero {
  readonly derivadas: ClavesDerivadas;
  /** Las de envoltorio de las maestras de antes, si las hubo. */
  readonly envoltoriosAnteriores: readonly Uint8Array[];
  readonly clavesPorDominio: Map<DominioCifrado, ClaveContenido>;
}

interface SesionClaves extends Llavero {
  /** De quién es esta sesión. Sin esto no se puede detectar un cambio de cuenta. */
  readonly usuarioId: string;
  readonly claveMaestra: Uint8Array;
  /** Los que la abrieron, tal como llegaron. Con ellos se vuelve a abrir. */
  readonly sobres: readonly SobreClavePersistido[];
}

let sesion: SesionClaves | null = null;

/**
 * Lo que hace falta para volver a abrir tras un bloqueo sin pedir nada al
 * servidor.
 *
 * Son los mismos sobres que guarda el servidor: claves **envueltas**, que sin
 * la maestra no se pueden abrir. La maestra no está aquí; al reabrir se vuelve
 * a leer del almacén seguro. Sin esto, quien se quedara sin cobertura con la
 * aplicación bloqueada no podría leer su propio diario.
 */
let sobresParaReabrir: {
  readonly usuarioId: string;
  readonly sobres: readonly SobreClavePersistido[];
} | null = null;

function errorClaves(codigo: string, claveMensaje: string, causa?: unknown): ErrorApp {
  return new ErrorApp(
    { codigo, categoria: 'cifrado', claveMensaje, puedeReintentarse: false },
    causa,
  );
}

function persistirSobre(derivadas: ClavesDerivadas, clave: ClaveEnvolvible): SobreClavePersistido {
  const envuelta = envolverClaveContenido(derivadas.claveEnvoltorio, clave);
  return {
    keyId: clave.keyId,
    dominio: clave.dominio,
    envoltorioBase64: envuelta.envoltorioBase64,
    nonceBase64: envuelta.nonceBase64,
    keyType: clave.dominio === MAESTRA_ANTERIOR ? 'maestra_envuelta' : 'contenido',
    encryptionMethod: 'xchacha20poly1305',
    keyVersion: 1,
  };
}

/** Pone una clave en uso y deja las demás para leer lo que se escribió con ellas. */
function conAnteriores(enUso: ClaveContenido, otras: readonly ClaveContenido[]): ClaveContenido {
  const anteriores = otras
    .flatMap((clave) => [clave, ...(clave.anteriores ?? [])])
    .filter((clave) => clave.keyId !== enUso.keyId)
    .map(({ keyId, dominio, material }) => ({ keyId, dominio, material }));
  return { keyId: enUso.keyId, dominio: enUso.dominio, material: enUso.material, anteriores };
}

/**
 * Abre todo lo que esta clave maestra puede abrir.
 *
 * Los sobres que no abren se descartan en lugar de tumbar la operación entera:
 * basta con uno que no corresponda —de una rotación, o de una alta que se cortó
 * a medias— para dejar a la persona sin poder entrar a nada. Que **ninguno**
 * abra es distinto, y lo comprueba quien llama (`abreAlgo`).
 *
 * Los sobres llegan en el orden en que se crearon: de cada dominio se usa el
 * último y los demás quedan para leer.
 */
function abrirLlavero(claveMaestra: Uint8Array, sobres: readonly SobreClavePersistido[]): Llavero {
  const derivadas = derivarClaves(claveMaestra);
  const envoltorios = [derivadas.claveEnvoltorio];

  // Las maestras de antes van primero, porque abren lo demás. Una puede estar
  // cerrada con otra, si se empezó de nuevo más de una vez: por eso se recorre
  // la misma lista a la que se van añadiendo.
  const maestras = sobres.filter((sobre) => sobre.dominio === MAESTRA_ANTERIOR);
  const abiertas = new Set<string>();
  for (const envoltorio of envoltorios) {
    for (const sobre of maestras) {
      if (abiertas.has(sobre.keyId)) continue;
      const maestra = desenvolverConAlguna([envoltorio], sobre);
      if (maestra === null) continue;
      abiertas.add(sobre.keyId);
      envoltorios.push(derivarClaves(maestra.material).claveEnvoltorio);
      limpiar(maestra.material);
    }
  }

  const clavesPorDominio = new Map<DominioCifrado, ClaveContenido>();
  for (const sobre of sobres) {
    if (sobre.dominio === MAESTRA_ANTERIOR) continue;
    const clave = desenvolverConAlguna(envoltorios, { ...sobre, dominio: sobre.dominio });
    if (clave === null) continue;
    const previa = clavesPorDominio.get(clave.dominio);
    clavesPorDominio.set(
      clave.dominio,
      previa === undefined ? clave : conAnteriores(clave, [previa]),
    );
  }

  return { derivadas, envoltoriosAnteriores: envoltorios.slice(1), clavesPorDominio };
}

/**
 * ¿La clave maestra corresponde a esta cuenta?
 *
 * Si había sobres y ninguno abrió, no corresponde. Sin sobres no se puede
 * afirmar nada, y una cuenta recién creada está en ese caso.
 */
function abreAlgo(sobres: readonly SobreClavePersistido[], llavero: Llavero): boolean {
  return sobres.length === 0 || llavero.clavesPorDominio.size > 0;
}

/**
 * Prepara las claves de una cuenta nueva y las cierra con su contraseña.
 *
 * Quien llama tiene que subir lo que devuelve. Mientras no lo haga, la cuenta
 * solo se puede abrir en este teléfono.
 */
export async function inicializarCuenta(opciones: {
  readonly usuarioId: string;
  readonly llave: LlaveDeSobre;
}): Promise<MaterialCuentaNueva> {
  const { usuarioId, llave } = opciones;
  const claveMaestra = generarClaveMaestra();
  const derivadas = derivarClaves(claveMaestra);
  const sobresClaves = DOMINIOS_CIFRADO.map((dominio) =>
    persistirSobre(derivadas, crearClaveContenido(dominio)),
  );
  const sobreRecuperacion = crearSobreRecuperacion({ usuarioId, claveMaestra, llave });

  await guardarClaveMaestra({ usuarioId, claveMaestraBase64: aBase64(claveMaestra) });
  sesion = {
    usuarioId,
    claveMaestra,
    sobres: sobresClaves,
    ...abrirLlavero(claveMaestra, sobresClaves),
  };

  return { sobreRecuperacion, sobresClaves };
}

/**
 * Desbloquea la sesión con la clave que ya está en este dispositivo.
 *
 * Devuelve `false` cuando este dispositivo no puede abrir el contenido de
 * este usuario, que es el caso de una instalación nueva y también el de un
 * dispositivo que guarda la clave de **otra** cuenta. En ambos hay que abrir
 * con la contraseña.
 *
 * La comprobación del usuario no es una formalidad. Sin ella, quien entrara
 * en un dispositivo donde otra persona dejó su sesión abierta cifraría su
 * contenido con las claves de esa otra persona, y ese contenido sería
 * ilegible al abrir la cuenta en cualquier otro sitio.
 */
export async function desbloquear(
  usuarioId: string,
  sobresClaves: readonly SobreClavePersistido[],
): Promise<boolean> {
  if (sesion !== null) {
    if (sesion.usuarioId === usuarioId) {
      return true;
    }
    // Cambio de cuenta: el material de la anterior se descarta de memoria.
    bloquear();
  }

  const guardada = await leerClaveMaestra(usuarioId);
  if (guardada === null) {
    return false;
  }

  const claveMaestra = desdeBase64(guardada);
  const llavero = abrirLlavero(claveMaestra, sobresClaves);
  if (!abreAlgo(sobresClaves, llavero)) {
    // La clave guardada no abre nada de esta cuenta: el dispositivo quedó en
    // un estado incoherente. La contraseña lo arregla, y es mejor camino que
    // dejar a la persona con un error del que no puede salir.
    limpiar(claveMaestra);
    return false;
  }

  sesion = { usuarioId, claveMaestra, sobres: sobresClaves, ...llavero };
  return true;
}

/**
 * ¿Abre este teléfono todo lo que está en uso?
 *
 * `desbloquear` se conforma con que algo se abra. Cuando no se va a pedir la contraseña no
 * basta: si alguien empezó de nuevo en otro sitio, lo que se escriba allí va con una clave
 * que aquí no está, y solo la contraseña la trae.
 *
 * De cada dominio se mira el último, que es con el que se escribe. Los de antes pueden ser
 * de un alta que se cortó, y esos no los abre nadie.
 */
export function abreLoVigente(sobres: readonly SobreClavePersistido[]): boolean {
  const { clavesPorDominio } = exigirSesion();
  const enUso = new Map<DominioCifrado, string>();
  for (const { dominio, keyId } of sobres) {
    if (dominio !== MAESTRA_ANTERIOR) enUso.set(dominio, keyId);
  }
  // Sin ninguno no hay nada que demuestre que la clave de aquí sea la de la cuenta.
  return (
    enUso.size > 0 &&
    [...enUso].every(([dominio, keyId]) => clavesPorDominio.get(dominio)?.keyId === keyId)
  );
}

/**
 * Claves de dominio que esta cuenta todavía no tiene.
 *
 * QFaith añade módulos con el tiempo, y cada módulo nuevo trae su dominio de
 * cifrado. Una cuenta creada antes tiene sobres para los dominios que existían
 * entonces y para ninguno más, así que al abrir el módulo nuevo se encontraría
 * con que su clave no está y no podría escribir nada.
 *
 * Esto lo resuelve donde toca —**en el dispositivo, con la clave maestra que
 * ya está ahí**— en lugar de en una migración del servidor, que no podría:
 * envolver una clave requiere la clave de envoltorio, y esa no sale nunca del
 * teléfono.
 *
 * Las claves que faltan se crean nuevas. No se derivan de la maestra a
 * propósito: si un día hace falta rotar la clave de un dominio, una clave
 * derivada obligaría a rotar la maestra con ella.
 *
 * **Las devuelve sin ponerlas en uso.** Quien llama las sube y, solo cuando el
 * servidor las tiene, las incorpora con `incorporarSobres`. Usarlas antes es
 * escribir con una clave que puede no existir mañana: lo escrito quedaría
 * ilegible para siempre, también para su dueño.
 */
export function crearClavesQueFaltan(): readonly SobreClavePersistido[] {
  const actual = exigirSesion();
  const faltan = DOMINIOS_CIFRADO.filter((dominio) => !actual.clavesPorDominio.has(dominio));
  return faltan.map((dominio) => persistirSobre(actual.derivadas, crearClaveContenido(dominio)));
}

/**
 * Añade a la sesión abierta las claves que todavía no tenía.
 *
 * Son las que acaba de crear `crearClavesQueFaltan`, o las que trae el servidor
 * cuando la sesión se abrió con la copia de este teléfono y otro dispositivo ya
 * había estrenado un módulo o recuperado lo de antes.
 *
 * La que está en uso **no se cambia**: las que lleguen del mismo dominio quedan
 * para leer. Dos teléfonos que escriban con claves distintas se leen igual.
 */
export function incorporarSobres(sobres: readonly SobreClavePersistido[]): void {
  const actual = exigirSesion();
  const conocidos = new Set(actual.sobres.map((sobre) => sobre.keyId));
  const nuevos = sobres.filter((sobre) => !conocidos.has(sobre.keyId));
  if (nuevos.length === 0) return;

  const todos = [...actual.sobres, ...nuevos];
  const llavero = abrirLlavero(actual.claveMaestra, todos);
  for (const [dominio, clave] of llavero.clavesPorDominio) {
    const enUso = actual.clavesPorDominio.get(dominio);
    if (enUso !== undefined) {
      llavero.clavesPorDominio.set(dominio, conAnteriores(enUso, [clave]));
    }
  }
  sesion = {
    ...actual,
    sobres: todos,
    envoltoriosAnteriores: llavero.envoltoriosAnteriores,
    clavesPorDominio: llavero.clavesPorDominio,
  };
}

/**
 * Abre la cuenta con la contraseña en un teléfono que no tiene su clave.
 *
 * Es el único camino por el que la clave maestra puede llegar a otro
 * dispositivo sin pasar en claro por el servidor. Devuelve `false` si el sobre
 * no se cerró con esta contraseña; entonces no se toca nada.
 */
export async function abrirConContrasena(parametros: {
  readonly usuarioId: string;
  readonly llave: LlaveDeSobre;
  readonly sobreRecuperacion: SobreRecuperacion;
  readonly sobresClaves: readonly SobreClavePersistido[];
}): Promise<boolean> {
  const { usuarioId, llave, sobreRecuperacion, sobresClaves } = parametros;
  const claveMaestra = abrirSobreRecuperacion({ usuarioId, sobre: sobreRecuperacion, llave });
  if (claveMaestra === null) return false;

  const llavero = abrirLlavero(claveMaestra, sobresClaves);
  if (!abreAlgo(sobresClaves, llavero)) {
    limpiar(claveMaestra);
    return false;
  }

  await guardarClaveMaestra({ usuarioId, claveMaestraBase64: aBase64(claveMaestra) });
  bloquear();
  sesion = { usuarioId, claveMaestra, sobres: sobresClaves, ...llavero };
  return true;
}

/** ¿Se cerró con esta contraseña? Solo mira: no abre ni guarda nada. */
export function seCerroCon(parametros: {
  readonly usuarioId: string;
  readonly llave: LlaveDeSobre;
  readonly sobre: SobreRecuperacion;
}): boolean {
  const dentro = abrirSobreRecuperacion(parametros);
  if (dentro === null) return false;
  limpiar(dentro);
  return true;
}

/**
 * Qué hay en el sobre del servidor, comparado con lo que hay abierto aquí.
 *
 * - `estaClave`: todo al día.
 * - `cerradoConOtra`: se cambió la contraseña y el sobre sigue con la de antes.
 * - `otraClave`: alguien empezó de nuevo desde otro teléfono. La clave de la
 *   cuenta ya no es la de aquí.
 */
export function compararConSobre(
  llave: LlaveDeSobre,
  sobre: SobreRecuperacion,
): 'estaClave' | 'cerradoConOtra' | 'otraClave' {
  const actual = exigirSesion();
  const dentro = abrirSobreRecuperacion({ usuarioId: actual.usuarioId, sobre, llave });
  if (dentro === null) return 'cerradoConOtra';
  const esEsta = aBase64(dentro) === aBase64(actual.claveMaestra);
  limpiar(dentro);
  return esEsta ? 'estaClave' : 'otraClave';
}

/** Vuelve a cerrar la clave de este teléfono, ahora con esta contraseña. */
export function cerrarConContrasena(llave: LlaveDeSobre): SobreRecuperacion {
  const { usuarioId, claveMaestra } = exigirSesion();
  return crearSobreRecuperacion({ usuarioId, claveMaestra, llave });
}

/**
 * Cierra la clave de este teléfono con la que ahora tiene la cuenta.
 *
 * Es para el caso `otraClave`. Con este sobre en el servidor, lo que se escribió
 * antes de empezar de nuevo se vuelve a leer en todos los teléfonos. Hay que
 * subirlo **antes** de abrir con la otra: esta puede ser la última copia.
 */
export function conservarClaveAnterior(parametros: {
  readonly llave: LlaveDeSobre;
  readonly sobreRecuperacion: SobreRecuperacion;
}): SobreClavePersistido {
  const actual = exigirSesion();
  const deLaCuenta = abrirSobreRecuperacion({
    usuarioId: actual.usuarioId,
    sobre: parametros.sobreRecuperacion,
    llave: parametros.llave,
  });
  if (deLaCuenta === null) {
    throw errorClaves('SOBRE_NO_ABRE', 'errores.cifrado.envoltorioInvalido');
  }
  const sobre = persistirSobre(derivarClaves(deLaCuenta), {
    keyId: generarUuid(),
    dominio: MAESTRA_ANTERIOR,
    material: actual.claveMaestra,
  });
  limpiar(deLaCuenta);
  return sobre;
}

/**
 * Borra las claves de memoria, pero deja preparada la reapertura.
 *
 * Es el bloqueo por inactividad: la persona sigue teniendo su sesión y solo
 * tiene que volver a identificarse.
 */
export function bloquearTemporalmente(): void {
  if (sesion === null) {
    return;
  }
  const { usuarioId, sobres } = sesion;
  bloquear();
  sobresParaReabrir = { usuarioId, sobres };
}

/**
 * Vuelve a abrir lo que cerró `bloquearTemporalmente`, sin conexión.
 *
 * **No identifica a nadie**: quien llama tiene que haberlo hecho antes.
 * Devuelve `false` si no hay nada que reabrir para esta cuenta, y entonces el
 * camino es el del arranque.
 */
export async function reabrir(usuarioId: string): Promise<boolean> {
  if (sobresParaReabrir?.usuarioId !== usuarioId) {
    return false;
  }
  const abierta = await desbloquear(usuarioId, sobresParaReabrir.sobres);
  if (abierta) {
    sobresParaReabrir = null;
  }
  return abierta;
}

/** Cierra la sesión y borra el material de memoria. */
export function bloquear(): void {
  sobresParaReabrir = null;
  if (sesion === null) {
    return;
  }
  limpiar(sesion.claveMaestra);
  limpiar(sesion.derivadas.claveEnvoltorio);
  limpiar(sesion.derivadas.claveHash);
  limpiar(sesion.derivadas.claveBaseLocal);
  sesion.envoltoriosAnteriores.forEach(limpiar);
  sesion.clavesPorDominio.forEach((clave) => {
    limpiar(clave.material);
    clave.anteriores?.forEach((anterior) => limpiar(anterior.material));
  });
  sesion.clavesPorDominio.clear();
  sesion = null;
}

/** Borra de este dispositivo la clave de esta persona. */
export async function olvidarDispositivo(usuarioId: string): Promise<void> {
  bloquear();
  await borrarClaveMaestra(usuarioId);
}

export function estaDesbloqueada(): boolean {
  return sesion !== null;
}

function exigirSesion(): SesionClaves {
  if (sesion === null) {
    throw errorClaves('SESION_BLOQUEADA', 'errores.cifrado.claveNoCorresponde');
  }
  return sesion;
}

export function clavesDerivadas(): ClavesDerivadas {
  return exigirSesion().derivadas;
}

/**
 * El par con el que otras personas le sellan algo a esta, y con el que lo abre.
 *
 * Se deriva cada vez en lugar de guardarse: así bloquear no tiene otra clave que
 * borrar. Quien la pide la limpia al terminar.
 */
export function parDeCompartir(): ParDeClavesComparticion {
  return derivarParDeCompartir(exigirSesion().claveMaestra);
}

/** Las de antes, para abrir los archivos que se envolvieron con ellas. */
export function envoltoriosAnteriores(): readonly Uint8Array[] {
  return exigirSesion().envoltoriosAnteriores;
}

export function claveDeDominio(dominio: DominioCifrado): ClaveContenido {
  const clave = exigirSesion().clavesPorDominio.get(dominio);
  if (clave === undefined) {
    throw errorClaves('CLAVE_DOMINIO_AUSENTE', 'errores.cifrado.envoltorioInvalido');
  }
  return clave;
}

/**
 * Rota la clave de un dominio.
 *
 * La clave anterior sigue envuelta y disponible, así que los registros ya
 * escritos se siguen leyendo; los nuevos usan la clave nueva.
 */
export function rotarClaveDeDominio(dominio: DominioCifrado): SobreClavePersistido {
  const actual = exigirSesion();
  const nueva = crearClaveContenido(dominio);
  const previa = actual.clavesPorDominio.get(dominio);
  const sobre = persistirSobre(actual.derivadas, nueva);
  actual.clavesPorDominio.set(dominio, conAnteriores(nueva, previa === undefined ? [] : [previa]));
  sesion = { ...actual, sobres: [...actual.sobres, sobre] };
  return sobre;
}

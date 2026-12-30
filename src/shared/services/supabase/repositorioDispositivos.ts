// Registro del dispositivo.
//
// Cada cambio que se sincroniza queda atribuido a un dispositivo, y la
// columna que lo guarda es una clave ajena a `devices`. Un identificador
// inventado por el cliente no vale: el servidor lo rechaza. Así que antes de
// sincronizar por primera vez hay que dar de alta el dispositivo y quedarse
// con el UUID que asigna el servidor.
//
// Esto no es burocracia: es lo que permite al usuario ver qué dispositivos
// tienen acceso a su cuenta y revocar uno perdido (Documento 5). Aquí solo se
// guarda lo imprescindible para reconocerlo. **Nunca identificadores
// publicitarios ni nada que sirva para rastrear a la persona.**
import * as AlmacenSeguro from 'expo-secure-store';

import { esErrorApp } from '@shared/errores/erroresApp';
import { crearTurno } from '@shared/services/concurrencia/turno';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';

import type { ClienteRest } from './rest';

const IDENTIFICADOR_INSTALACION = 'qfaith.identificador_dispositivo';
/** Dónde espera el identificador mientras se vuelve a guardar. */
const EN_TRASLADO = `${IDENTIFICADOR_INSTALACION}.traslado`;
/** Que el identificador ya está guardado de forma que no sale de este teléfono. */
const SOLO_AQUI = `${IDENTIFICADOR_INSTALACION}.solo_aqui`;

/**
 * Como la clave maestra: no viaja en la copia de seguridad del teléfono.
 *
 * Si viajara, el teléfono nuevo diría ser el viejo. Para el servidor serían el mismo: lo
 * que se escribiera en uno pisaría lo del otro sin avisar, y retirar el perdido retiraría
 * también el que se tiene en la mano.
 */
const OPCIONES = {
  keychainAccessible: AlmacenSeguro.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
} as const;

export type Plataforma = 'ios' | 'android' | 'web';

/** Con esto contesta el servidor, a lo que sea, a un dispositivo retirado (0024). */
const CODIGO_RETIRADO = 'PT401';

interface FilaDispositivo {
  readonly id: string;
  readonly status?: string;
}

export interface DispositivoAnunciado {
  readonly id: string;
  /** Alguien le retiró el acceso desde otro. */
  readonly retirado: boolean;
}

const leer = (clave: string) => AlmacenSeguro.getItemAsync(clave, OPCIONES);
const guardar = (clave: string, valor: string) =>
  AlmacenSeguro.setItemAsync(clave, valor, OPCIONES);
const borrar = (clave: string) => AlmacenSeguro.deleteItemAsync(clave, OPCIONES);

// Dos a la vez podrían generar uno cada una, o leerlo mientras se vuelve a guardar.
const enTurno = crearTurno();

/**
 * Identificador estable de este teléfono.
 *
 * Se genera al azar la primera vez y se guarda en el almacén seguro. No procede de ningún
 * identificador del sistema operativo ni se lleva a otro teléfono. En un iPhone sobrevive a
 * desinstalar la aplicación, como todo lo que hay en su almacén; en Android, no.
 */
export function identificadorDeInstalacion(): Promise<string> {
  return enTurno(async () => {
    const guardado = await leer(IDENTIFICADOR_INSTALACION);
    if (guardado !== null && (await leer(SOLO_AQUI)) !== null) return guardado;

    const conocido = guardado ?? (await leer(EN_TRASLADO));
    if (conocido === null) {
      const nuevo = generarUuid();
      await guardar(IDENTIFICADOR_INSTALACION, nuevo);
      await guardar(SOLO_AQUI, 'si');
      return nuevo;
    }
    await dejarSoloAqui(conocido);
    return conocido;
  });
}

/**
 * Vuelve a guardar el que dejó una versión anterior, para que deje de viajar.
 *
 * En iOS, escribir encima cambia el valor pero no con qué protección está: hay que borrarlo
 * y crearlo otra vez. Se cambia la protección y **no el identificador**: con uno nuevo, el
 * teléfono aparecería dos veces en la lista y retirar el de antes no serviría de nada.
 *
 * Antes de borrarlo queda guardado aparte, así que se corte donde se corte hay al menos uno,
 * y la siguiente vez se termina. La señal de que está hecho se pone al final.
 */
async function dejarSoloAqui(identificador: string): Promise<void> {
  await guardar(EN_TRASLADO, identificador);
  await borrar(IDENTIFICADOR_INSTALACION);
  await guardar(IDENTIFICADOR_INSTALACION, identificador);
  await guardar(SOLO_AQUI, 'si');
  await borrar(EN_TRASLADO);
}

/**
 * Deja de ser el dispositivo que era.
 *
 * Retirar uno no tiene vuelta atrás. Quien vuelve a entrar en él con la
 * contraseña estrena otro, y el retirado se queda en la lista como lo que fue.
 */
export function olvidarIdentificador(): Promise<void> {
  return enTurno(async () => {
    // El de aparte primero: si quedara, volvería a ser el de siempre.
    await borrar(EN_TRASLADO);
    await borrar(IDENTIFICADOR_INSTALACION);
    await borrar(SOLO_AQUI);
  });
}

/** ¿Falló porque a este dispositivo le han retirado el acceso? */
export function esPorEstarRetirado(causa: unknown): boolean {
  return esErrorApp(causa) && causa.contexto.codigoPostgrest === CODIGO_RETIRADO;
}

/**
 * Da de alta el dispositivo si hace falta y devuelve su UUID.
 *
 * Es idempotente: la tabla tiene una restricción única por
 * (usuario, identificador público), así que repetirlo no crea duplicados
 * aunque la respuesta anterior se perdiera.
 */
export async function asegurarDispositivo(parametros: {
  readonly rest: ClienteRest;
  readonly usuarioId: string;
  readonly identificadorPublico: string;
  readonly plataforma: Plataforma;
  readonly nombre?: string;
}): Promise<DispositivoAnunciado> {
  const respuesta = await parametros.rest.peticion<FilaDispositivo>({
    metodo: 'POST',
    ruta: '/devices?on_conflict=user_id,device_public_id&select=id,status',
    cuerpo: {
      user_id: parametros.usuarioId,
      device_public_id: parametros.identificadorPublico,
      platform: parametros.plataforma,
      ...(parametros.nombre === undefined ? {} : { device_name: parametros.nombre }),
      last_seen_at: new Date().toISOString(),
    },
    prefer: 'resolution=merge-duplicates,return=representation',
  });

  if (respuesta.estado >= 400) {
    throw parametros.rest.comoError(respuesta, 'registrar:devices');
  }

  const fila = respuesta.filas[0];
  if (fila === undefined) {
    throw parametros.rest.comoError(
      { estado: respuesta.estado, filas: [], codigo: 'SIN_FILA' },
      'registrar:devices',
    );
  }
  return { id: fila.id, retirado: fila.status === 'revoked' };
}

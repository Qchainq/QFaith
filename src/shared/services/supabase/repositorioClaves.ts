// Sobres de claves y configuración de recuperación.
//
// Lo que se sube aquí es lo que permite recuperar la cuenta en un dispositivo
// nuevo, y **nada de ello es abrible por el servidor**: las claves de
// contenido viajan envueltas con una clave derivada de la maestra, y la
// maestra viaja envuelta con una llave derivada de la contraseña, que tampoco
// se le da al servidor (ver `contrasena.ts`). Sin ella, todo esto es ruido.
//
// El envoltorio se guarda como un objeto compacto dentro de `encrypted_key`
// en lugar de repartirse en columnas nuevas. Tiene dos motivos: el nonce
// pertenece al criptograma y separarlos solo invita a desparejarlos, y el
// dominio (diario, oración, memorial…) revelaría al servidor qué módulos usa
// la persona si fuera una columna indexable. Dentro de un campo de texto que
// nadie consulta, no se puede filtrar por él.
import {
  DOMINIOS_CIFRADO,
  MAESTRA_ANTERIOR,
  type DominioEnvuelto,
  type ParametrosKdf,
  type SobreRecuperacion,
} from '@shared/services/crypto/tipos';
import type { SobreClavePersistido } from '@shared/services/keys/servicioClaves';

import type { ClienteRest } from './rest';

/** Forma del objeto que va dentro de `encrypted_key`. Claves cortas: se repite. */
interface EnvoltorioSerializado {
  readonly d: string;
  readonly n: string;
  readonly k: string;
}

interface FilaSobreClave {
  readonly key_id: string;
  readonly encrypted_key: string;
  readonly encryption_method: string;
  readonly key_version: number;
}

interface FilaRecuperacion {
  readonly encrypted_recovery_envelope: string;
  readonly recovery_nonce: string;
  readonly kdf_algorithm: string;
  readonly kdf_parameters: Omit<ParametrosKdf, 'algoritmo'>;
  readonly recovery_version: number;
}

export interface MaterialRemoto {
  readonly sobresClaves: readonly SobreClavePersistido[];
  /**
   * `null` es una cuenta por estrenar: existe, pero sus claves nunca llegaron a
   * subir del todo. Como el sobre de recuperación es lo último que se sube y
   * nadie entra antes de que esté, ahí no puede haber nada escrito.
   */
  readonly sobreRecuperacion: SobreRecuperacion | null;
}

function serializar(sobre: SobreClavePersistido): string {
  const envoltorio: EnvoltorioSerializado = {
    d: sobre.dominio,
    n: sobre.nonceBase64,
    k: sobre.envoltorioBase64,
  };
  return JSON.stringify(envoltorio);
}

/** Un tipo desconocido no abriría nada: forma parte de lo que se autentica. */
const esDominio = (valor: string): valor is DominioEnvuelto =>
  valor === MAESTRA_ANTERIOR || (DOMINIOS_CIFRADO as readonly string[]).includes(valor);

function deserializar(fila: FilaSobreClave): SobreClavePersistido | null {
  let envoltorio: EnvoltorioSerializado;
  try {
    envoltorio = JSON.parse(fila.encrypted_key) as EnvoltorioSerializado;
  } catch {
    // Una fila ilegible no debe tumbar la restauración entera: puede venir de
    // una versión anterior o estar dañada. Se descarta y el resto sigue.
    return null;
  }
  if (typeof envoltorio.d !== 'string' || typeof envoltorio.n !== 'string') {
    return null;
  }
  if (!esDominio(envoltorio.d)) {
    return null;
  }
  return {
    keyId: fila.key_id,
    dominio: envoltorio.d,
    envoltorioBase64: envoltorio.k,
    nonceBase64: envoltorio.n,
    keyType: envoltorio.d === MAESTRA_ANTERIOR ? 'maestra_envuelta' : 'contenido',
    encryptionMethod: 'xchacha20poly1305',
    keyVersion: fila.key_version,
  };
}

/**
 * Sube sobres de clave.
 *
 * Inserta sin más. Solo se le pasan sobres que el servidor no tiene, porque
 * antes se descarga lo que hay, así que un reintento no duplica nada. Pedía
 * resolver conflictos por `user_id,key_id`, que no es ninguna restricción de
 * la tabla, y Postgres rechazaba la petición **siempre**.
 */
export async function subirSobresDeClave(parametros: {
  readonly rest: ClienteRest;
  readonly usuarioId: string;
  readonly sobresClaves: readonly SobreClavePersistido[];
}): Promise<void> {
  if (parametros.sobresClaves.length === 0) return;

  const respuesta = await parametros.rest.peticion({
    metodo: 'POST',
    ruta: '/user_key_envelopes',
    cuerpo: parametros.sobresClaves.map((sobre) => ({
      user_id: parametros.usuarioId,
      key_id: sobre.keyId,
      key_type: sobre.keyType,
      encrypted_key: serializar(sobre),
      encryption_method: sobre.encryptionMethod,
      key_version: sobre.keyVersion,
    })),
  });
  if (respuesta.estado >= 400) {
    throw parametros.rest.comoError(respuesta, 'subir:user_key_envelopes');
  }
}

/**
 * Sube la clave maestra cerrada con la contraseña.
 *
 * Sin `sustituye`, encontrarse una es un error y no se toca: es la de otro
 * teléfono que se adelantó, y pisarla dejaría cerrado lo que ya tenga escrito.
 */
export async function subirSobreRecuperacion(parametros: {
  readonly rest: ClienteRest;
  readonly usuarioId: string;
  readonly sobreRecuperacion: SobreRecuperacion;
  readonly sustituye: boolean;
}): Promise<void> {
  const { envoltorioBase64, nonceBase64, parametrosKdf, version } = parametros.sobreRecuperacion;
  const respuesta = await parametros.rest.peticion({
    metodo: 'POST',
    ruta: '/recovery_configurations' + (parametros.sustituye ? '?on_conflict=user_id' : ''),
    cuerpo: {
      user_id: parametros.usuarioId,
      recovery_method: 'contrasena',
      encrypted_recovery_envelope: envoltorioBase64,
      recovery_nonce: nonceBase64,
      kdf_algorithm: parametrosKdf.algoritmo,
      // El servidor comprueba que no bajen del mínimo de OWASP. Un cliente
      // manipulado no puede debilitar el sobre de nadie.
      kdf_parameters: {
        memoriaKiB: parametrosKdf.memoriaKiB,
        iteraciones: parametrosKdf.iteraciones,
        paralelismo: parametrosKdf.paralelismo,
        salBase64: parametrosKdf.salBase64,
      },
      recovery_version: version,
    },
    ...(parametros.sustituye ? { prefer: 'resolution=merge-duplicates' } : {}),
  });
  if (respuesta.estado >= 400) {
    throw parametros.rest.comoError(respuesta, 'subir:recovery_configurations');
  }
}

/**
 * Descarga el material de la cuenta.
 *
 * Es lo primero que hace un dispositivo nuevo: sin los sobres no puede
 * desenvolver ninguna clave de contenido, y sin el de recuperación la
 * contraseña no abre nada.
 */
export async function descargarMaterialCuenta(parametros: {
  readonly rest: ClienteRest;
}): Promise<MaterialRemoto> {
  const [sobres, recuperacion] = await Promise.all([
    parametros.rest.peticion<FilaSobreClave>({
      metodo: 'GET',
      ruta:
        '/user_key_envelopes?key_type=in.(contenido,maestra_envuelta)' +
        '&select=key_id,encrypted_key,encryption_method,key_version&order=created_at.asc',
    }),
    parametros.rest.peticion<FilaRecuperacion>({
      metodo: 'GET',
      ruta:
        '/recovery_configurations?select=encrypted_recovery_envelope,recovery_nonce,' +
        'kdf_algorithm,kdf_parameters,recovery_version',
    }),
  ]);

  if (sobres.estado >= 400) {
    throw parametros.rest.comoError(sobres, 'descargar:user_key_envelopes');
  }
  if (recuperacion.estado >= 400) {
    throw parametros.rest.comoError(recuperacion, 'descargar:recovery_configurations');
  }

  // Un alta reintentada pudo dejar dos filas con la misma clave. Se queda la
  // primera: son idénticas, y desenvolver la misma clave dos veces solo
  // duplicaría trabajo.
  const porClave = new Map<string, SobreClavePersistido>();
  for (const fila of sobres.filas) {
    const sobre = deserializar(fila);
    if (sobre !== null && !porClave.has(sobre.keyId)) {
      porClave.set(sobre.keyId, sobre);
    }
  }

  const fila = recuperacion.filas[0];
  return {
    sobresClaves: [...porClave.values()],
    sobreRecuperacion:
      fila === undefined
        ? null
        : {
            envoltorioBase64: fila.encrypted_recovery_envelope,
            nonceBase64: fila.recovery_nonce,
            parametrosKdf: {
              algoritmo: 'argon2id',
              memoriaKiB: fila.kdf_parameters.memoriaKiB,
              iteraciones: fila.kdf_parameters.iteraciones,
              paralelismo: fila.kdf_parameters.paralelismo,
              salBase64: fila.kdf_parameters.salBase64,
            },
            version: fila.recovery_version,
          },
  };
}

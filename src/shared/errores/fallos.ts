// Qué se le dice a la persona cuando algo no sale.
//
// Que una acción falle callada es peor que el fallo: se da por hecha. Todo lo que
// se pulsa pasa por `useIntento` (formularios) o por `falloDeLoUltimo` (lo que
// lleva React Query), y lo que se lee, por `cargaFallida`. Devuelven claves de
// i18n; el detalle técnico no se enseña nunca.
import { useCallback, useRef, useState } from 'react';

import { esErrorApp } from './erroresApp';

/**
 * Clave de i18n de un fallo. `respaldo` es para los que no traen la suya, y `sinRed` para
 * cuando hay algo mejor que decir de lo que falta sin conexión.
 */
export function mensajeDeFallo(
  causa: unknown,
  respaldo = 'errores.generico',
  sinRed = 'errores.cuenta.sinConexion',
): string {
  if (!esErrorApp(causa)) return respaldo;
  // Lo que se guarda en el teléfono no falla por la red. Si una acción ha fallado
  // por ella es que la necesita, y no se puede decir «lo sincronizaremos después».
  return causa.categoria === 'conectividad' ? sinRed : causa.claveMensaje;
}

/** Lo que hace falta de una mutación de React Query. */
export interface AccionIntentada {
  readonly isError: boolean;
  readonly error: unknown;
  readonly submittedAt: number;
}

/**
 * El fallo de lo último que se ha intentado en una pantalla, si falló.
 *
 * Solo lo último: el aviso de algo que ya se ha resuelto por otro lado, o que se
 * dejó atrás para hacer otra cosa, confunde.
 */
export function falloDeLoUltimo(
  ...acciones: readonly (readonly [accion: AccionIntentada, respaldo: string])[]
): string | null {
  const [ultima, respaldo] = acciones.reduce((antes, esta) =>
    esta[0].submittedAt > antes[0].submittedAt ? esta : antes,
  );
  return ultima.isError ? mensajeDeFallo(ultima.error, respaldo) : null;
}

/** Lo que hace falta de una consulta de React Query. */
export interface ConsultaIntentada {
  readonly isLoadingError: boolean;
  readonly error: unknown;
  readonly refetch: () => unknown;
}

export interface CargaFallida {
  /** Clave de i18n. */
  readonly error: string;
  readonly alReintentar: () => void;
}

/**
 * Lo que no se ha podido traer, y cómo volver a pedirlo.
 *
 * Solo cuenta lo que no se tiene: si ya había algo y falla al refrescarse, se
 * sigue enseñando lo que había.
 */
export function cargaFallida(...consultas: readonly ConsultaIntentada[]): CargaFallida | null {
  const rotas = consultas.filter((consulta) => consulta.isLoadingError);
  const [primera] = rotas;
  if (primera === undefined) return null;
  return {
    error: mensajeDeFallo(primera.error, 'errores.cargar'),
    alReintentar: () => {
      for (const consulta of rotas) void consulta.refetch();
    },
  };
}

/** Lo que hace falta de una consulta que llega por páginas. */
export interface ConsultaPorPaginas {
  readonly isFetchNextPageError: boolean;
  readonly error: unknown;
  readonly fetchNextPage: () => unknown;
}

/** La página siguiente, que no ha llegado. Lo de antes se sigue viendo. */
export function masSinTraer(consulta: ConsultaPorPaginas): CargaFallida | null {
  if (!consulta.isFetchNextPageError) return null;
  return {
    error: mensajeDeFallo(consulta.error, 'errores.cargar'),
    alReintentar: () => void consulta.fetchNextPage(),
  };
}

export interface Intento {
  /** Clave de i18n de lo que falló la última vez. */
  readonly error: string | null;
  /** Desde que se pulsa hasta que está hecho del todo, permisos incluidos. */
  readonly enMarcha: boolean;
  /**
   * Hace algo que puede fallar. Devuelve si salió bien; nunca lanza.
   *
   * De una en una: lo que se pulse antes de terminar no se hace. Dos toques seguidos en
   * «Guardar» guardarían dos veces lo mismo.
   */
  readonly intentar: (accion: () => Promise<unknown>, respaldo: string) => Promise<boolean>;
}

/** El último fallo. `con` es lo que había escrito al enseñarlo, si se arregla escribiendo. */
interface Fallo {
  readonly clave: string;
  readonly seCorrige: boolean;
  readonly con?: { readonly valores: unknown };
}

/**
 * `valores` es lo escrito en el formulario: «Falta el título» se va al ponerlo, sin esperar a que
 * se vuelva a pulsar Guardar. Lo que no depende de lo escrito se queda hasta el siguiente intento.
 */
export function useIntento(valores?: object): Intento {
  const [fallo, setFallo] = useState<Fallo | null>(null);
  const [enMarcha, setEnMarcha] = useState(false);
  // Se apunta al enseñarlo y no al fallar: guardar puede cambiar lo escrito, al juntarlo con lo
  // que llegó de otro teléfono, y entonces el aviso no llegaría a verse.
  if (fallo?.seCorrige === true && fallo.con === undefined)
    setFallo({ ...fallo, con: { valores } });
  const corregido = fallo?.con !== undefined && fallo.con.valores !== valores;
  // El segundo toque puede llegar antes de que el botón se pinte apagado.
  const ocupado = useRef(false);
  const intentar = useCallback<Intento['intentar']>(async (accion, respaldo) => {
    if (ocupado.current) return false;
    ocupado.current = true;
    setEnMarcha(true);
    setFallo(null);
    try {
      await accion();
      return true;
    } catch (causa) {
      setFallo({
        clave: mensajeDeFallo(causa, respaldo),
        seCorrige: esErrorApp(causa) && causa.categoria === 'validacion',
      });
      return false;
    } finally {
      ocupado.current = false;
      setEnMarcha(false);
    }
  }, []);
  return { error: fallo === null || corregido ? null : fallo.clave, enMarcha, intentar };
}

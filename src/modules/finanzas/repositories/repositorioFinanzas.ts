// Dónde se guardan las finanzas.
import { retirarAdjuntosDe } from '@modules/archivos/use-cases/adjuntosDe';
import { leerMarca } from '@shared/database/lecturaVigente';
import type { ConMarca } from '@shared/database/tipos';
import { crearTurno } from '@shared/services/concurrencia/turno';
import {
  crearRepositorioCifrado,
  type DependenciasDeSesion,
  type Guardado,
} from '@shared/services/contenido/repositorioCifrado';
import { generarUuidConClave } from '@shared/services/crypto/aleatoriedad';

import {
  AJUSTES_DE_SERIE,
  esquemaFinanzas,
  type Ajustes,
  type ContenidoFinanzas,
} from '../models/finanzas';

export const TIPO_FINANZAS = 'finance_records';

// Leer, cambiar y volver a guardar, de una en una: dos toques seguidos leerían lo mismo, y el
// segundo se llevaría por delante lo del primero.
const enTurno = crearTurno();

/** Lo que solo puede haber uno en todos los teléfonos. */
export type Unico =
  | { readonly de: 'ajustes' }
  /** El de un mes, `AAAA-MM`. */
  | { readonly de: 'presupuesto'; readonly espacio: string; readonly mes: string }
  /** El movimiento de una vez de un pago fijo: en dos teléfonos no se paga dos veces. */
  | { readonly de: 'vez'; readonly fijoId: string; readonly dia: string };

function nombreDe(cual: Unico): string {
  switch (cual.de) {
    case 'ajustes':
      return 'ajustes';
    case 'presupuesto':
      return `presupuesto/${cual.espacio}/${cual.mes}`;
    case 'vez':
      return `vez/${cual.fijoId}/${cual.dia}`;
  }
}

export function crearRepositorioFinanzas(dependencias: DependenciasDeSesion) {
  const cifrado = crearRepositorioCifrado<ContenidoFinanzas>({
    ...dependencias,
    tipo: TIPO_FINANZAS,
    esquema: esquemaFinanzas,
  });

  /**
   * El mismo en todos los teléfonos. Con la clave: de un mes se podría adivinar, y diría quién
   * hace presupuesto y quién no.
   */
  const idDe = (cual: Unico): string =>
    generarUuidConClave(dependencias.claveHash(), `finanzas/${nombreDe(cual)}`);

  /**
   * Cambia algo partiendo de lo que haya ahora, o de `siNoHay`. Sin él, lo que ya no está no se
   * toca y se devuelve `null`. Lanza si lo que hay no se puede abrir. Pide turno: no se puede
   * llamar desde dentro de otro.
   *
   * Con `marca`, de lo que se leyó al abrir el formulario.
   */
  function cambiar<C extends ContenidoFinanzas>(
    id: string,
    clase: C['clase'],
    cambio: (lo: C) => C,
    { siNoHay, marca }: { readonly siNoHay?: C } & Partial<ConMarca> = {},
  ): Promise<Guardado<C> | null> {
    return enTurno(async () => {
      // La marca antes: si algo cambia entre las dos lecturas, sobra una pregunta.
      const deAntes = marca ?? (await leerMarca(dependencias.almacen, TIPO_FINANZAS, id));
      const habia = await cifrado.loQueSeCorrige(id, deAntes);
      // Con ese identificador solo puede haber algo de la misma clase, salvo que otra versión lo
      // guardara de otra forma. Entonces no se toca.
      const partida = habia === null ? siNoHay : habia.clase === clase ? (habia as C) : undefined;
      if (partida === undefined) return null;
      const contenido = cambio(partida);
      return (await cifrado.guardar({
        id,
        contenido,
        marca: deAntes,
      })) as unknown as Guardado<C>;
    });
  }

  return {
    ...cifrado,
    idDe,
    porTurno: enTurno,
    cambiar,

    /** Con su recibo, que vuelve con él si se saca de la papelera. */
    async eliminar(id: string): Promise<void> {
      await cifrado.eliminar(id);
      await retirarAdjuntosDe(dependencias, 'finance', id);
    },

    async cambiarAjustes(cambio: (los: Ajustes) => Ajustes): Promise<Ajustes> {
      const ajustes = await cambiar<Ajustes>(idDe({ de: 'ajustes' }), 'ajustes', cambio, {
        siNoHay: AJUSTES_DE_SERIE,
      });
      if (ajustes === null) throw new Error('Los ajustes no se han podido guardar');
      return ajustes;
    },
  };
}

export type RepositorioFinanzas = ReturnType<typeof crearRepositorioFinanzas>;

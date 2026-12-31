// Puente entre las pantallas y las finanzas de la persona.
//
// Se lee todo de una vez y se reparte: los saldos salen de todos los movimientos, y no de los que
// se vean. Al releer solo se abre lo que haya cambiado.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { useOlvidarLoAMedias } from '@modules/borradores/hooks/useBorradores';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { cargaFallida, type CargaFallida } from '@shared/errores/fallos';
import type { Moneda } from '@shared/i18n/dinero';
import type { Guardado, Lectura } from '@shared/services/contenido/repositorioCifrado';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';

import type {
  Ajustes,
  ContenidoFinanzas,
  ContenidoPresupuesto,
  Finanzas,
} from '../models/finanzas';
import {
  crearRepositorioFinanzas,
  TIPO_FINANZAS,
  type RepositorioFinanzas,
} from '../repositories/repositorioFinanzas';
import {
  anotarRecuerdo,
  cerrarAhorro,
  cerrarCuenta,
  cuadrarCuenta,
  guardarAhorro,
  guardarCuenta,
  guardarDeuda,
  guardarFijo,
  guardarMovimiento,
  guardarPresupuesto,
  marcarLeido,
  pagarVez,
  pausarFijo,
  saltarVeces,
  unirAVez,
} from '../use-cases/apuntar';
import { abrirLibro, monedasEnUso, type Libro } from '../use-cases/libro';
import type { Vez } from '../use-cases/pagos';
import { repartir } from '../use-cases/repartir';

export const clavesDeFinanzas = {
  todo: (usuarioId: string) => ['finanzas', usuarioId] as const,
  lista: (usuarioId: string) => ['finanzas', usuarioId, 'lista'] as const,
};

export function useRepositorioFinanzas(): RepositorioFinanzas {
  const { motor, almacen, usuarioId } = useSincronizacion();
  return useMemo(
    () =>
      crearRepositorioFinanzas({
        motor,
        almacen,
        usuarioId,
        clave: () => claveDeDominio('finanzas'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
    [motor, almacen, usuarioId],
  );
}

export interface MisFinanzas {
  readonly finanzas: Finanzas;
  /** Los saldos, ya contados. */
  readonly libro: Libro;
  /** Cuántos registros no se pueden abrir aquí: las cuentas no los cuentan, y hay que decirlo. */
  readonly ilegibles: number;
  /** Las que usa, la suya primero. */
  readonly monedas: readonly Moneda[];
}

/**
 * Lo que se cuenta depende solo de lo leído: se guarda con ello, y las pantallas que lo miran a la
 * vez no vuelven a sumar cada una lo mismo.
 */
const contadas = new WeakMap<object, MisFinanzas>();
function contar(lectura: Lectura<ContenidoFinanzas>): MisFinanzas {
  const ya = contadas.get(lectura);
  if (ya !== undefined) return ya;
  const finanzas = repartir(lectura.todos);
  const mias = {
    finanzas,
    libro: abrirLibro(finanzas),
    ilegibles: lectura.ilegibles,
    monedas: monedasEnUso(finanzas),
  };
  contadas.set(lectura, mias);
  return mias;
}

/** `null` mientras se abren. Con `activa` en `false` no se abre nada. */
export function useFinanzas({ activa = true }: { readonly activa?: boolean } = {}): {
  readonly mias: MisFinanzas | null;
  readonly sinCargar: CargaFallida | null;
} {
  const repositorio = useRepositorioFinanzas();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const queryKey = clavesDeFinanzas.lista(usuarioId);
  const consulta = useQuery({
    queryKey,
    queryFn: () => repositorio.leer(cliente.getQueryData<Lectura<ContenidoFinanzas>>(queryKey)),
    // Lleva dentro un mapa: compararlo dato a dato costaría más que volver a pintar.
    structuralSharing: false,
    enabled: activa,
  });
  const { data } = consulta;
  return {
    mias: data === undefined ? null : contar(data),
    sinCargar: cargaFallida(consulta),
  };
}

/** Uno solo, tal como está guardado: es lo que abre un formulario para cambiarlo. */
export function useBuscarEnFinanzas<C extends ContenidoFinanzas>(
  clase: C['clase'],
): (id: string) => Promise<Guardado<C> | null> {
  const repositorio = useRepositorioFinanzas();
  return useCallback(
    async (id: string) => {
      const hay = await repositorio.obtener(id);
      return hay?.clase === clase ? (hay as unknown as Guardado<C>) : null;
    },
    [repositorio, clase],
  );
}

// ── Lo que se hace con ellas ─────────────────────────────────────────────

function useAccion<P, R = unknown>(
  hacer: (repositorio: RepositorioFinanzas, que: P) => Promise<R>,
) {
  const repositorio = useRepositorioFinanzas();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  const refrescar = useCallback(
    () => cliente.invalidateQueries({ queryKey: clavesDeFinanzas.todo(usuarioId) }),
    [cliente, usuarioId],
  );
  return useMutation({
    mutationFn: (que: P): Promise<R> => hacer(repositorio, que),
    // Se espera: al volver, ya está en su sitio y contado.
    onSuccess: refrescar,
  });
}

/** Devuelve el movimiento guardado: hace falta su identificador para adjuntarle el recibo. */
export const useGuardarMovimiento = () =>
  useAccion((repositorio, borrador: Parameters<typeof guardarMovimiento>[1]) =>
    guardarMovimiento(repositorio, borrador),
  );
export const useGuardarCuenta = () => useAccion(guardarCuenta);
export const useGuardarFijo = () => useAccion(guardarFijo);
export const useGuardarDeuda = () => useAccion(guardarDeuda);
export const useGuardarAhorro = () => useAccion(guardarAhorro);

/** Con `cambio`, se parte de lo que haya guardado de ese mes, si hay. */
export const useGuardarPresupuesto = () =>
  useAccion(
    (
      repositorio,
      {
        contenido,
        cambio,
      }: {
        readonly contenido: ContenidoPresupuesto;
        readonly cambio?: (lo: ContenidoPresupuesto) => ContenidoPresupuesto;
      },
    ) => guardarPresupuesto(repositorio, contenido, cambio),
  );

export const usePagarVez = () =>
  useAccion((repositorio, que: Parameters<typeof pagarVez>[1]) => pagarVez(repositorio, que));

export const useUnirAVez = () =>
  useAccion((repositorio, { id, vez }: { readonly id: string; readonly vez: Vez }) =>
    unirAVez(repositorio, id, vez),
  );

/** Con `saltar` en `false`, vuelven a contar. */
export const useSaltarVeces = () =>
  useAccion(
    (
      repositorio,
      { veces, saltar }: { readonly veces: readonly Vez[]; readonly saltar?: boolean },
    ) => saltarVeces(repositorio, veces, saltar),
  );

export const useCuadrarCuenta = () =>
  useAccion((repositorio, que: Parameters<typeof cuadrarCuenta>[1]) =>
    cuadrarCuenta(repositorio, que),
  );

export const useCerrarCuenta = () =>
  useAccion((repositorio, { id, cerrada }: { readonly id: string; readonly cerrada: boolean }) =>
    cerrarCuenta(repositorio, id, cerrada),
  );
export const useCerrarAhorro = () =>
  useAccion((repositorio, { id, cerrado }: { readonly id: string; readonly cerrado: boolean }) =>
    cerrarAhorro(repositorio, id, cerrado),
  );
export const usePausarFijo = () =>
  useAccion((repositorio, { id, enPausa }: { readonly id: string; readonly enPausa: boolean }) =>
    pausarFijo(repositorio, id, enPausa),
  );

/** Qué recuerdo del Memorial nació de haber saldado una deuda, o de cumplir un ahorro. */
export const useAnotarRecuerdoDeFinanzas = () => useAccion(anotarRecuerdo);

export const useCambiarAjustes = () =>
  useAccion((repositorio, cambio: (los: Ajustes) => Ajustes) => repositorio.cambiarAjustes(cambio));

export const useMarcarLeido = () =>
  useAccion((repositorio, { tema, leido }: { readonly tema: string; readonly leido: boolean }) =>
    marcarLeido(repositorio, tema, leido),
  );

/** A la papelera, y con ello lo que hubiera a medio escribir. */
export function useEliminarDeFinanzas() {
  const olvidar = useOlvidarLoAMedias();
  return useAccion(async (repositorio, id: string) => {
    await repositorio.eliminar(id);
    await olvidar(TIPO_FINANZAS, (clave) => clave === id || clave.endsWith(`:${id}`));
  });
}

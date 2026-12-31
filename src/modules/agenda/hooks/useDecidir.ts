// Hacer algo con lo que se quedó sin hacer su día, y poder deshacerlo.
//
// Lo usan «Repasar lo pendiente» y «Preparar mañana»: en las dos se decide de una en una, se
// guarda en el momento y lo último se deshace con un toque.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { useMarcarPaso } from '@modules/predicaciones/hooks/usePredicaciones';
import { leerClaveDePaso } from '@modules/predicaciones/models/clave';
import {
  clavesConsulta,
  useAlternarHecha,
  useRepositorioSermones,
} from '@modules/sermones/hooks/useSermones';
import type { BorradorAccion } from '@modules/sermones/models/sermon';
import { guardarAccion } from '@modules/sermones/use-cases/gestionSermones';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { ErrorApp } from '@shared/errores/erroresApp';
import { useIntento } from '@shared/errores/fallos';

import { seRepite } from '../models/apunte';
import { claveDe, type Renglon } from '../models/renglon';
import {
  accionPara,
  comoQueda,
  loQueSePuede,
  type Decision,
  type QueSePuede,
} from '../use-cases/organizar/decidir';
import type { LoQueHay } from '../use-cases/reunirDias';
import { useAlternarTarea, usePasarA, usePonerDeNuevo, useQuitarApunte } from './useAgenda';
import { useDeshacerTodo, useGuardarTodo } from './useOrganizar';

/** Vuelve a dejarlo como estaba. */
export type Deshacer = () => Promise<unknown>;

export interface Decidir {
  readonly puede: (renglon: Renglon) => ReadonlySet<QueSePuede>;
  /** Lo hace. Lanza si no se ha podido. */
  readonly decidir: (renglon: Renglon, decision: Decision) => Promise<Deshacer>;
}

/** Se borró en otro teléfono mientras se miraba. */
const yaNoEsta = (): ErrorApp =>
  new ErrorApp({
    codigo: 'APUNTE_NO_ESTA',
    categoria: 'validacion',
    claveMensaje: 'agenda.detalle.noExiste',
    puedeReintentarse: false,
  });

/** Lo que alguien se propuso en un sermón, para otro día. Lo demás se queda como estaba. */
function useCambiarAccion() {
  const repositorio = useRepositorioSermones();
  const { usuarioId } = useSincronizacion();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: async (borrador: BorradorAccion & { readonly id: string }) => {
      if ((await repositorio.obtenerAccion(borrador.id)) === null) throw yaNoEsta();
      return guardarAccion(repositorio, borrador);
    },
    onSuccess: () => cliente.invalidateQueries({ queryKey: clavesConsulta.acciones(usuarioId) }),
  });
}

/** Lleva a ese día lo que alguien se propuso en un sermón. */
export function useTraerAcciones(acciones: LoQueHay['acciones'] = []) {
  const cambiar = useCambiarAccion();
  return async (ids: readonly string[], dia: string): Promise<void> => {
    for (const id of ids) {
      const accion = acciones.find((una) => una.id === id);
      if (accion !== undefined) await cambiar.mutateAsync(accionPara(accion, dia));
    }
  };
}

export function useDecidir({ apuntes, acciones = [] }: LoQueHay, hoy: string): Decidir {
  const guardar = useGuardarTodo();
  const deshacer = useDeshacerTodo();
  const pasar = usePasarA();
  const alternar = useAlternarTarea();
  const quitar = useQuitarApunte();
  const poner = usePonerDeNuevo();
  const cambiarAccion = useCambiarAccion();
  const alternarAccion = useAlternarHecha();
  const marcarPaso = useMarcarPaso();

  const conLaAccion = async (id: string, decision: Decision): Promise<Deshacer> => {
    const accion = acciones.find((una) => una.id === id);
    if (accion === undefined) throw yaNoEsta();
    if (decision.que === 'hecha') {
      await alternarAccion.mutateAsync(id);
      return () => alternarAccion.mutateAsync(id);
    }
    const { texto, fechaLimite, aviso } = accion;
    await cambiarAccion.mutateAsync(
      accionPara(accion, decision.que === 'pasar' ? decision.a : null),
    );
    return () => cambiarAccion.mutateAsync({ id, texto, fechaLimite, aviso });
  };

  const conLaTarea = async (renglon: Renglon, decision: Decision): Promise<Deshacer> => {
    const { id, dia } = renglon;
    const apunte = apuntes.find((uno) => uno.id === id);
    if (apunte === undefined) throw yaNoEsta();
    if (decision.que === 'hecha') {
      await alternar.mutateAsync({ id, dia });
      return () => alternar.mutateAsync({ id, dia });
    }
    if (decision.que === 'quitar') {
      const quitado = await quitar.mutateAsync({ id, dia, alcance: 'soloEste' });
      return () =>
        // Lo que no se repite va a la papelera, y de ella vuelve.
        poner.mutateAsync(quitado ?? { id, dia, alcance: 'soloEste', hasta: null, entera: true });
    }
    if (seRepite(apunte)) {
      if (decision.que !== 'pasar') throw yaNoEsta();
      // De lo que se repite se separa esta vez: es otra, y la serie se queda sin ella.
      const nueva = await pasar.mutateAsync({ id, dia, a: decision.a });
      if (nueva === null) throw yaNoEsta();
      return () => deshacer.mutateAsync({ nuevos: [nueva.id], antes: [apunte], semana: null });
    }
    const hecho = await guardar.mutateAsync({
      vez: claveDe(renglon),
      porGuardar: [{ clave: id, borrador: comoQueda(apunte, decision) }],
      hoy,
    });
    if (hecho.antes.length === 0) throw yaNoEsta();
    return () => deshacer.mutateAsync(hecho);
  };

  return {
    puede: (renglon) =>
      loQueSePuede(
        renglon,
        apuntes.find(({ id }) => id === renglon.id),
      ),
    decidir: async (renglon, decision) => {
      if (renglon.de === 'sermon') return conLaAccion(renglon.id, decision);
      const paso = renglon.de === 'paso' ? leerClaveDePaso(renglon.id) : null;
      if (paso === null) return conLaTarea(renglon, decision);
      await marcarPaso.mutateAsync({ ...paso, hecho: true });
      return () => marcarPaso.mutateAsync({ ...paso, hecho: false });
    },
  };
}

export interface Decididas extends Pick<Decidir, 'puede'> {
  /** Lo que se ha decidido desde que se abrió la pantalla. */
  readonly de: (renglon: Renglon) => Decision | undefined;
  /** Devuelven si ha salido bien; si no, queda dicho en `error`. */
  readonly decidir: (renglon: Renglon, decision: Decision) => Promise<boolean>;
  /** Lo mismo con varias, de un toque. */
  readonly decidirVarias: (renglones: readonly Renglon[], decision: Decision) => Promise<boolean>;
  readonly deshacer: (renglon: Renglon) => Promise<boolean>;
  /** Clave de i18n de lo último que no salió. */
  readonly error: string | null;
  readonly enMarcha: boolean;
}

/** Lo que se va decidiendo en una pantalla, para enseñar cómo quedó y poder deshacerlo. */
export function useDecididas(hay: LoQueHay, hoy: string): Decididas {
  const { puede, decidir } = useDecidir(hay, hoy);
  const { error, enMarcha, intentar } = useIntento();
  const [suyas, setSuyas] = useState<
    ReadonlyMap<string, { readonly decision: Decision; readonly deshacer: Deshacer }>
  >(new Map());

  const decidirVarias: Decididas['decidirVarias'] = (renglones, decision) =>
    intentar(async () => {
      for (const renglon of renglones) {
        const deshacer = await decidir(renglon, decision);
        // Una a una: si la tercera no sale, las dos primeras ya están y se ve.
        setSuyas((antes) => new Map(antes).set(claveDe(renglon), { decision, deshacer }));
      }
    }, 'errores.cambio');

  return {
    puede,
    de: (renglon) => suyas.get(claveDe(renglon))?.decision,
    decidir: (renglon, decision) => decidirVarias([renglon], decision),
    decidirVarias,
    deshacer: (renglon) =>
      intentar(async () => {
        await suyas.get(claveDe(renglon))?.deshacer();
        setSuyas((antes) => {
          const quedan = new Map(antes);
          quedan.delete(claveDe(renglon));
          return quedan;
        });
      }, 'errores.cambio'),
    error,
    enMarcha,
  };
}

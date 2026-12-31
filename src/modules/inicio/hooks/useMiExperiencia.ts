// Cómo quiere cada quien que le acompañe Inicio: lo que eligió y, mientras no elija, lo que se le
// propone por lo que usa.
import { useCallback, useMemo, useRef, useState } from 'react';

import { useRegistros } from '@modules/acompanamiento/hooks/useRegistros';
import { useCambiarMiInicio, useOrganizado } from '@modules/agenda/hooks/useOrganizar';
import type {
  ContenidoMiInicio,
  Experiencia,
  PasoElegible,
} from '@modules/agenda/models/organizacion';
import { useFinanzas } from '@modules/finanzas/hooks/useFinanzas';
import { estaVacio } from '@modules/finanzas/models/finanzas';
import { usePersonas } from '@modules/personas/hooks/usePersonas';
import { usePredicaciones } from '@modules/predicaciones/hooks/usePredicaciones';
import { falloDeLoUltimo, type CargaFallida } from '@shared/errores/fallos';

import { creablesAMano, type Creable } from '../models/creables';
import type { Modulo } from '../models/modulos';
import {
  accesosDe,
  experienciaDe,
  pasosDe,
  rapidosDe,
  type LoQueUsa,
} from '../use-cases/experienciaDe';
import { useLeAcompanan, useModulosQueHay } from './useModulosQueHay';

/** Lo que se cambia de una vez. Lo que no se diga se queda como está. */
export type CambioDeMiInicio = Partial<Omit<ContenidoMiInicio, 'clase'>>;

export interface MiExperiencia {
  /** La suya, o la que se le propone. */
  readonly experiencia: Experiencia;
  /** `null` mientras no la haya elegido. */
  readonly elegida: Experiencia | null;
  /** Se sabe que no la ha elegido: es el momento de preguntarle. */
  readonly porElegir: boolean;
  /** Como está guardado, con lo que se acaba de tocar. */
  readonly inicio: ContenidoMiInicio;
  /** Lo que quiere en su camino. */
  readonly pasos: readonly PasoElegible[];
  /** Los que van en Inicio. Vacío mientras no se sepan. */
  readonly accesos: readonly Modulo[];
  /** Todo lo que se puede abrir. */
  readonly hay: readonly Modulo[];
  /** Lo que se apunta de un toque desde Inicio. Vacío también mientras no se sepa. */
  readonly rapidos: readonly Creable[];
  /** Todo lo que se podría poner ahí. */
  readonly seApunta: readonly Creable[];
  /** Lleva aquí sus cuentas. */
  readonly llevaCuentas: boolean;
  /** A cuántas personas acompaña. */
  readonly personas: number;
  readonly cargando: boolean;
  readonly sinCargar: CargaFallida | null;
  readonly cambiar: (cambio: CambioDeMiInicio) => void;
  /** Clave de i18n del último cambio, si no se pudo. */
  readonly fallo: string | null;
}

export function useMiExperiencia(): MiExperiencia {
  const organizado = useOrganizado();
  const personas = usePersonas();
  const predicaciones = usePredicaciones();
  const registros = useRegistros();
  const leAcompanan = useLeAcompanan();
  const finanzas = useFinanzas();
  const hay = useModulosQueHay();
  const guardar = useCambiarMiInicio();
  const { mutateAsync } = guardar;

  // Con el toque, sin esperar a que se guarde y se relea. Dos seguidos parten los dos de lo que
  // se ve: con lo guardado, el segundo desharía el primero. Si no se pudo, vuelve a como estaba.
  const [tocado, setTocado] = useState<CambioDeMiInicio>({});
  const enMarcha = useRef(0);
  const cambiar = useCallback(
    (cambio: CambioDeMiInicio): void => {
      enMarcha.current += 1;
      setTocado((antes) => ({ ...antes, ...cambio }));
      const alAcabar = (): void => {
        enMarcha.current -= 1;
        if (enMarcha.current === 0) setTocado({});
      };
      mutateAsync(cambio).then(alAcabar, alAcabar);
    },
    [mutateAsync],
  );

  const inicio = useMemo(() => ({ ...organizado.inicio, ...tocado }), [organizado.inicio, tocado]);
  const cuantasPersonas = personas.data?.todos.length ?? 0;
  const cuantasPredicaciones = predicaciones.data?.todos.length ?? 0;
  const llevaCuentas = finanzas.mias !== null && !estaVacio(finanzas.mias.finanzas);
  const cargando =
    organizado.cargando ||
    personas.isPending ||
    predicaciones.isPending ||
    registros.isPending ||
    // Si no se pueden abrir, los accesos no las esperan.
    (finanzas.mias === null && finanzas.sinCargar === null);

  const propuesto = useMemo(() => {
    const usa: LoQueUsa = {
      personas: cuantasPersonas,
      predicaciones: cuantasPredicaciones,
      leAcompanan,
      finanzas: llevaCuentas,
    };
    const experiencia = experienciaDe(inicio.experiencia, usa);
    return {
      experiencia,
      pasos: pasosDe(inicio.pasos),
      accesos: cargando ? [] : accesosDe({ experiencia, elegidos: inicio.accesos, hay, usa }),
      rapidos: cargando ? [] : rapidosDe(inicio.rapidos, usa),
      seApunta: creablesAMano(llevaCuentas),
    };
  }, [inicio, hay, cargando, cuantasPersonas, cuantasPredicaciones, leAcompanan, llevaCuentas]);

  return {
    ...propuesto,
    elegida: inicio.experiencia,
    porElegir: !cargando && organizado.sinCargar === null && inicio.experiencia === null,
    inicio,
    hay,
    llevaCuentas,
    personas: cuantasPersonas,
    cargando,
    sinCargar: organizado.sinCargar,
    cambiar,
    fallo: falloDeLoUltimo([guardar, 'errores.cambio']),
  };
}

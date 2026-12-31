// Lo acordado que sigue pendiente, con la próxima vez que se puede hablar de cada cosa.
import { useMemo } from 'react';

import { cargaFallida, falloDeLoUltimo, type CargaFallida } from '@shared/errores/fallos';
import { moverDia } from '@shared/i18n/calendario';

import { seRepite, serieDe, type Apunte } from '../models/apunte';
import type { Encuentro } from '../models/encuentro';
import { proximaVez } from '../models/repeticion';
import { crearDondeEsta, enSuSitio, type DeQue } from '../use-cases/encuentros';
import {
  reunirCompromisos,
  type Compromiso,
  type Compromisos,
} from '../use-cases/organizar/compromisos';
import type { Ahora } from '../use-cases/organizar/huecos';
import { comoPunto, crearProximas, dondeSeHabla, type ProximasDe } from '../use-cases/ver/proxima';
import { useAlternarTarea, usePasarA } from './useAgenda';
import { useCambiarPuntos, useEncuentros, useTraerPuntos } from './useEncuentros';

const NINGUNO: readonly never[] = [];
/** Los cumplidos de más atrás ya no dicen nada. */
const DIAS_DE_CUMPLIDOS = 30;

export interface LosCompromisos {
  readonly compromisos: Compromisos;
  readonly proximasDe: ProximasDe;
  /** En qué reunión se va a hablar ya de él. */
  readonly dondeSeHabla: (compromiso: Compromiso) => Encuentro | null;
  readonly cargando: boolean;
  readonly sinCargar: CargaFallida | null;
  readonly trabajando: boolean;
  readonly fallo: string | null;
  readonly olvidarFallo: () => void;
  readonly marcar: (compromiso: Compromiso) => void;
  readonly ponerDia: (compromiso: Compromiso, dia: string) => void;
  readonly llevar: (compromisos: readonly Compromiso[], a: DeQue) => void;
  readonly noLlevar: (compromiso: Compromiso, a: Encuentro) => void;
}

/** De lo que se repite, la vez que toca. */
export function suDia(apunte: Apunte, hoy: string): string {
  if (!seRepite(apunte)) return apunte.fecha ?? '';
  return proximaVez(serieDe(apunte), hoy) ?? apunte.fecha ?? '';
}

export function useCompromisos(
  apuntes: readonly Apunte[],
  conocidos: readonly string[],
  { hoy, ahora }: Ahora,
): LosCompromisos {
  const lectura = useEncuentros();
  const escritos = lectura.data?.todos ?? NINGUNO;
  const encuentros = useMemo(
    () => enSuSitio(escritos, crearDondeEsta(apuntes)),
    [escritos, apuntes],
  );
  const seHabla = useMemo(() => dondeSeHabla(encuentros, hoy), [encuentros, hoy]);
  const alternar = useAlternarTarea();
  const pasar = usePasarA();
  const traer = useTraerPuntos();
  const cambiarPuntos = useCambiarPuntos();
  const acciones = [alternar, pasar, traer, cambiarPuntos];

  return {
    compromisos: useMemo(
      () => reunirCompromisos(apuntes, encuentros, moverDia(hoy, -DIAS_DE_CUMPLIDOS)),
      [apuntes, encuentros, hoy],
    ),
    proximasDe: useMemo(
      () => crearProximas(apuntes, conocidos, { hoy, ahora }),
      [apuntes, conocidos, hoy, ahora],
    ),
    dondeSeHabla: ({ apunte: { id } }) => seHabla.get(id) ?? null,
    cargando: lectura.isPending,
    sinCargar: cargaFallida(lectura),
    trabajando: acciones.some(({ isPending }) => isPending),
    fallo: falloDeLoUltimo(
      [alternar, 'errores.cambio'],
      [pasar, 'errores.guardar'],
      [traer, 'errores.guardar'],
      [cambiarPuntos, 'errores.guardar'],
    ),
    olvidarFallo: () => acciones.forEach((accion) => accion.reset()),
    marcar: ({ apunte }) => alternar.mutate({ id: apunte.id, dia: suDia(apunte, hoy) }),
    ponerDia: ({ apunte }, a) => pasar.mutate({ id: apunte.id, dia: apunte.fecha ?? '', a }),
    llevar: (cuales, de) => traer.mutate({ de, puntos: cuales.map(comoPunto) }),
    noLlevar: (cual, { id, apunteId, dia, titulo, personas, puntos }) =>
      cambiarPuntos.mutate({
        de: { ...(apunteId === '' ? { id } : {}), apunteId, dia, titulo, personas },
        antes: puntos.filter((punto) => punto.id === cual.apunte.id),
        ahora: [],
      }),
  };
}

// Lo de una reunión, listo para su pantalla: lo que hay escrito y lo que se puede hacer con
// ello. Lo usan la cita y la charla que nunca tuvo una.
import type { PropsLoDeLaReunion } from '../components/LoDeLaReunion';
import { cargaFallida, type AccionIntentada, type CargaFallida } from '@shared/errores/fallos';

import { seRepite, type Apunte, type Ocasion } from '../models/apunte';
import { claveDeAcuerdo } from '../models/clave';
import type { Encuentro } from '../models/encuentro';
import {
  acuerdosDe,
  claveDeLoDe,
  porTraer,
  vezAnterior,
  type LoDeLaVez,
  type LoDeUna,
} from '../use-cases/encuentros';
import { useCambiarPuntos, useEncuentros, useTraerPuntos } from './useEncuentros';

const NINGUNO: readonly never[] = [];

/** A dónde lleva cada cosa de la reunión. */
export interface DesdeLaReunion {
  /** Un formulario, por su clave: ver `leerQueSeEscribe`. */
  readonly alEscribir: (clave: string) => void;
  readonly alVerVez: (lo: LoDeLaVez) => void;
  readonly alAbrirAcuerdo: (ocasion: Ocasion) => void;
  readonly alMarcarAcuerdo: (ocasion: Ocasion) => void;
}

export interface Reuniones {
  readonly encuentros: readonly Encuentro[];
  readonly cargando: boolean;
  readonly sinCargar: CargaFallida | null;
  readonly trabajando: boolean;
  /** Para `falloDeLoUltimo`: se guarda solo, y si no sale hay que decirlo igual. */
  readonly intentadas: readonly (readonly [AccionIntentada, string])[];
  readonly olvidarFallo: () => void;
  readonly lasDe: (una: LoDeUna, cita: Apunte | null, desde: DesdeLaReunion) => PropsLoDeLaReunion;
}

export function useReunion(apuntes: readonly Apunte[], hoy: string): Reuniones {
  const lectura = useEncuentros();
  const encuentros = lectura.data?.todos ?? NINGUNO;
  const cambiarPuntos = useCambiarPuntos();
  const traer = useTraerPuntos();

  return {
    encuentros,
    cargando: lectura.isPending,
    sinCargar: cargaFallida(lectura),
    trabajando: traer.isPending,
    intentadas: [
      [cambiarPuntos, 'errores.guardar'],
      [traer, 'errores.guardar'],
    ],
    olvidarFallo: () => {
      cambiarPuntos.reset();
      traer.reset();
    },
    lasDe: ({ de, lo }, cita, { alEscribir, alVerVez, alAbrirAcuerdo, alMarcarAcuerdo }) => {
      const cual = claveDeLoDe(de);
      const esDeVarias = cita !== null && (seRepite(cita) || cita.sigueA !== undefined);
      const anterior = esDeVarias ? vezAnterior(encuentros, apuntes, de) : null;
      const quedaron = anterior === null ? [] : porTraer(anterior, lo);
      return {
        cual,
        lo,
        hoy,
        acuerdos: lo === null ? NINGUNO : acuerdosDe(apuntes, lo, hoy),
        anterior: anterior && { dia: anterior.dia, quedan: quedaron.length },
        // Con el dentista no hay nada que tratar, y no tiene por qué estorbar.
        plegado: lo === null && !esDeVarias && de.personas.length === 0,
        sinPuntos: cita === null && (lo?.puntos.length ?? 0) === 0,
        trabajando: traer.isPending,
        ilegibles: lectura.data?.ilegibles ?? 0,
        sinCargar: cargaFallida(lectura),
        alGuardarPuntos: (cambio) => cambiarPuntos.mutateAsync({ de, ...cambio }),
        alTraer: () => traer.mutate({ de, puntos: quedaron }),
        ...(anterior === null ? {} : { alVerAnterior: () => alVerVez(anterior) }),
        alEscribirNotas: () => alEscribir(cual),
        alAcordar: () => alEscribir(claveDeAcuerdo(cual)),
        alAbrirAcuerdo,
        alMarcarAcuerdo,
      };
    },
  };
}

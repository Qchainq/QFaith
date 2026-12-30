// Lo de una reunión, listo para su pantalla: lo que hay escrito y lo que se puede hacer con
// ello. Lo usan la cita y la charla que nunca tuvo una.
import { useMemo, useRef } from 'react';

import type { PropsLoDeLaReunion } from '../components/LoDeLaReunion';
import type { ListaQueSeAsienta } from '../components/PuntosPorTratar';
import { cargaFallida, type AccionIntentada, type CargaFallida } from '@shared/errores/fallos';
import { estaDesbloqueada } from '@shared/services/keys/servicioClaves';

import { seRepite, type Apunte, type Ocasion } from '../models/apunte';
import { claveDeAcuerdo } from '../models/clave';
import type { Encuentro } from '../models/encuentro';
import {
  acuerdosDe,
  claveDeLoDe,
  crearDondeEsta,
  enSuSitio,
  porTraer,
  vezAnterior,
  type DondeEsta,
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
  /** Cada uno con la vez en que está ahora su cita. */
  readonly encuentros: readonly Encuentro[];
  readonly dondeEsta: DondeEsta;
  readonly cargando: boolean;
  readonly sinCargar: CargaFallida | null;
  readonly trabajando: boolean;
  /** Para `falloDeLoUltimo`: se guarda solo, y si no sale hay que decirlo igual. */
  readonly intentadas: readonly (readonly [AccionIntentada, string])[];
  readonly olvidarFallo: () => void;
  /** Guarda el punto que se esté escribiendo. Devuelve si está a salvo. */
  readonly asentar: () => Promise<boolean>;
  readonly lasDe: (una: LoDeUna, cita: Apunte | null, desde: DesdeLaReunion) => PropsLoDeLaReunion;
}

export function useReunion(apuntes: readonly Apunte[], hoy: string): Reuniones {
  const lectura = useEncuentros();
  const escritos = lectura.data?.todos ?? NINGUNO;
  const dondeEsta = useMemo(() => crearDondeEsta(apuntes), [apuntes]);
  const encuentros = useMemo(() => enSuSitio(escritos, dondeEsta), [escritos, dondeEsta]);
  const cambiarPuntos = useCambiarPuntos();
  const traer = useTraerPuntos();
  const refDePuntos = useRef<ListaQueSeAsienta>(null);

  return {
    encuentros,
    dondeEsta,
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
    asentar: () => refDePuntos.current?.asentar() ?? Promise.resolve(true),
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
        refDePuntos,
        // Ya bloqueada no hay con qué cifrar. No es un fallo que enseñar al volver: sigue escrito,
        // y se guarda con lo siguiente que se toque o al salir.
        alGuardarPuntos: (cambio) =>
          estaDesbloqueada()
            ? cambiarPuntos.mutateAsync({ de, ...cambio })
            : Promise.reject(new Error('La aplicación está bloqueada')),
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

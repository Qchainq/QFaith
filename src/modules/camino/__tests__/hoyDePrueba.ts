// Un día de mentira para el camino: lo que hay hoy, y nada más que lo que se diga.
import { MI_INICIO_SUPUESTO } from '@modules/agenda/models/organizacion';
import type { Renglon } from '@modules/agenda/models/renglon';
import type { PorDondeVa } from '@modules/planes/models/lectura';

import { sinAndar } from '../models/andado';
import type { CaminoDeHoy } from '../models/camino';
import { prepararCamino, type LoQueHayHoy } from '../use-cases/prepararCamino';
import { NADIE } from '../use-cases/quienesHoy';

/** Jueves. */
export const HOY = '2026-12-31';

export const renglon = (
  de: Renglon['de'],
  titulo: string,
  mas: Partial<Renglon> = {},
): Renglon => ({
  de,
  id: titulo,
  dia: HOY,
  titulo,
  hora: null,
  horaFin: null,
  lugar: '',
  encargadaA: '',
  hecho: null,
  tramo: null,
  deCadaDia: false,
  ...mas,
});

export const lectura = (id: string, titulo: string, hecho = false): Renglon =>
  renglon('lectura', titulo, { id, hecho, deQue: 'Un año con la Biblia' });

/** El día de un plan guiado: pide unos minutos, y se abre en su plan. */
export const diaGuiado = (id: string, titulo: string, hecho = false): Renglon =>
  renglon('lectura', titulo, { id, hecho, deQue: 'Una vida de oración', guiada: 10 });

export const vaPor = (capitulo: number, mas: Partial<PorDondeVa> = {}): PorDondeVa => ({
  pasaje: { libro: 'GEN', capitulo, versiculoInicio: null, versiculoFin: null },
  aMedias: false,
  acabada: false,
  minutos: 7,
  ...mas,
});

export const unDia = (mas: Partial<LoQueHayHoy> = {}): LoQueHayHoy => ({
  hoy: HOY,
  hora: '09:00',
  pasos: ['lee', 'ora', 'atiende', 'reflexiona'],
  ritmo: MI_INICIO_SUPUESTO.ritmo,
  experiencia: 'discipulado',
  deHoy: [],
  importantes: [],
  porDondeVan: new Map(),
  estado: null,
  acompanado: false,
  quienes: NADIE,
  leToca: null,
  metas: [],
  llevan: new Map(),
  seNombran: true,
  reflexionado: false,
  andado: sinAndar(HOY),
  ...mas,
});

export const caminoDe = (mas: Partial<LoQueHayHoy> = {}): CaminoDeHoy => prepararCamino(unDia(mas));

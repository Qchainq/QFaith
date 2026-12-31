// Personas, citas y oraciones de mentira, ya abiertas.
import { SIN_ORGANIZAR, type Apunte } from '@modules/agenda/models/apunte';
import type { Encuentro } from '@modules/agenda/models/encuentro';
import type { Peticion } from '@modules/oracion/models/peticion';

import type { Persona } from '../models/persona';

const CUANDO = '2026-01-01T12:00:00.000Z';

export const persona = (nombre: string, mas: Partial<Persona> = {}): Persona => ({
  id: nombre,
  nombre,
  nombresDeAntes: [],
  cumple: null,
  avisoDeCumple: false,
  cadaCuanto: null,
  notas: '',
  creadoEn: CUANDO,
  actualizadoEn: CUANDO,
  ...mas,
});

export const cita = (titulo: string, personas: string[], mas: Partial<Apunte> = {}): Apunte => ({
  id: titulo,
  clase: 'cita',
  titulo,
  fecha: '2026-12-30',
  hora: null,
  fechaFin: null,
  horaFin: null,
  lugar: '',
  personas,
  notas: '',
  aviso: null,
  repeticion: null,
  saltadas: [],
  hechas: [],
  acuerdoDe: '',
  encargadaA: '',
  ...SIN_ORGANIZAR,
  completadaEn: null,
  creadoEn: CUANDO,
  actualizadoEn: CUANDO,
  ...mas,
});

export const charla = (
  dia: string,
  personas: string[],
  mas: Partial<Encuentro> = {},
): Encuentro => ({
  id: `charla ${dia}`,
  apunteId: '',
  dia,
  titulo: '',
  personas,
  puntos: [],
  notas: '',
  creadoEn: CUANDO,
  actualizadoEn: CUANDO,
  ...mas,
});

export const peticion = (titulo: string, personas: string[]): Peticion => ({
  id: titulo,
  titulo,
  detalle: '',
  personas,
  estado: 'active',
  categoria: null,
  aviso: null,
  pasajes: [],
  respondidaEn: null,
  archivadaEn: null,
  creadaEn: CUANDO,
  actualizadaEn: CUANDO,
});

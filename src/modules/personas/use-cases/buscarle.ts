// Apuntarse llamar o escribir a alguien: una tarea con su nombre puesto.
//
// Va sin día. Es algo que se quiere hacer, y ponerle fecha sin que nadie la haya dicho sería
// empezar a meter prisa.
import type { BorradorApunte } from '@modules/agenda/models/apunte';
import {
  LO_QUE_LLEVA_ACOMPANAR,
  type ComoSeAcompana,
} from '@modules/agenda/use-cases/organizar/formularioSemana';

/** Lo que se hace desde casa. Verse es una cita, y esa sí necesita su día. */
export const SIN_VERSE = ['llamada', 'mensaje'] as const satisfies readonly ComoSeAcompana[];
export type SinVerse = (typeof SIN_VERSE)[number];

export const tareaDeBuscarle = (
  como: SinVerse,
  { nombre, titulo }: { readonly nombre: string; readonly titulo: string },
): BorradorApunte => ({
  clase: 'tarea',
  titulo,
  fecha: null,
  hora: null,
  fechaFin: null,
  horaFin: null,
  lugar: '',
  personas: [nombre],
  notas: '',
  aviso: null,
  repeticion: null,
  acuerdoDe: '',
  encargadaA: '',
  ambito: 'ministerio',
  lleva: LO_QUE_LLEVA_ACOMPANAR[como],
});

import type { Experiencia, PasoElegible } from '@modules/agenda/models/organizacion';
import type { NombreIcono } from '@shared/components/Icono';
import type { NombreTono } from '@shared/theme/tokens';

import type { Modulo } from '../models/modulos';

/** El color es el de su pantalla (`TONOS`, en la navegación): la puerta es como el cuarto. */
export const ASPECTO_DE_MODULO = {
  biblia: { icono: 'biblia', tono: 'azul' },
  oracion: { icono: 'oracion', tono: 'arcilla' },
  planes: { icono: 'planes', tono: 'oliva' },
  pulso: { icono: 'pulso', tono: 'marino' },
  memorial: { icono: 'memorial', tono: 'dorado' },
  ia: { icono: 'ia', tono: 'marino' },
  diario: { icono: 'diario', tono: 'azul' },
  habitos: { icono: 'habitos', tono: 'oliva' },
  metas: { icono: 'metas', tono: 'oliva' },
  progreso: { icono: 'progreso', tono: 'oliva' },
  biblioteca: { icono: 'biblioteca', tono: 'dorado' },
  miProceso: { icono: 'hoja', tono: 'arcilla' },
  personas: { icono: 'persona', tono: 'arcilla' },
  predicaciones: { icono: 'predicacion', tono: 'azul' },
  iglesia: { icono: 'iglesia', tono: 'arcilla' },
  sermones: { icono: 'sermones', tono: 'azul' },
  agenda: { icono: 'calendario', tono: 'marino' },
  semana: { icono: 'organizar', tono: 'marino' },
  tareas: { icono: 'tarea', tono: 'marino' },
  horario: { icono: 'historial', tono: 'marino' },
  finanzas: { icono: 'finanzas', tono: 'oliva' },
  mayordomia: { icono: 'birrete', tono: 'oliva' },
} as const satisfies Record<Modulo, { readonly icono: NombreIcono; readonly tono: NombreTono }>;

export const ASPECTO_DE_EXPERIENCIA = {
  espiritual: { icono: 'amanecer', tinte: 'dorado' },
  discipulado: { icono: 'hoja', tinte: 'oliva' },
  liderazgo: { icono: 'bandera', tinte: 'azul' },
} as const satisfies Record<
  Experiencia,
  { readonly icono: NombreIcono; readonly tinte: NombreTono }
>;

export const ASPECTO_DE_PASO = {
  lee: { icono: 'lectura', tinte: 'azul' },
  ora: { icono: 'oracion', tinte: 'arcilla' },
  atiende: { icono: 'persona', tinte: 'marino' },
  reflexiona: { icono: 'diario', tinte: 'oliva' },
} as const satisfies Record<
  PasoElegible,
  { readonly icono: NombreIcono; readonly tinte: NombreTono }
>;

/** Cómo se titula la pantalla que abre: se llama igual en la puerta y dentro. */
export function claveDelNombre(modulo: Modulo): string {
  switch (modulo) {
    case 'semana':
      return 'agenda.organizar.semana.titulo';
    case 'tareas':
      return 'agenda.vistas.tareas';
    case 'horario':
      return 'agenda.organizar.horario.titulo';
    case 'mayordomia':
      return 'finanzas.mayordomia.titulo';
    default:
      return `${modulo}.titulo`;
  }
}

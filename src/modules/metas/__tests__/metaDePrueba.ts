// Metas inventadas, para las pruebas de este módulo.
import type { ContenidoMeta, Meta } from '../models/meta';
import type { LoQueHayHecho } from '../use-cases/avance';

export const HOY = '2026-08-15';

export const contenidoDeMeta = (cambio: Partial<ContenidoMeta> = {}): ContenidoMeta => ({
  clase: 'propia',
  titulo: 'Caminar',
  de: null,
  cuanto: 3,
  ventana: 'semana',
  hasta: null,
  empezada: '2026-08-01',
  marcas: [],
  porque: '',
  pausada: null,
  cumplida: null,
  cumplidaAMano: false,
  recuerdo: null,
  ...cambio,
});

export const metaDePrueba = (cambio: Partial<Meta> = {}): Meta => ({
  ...contenidoDeMeta(),
  id: 'm1',
  creadoEn: '2026-08-01T10:00:00.000Z',
  actualizadoEn: '2026-08-01T10:00:00.000Z',
  ...cambio,
});

export const marcasDe = (...dias: string[]): ContenidoMeta['marcas'] =>
  dias.map((dia, i) => ({ id: `${dia}-${i}`, dia }));

/** Nada hecho todavía. */
export const loQueHay = (cambio: Partial<LoQueHayHecho> = {}): LoQueHayHecho => ({
  hoy: HOY,
  hechos: [],
  habitos: [],
  planes: [],
  predicaciones: [],
  ...cambio,
});

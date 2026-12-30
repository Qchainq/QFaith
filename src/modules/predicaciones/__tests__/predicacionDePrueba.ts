// Predicaciones inventadas, para las pruebas de este módulo.
import { tallerVacio, type Ilustracion, type Predicacion } from '../models/predicacion';

export const paso = (id: string, texto = id, hecho = false) => ({ id, texto, hecho });

type BloqueGuardado = Predicacion['bloques'][number];

export const bloque = (id: string, cambio: Partial<BloqueGuardado> = {}): BloqueGuardado => ({
  id,
  clase: 'punto',
  titulo: '',
  texto: id,
  pasajes: [],
  minutos: null,
  deIlustracion: null,
  guia: '',
  ...cambio,
});

export const juan10 = {
  libro: 'JHN',
  capitulo: 10,
  versiculoInicio: 11,
  versiculoFin: 16,
} as const;

export const predicacion = (cambio: Partial<Predicacion> = {}): Predicacion => ({
  titulo: 'El buen pastor',
  clase: 'predicacion',
  fecha: '2027-01-10',
  hora: '11:00',
  lugar: 'Salón de arriba',
  pasajes: [juan10],
  idea: 'Conoce a cada una',
  bosquejo: '',
  pasos: [paso('a', 'Leerlo', true), paso('b', 'Repasarlo')],
  aviso: 60,
  ...tallerVacio(),
  id: 'p1',
  creadoEn: '2026-12-01T10:00:00.000Z',
  actualizadoEn: '2026-12-01T10:00:00.000Z',
  ...cambio,
});

export const ilustracion = (cambio: Partial<Ilustracion> = {}): Ilustracion => ({
  clase: 'ilustracion',
  titulo: 'La lámpara del faro',
  texto: 'El farero la encendía también las noches sin barcos.',
  pasajes: [],
  id: 'i1',
  creadoEn: '2026-12-01T10:00:00.000Z',
  actualizadoEn: '2026-12-01T10:00:00.000Z',
  ...cambio,
});

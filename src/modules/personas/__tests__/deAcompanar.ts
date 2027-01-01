// Un acompañamiento de mentira, ya abierto.
import type { Acompanamiento, HojaDeQuienEsAcompanado } from '@modules/acompanamiento/models/hojas';
import {
  sinVinculo,
  type Avance,
  type Nota,
  type Objetivo,
  type Proceso,
} from '@modules/acompanamiento/models/registros';
import type { LoDeUnaPersona } from '@modules/acompanamiento/use-cases/reunir';

const CUANDO = '2026-01-01T12:00:00.000Z';

export const proceso = (mas: Partial<Proceso> = {}): Proceso => ({
  id: 'proceso',
  clase: 'proceso',
  personaId: 'Marta',
  numero: 1,
  inicio: '2026-03-02',
  puntoDePartida: '',
  pasos: [{ etapa: 'primerContacto', dia: '2026-03-02' }],
  objetivos: [],
  temas: [],
  cierre: null,
  creadoEn: CUANDO,
  actualizadoEn: CUANDO,
  ...mas,
});

export const objetivo = (texto: string, mas: Partial<Objetivo> = {}): Objetivo => ({
  id: texto,
  texto,
  estado: 'acordado',
  desde: '2026-04-01',
  acordadoEl: '2026-04-01',
  revisar: null,
  logradoEl: null,
  deElla: false,
  vuelta: 1,
  respuestaVista: '',
  ...mas,
});

export const avance = (texto: string, dia: string, mas: Partial<Avance> = {}): Avance => ({
  id: texto,
  clase: 'avance',
  personaId: 'Marta',
  dia,
  texto,
  que: 'paso',
  objetivoId: '',
  creadoEn: CUANDO,
  actualizadoEn: CUANDO,
  ...mas,
});

export const nota = (id: string, dia: string): Nota => ({
  id,
  clase: 'nota',
  personaId: 'Marta',
  dia,
  repasar: null,
  selloId: `sello ${id}`,
  sobre: {
    encryptedPayload: 'cerrada',
    encryptionVersion: 1,
    keyId: 'clave',
    nonce: 'nonce',
    contentHash: 'huella',
  },
  creadoEn: CUANDO,
  actualizadoEn: CUANDO,
});

export const loDe = (mas: Partial<LoDeUnaPersona> = {}): LoDeUnaPersona => ({
  proceso: null,
  terminados: [],
  avances: [],
  notas: [],
  vinculo: sinVinculo('Marta'),
  atencion: null,
  ...mas,
});

export const hoja = (mas: Partial<HojaDeQuienEsAcompanado> = {}): HojaDeQuienEsAcompanado => ({
  nombre: 'Marta',
  respuestas: [],
  propuestos: [],
  avances: [],
  hechos: [],
  hablar: null,
  ...mas,
});

/** En marcha con quien participa, y lo que pide. */
export const pide = (id: string, hablar: HojaDeQuienEsAcompanado['hablar']): Acompanamiento => ({
  id,
  soyMentor: true,
  otraPersonaId: `otra ${id}`,
  iglesiaId: null,
  desde: null,
  publicaBase64: null,
  miResumen: null,
  ilegible: false,
  invitacionId: null,
  hoja: hoja({ hablar }),
});

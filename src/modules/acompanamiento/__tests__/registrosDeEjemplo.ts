// Lo guardado de un acompañamiento, de mentira y ya abierto.
import {
  esquemaMio,
  sinVinculo,
  type ContenidoAcompanamiento,
  type ContenidoAtencion,
  type ContenidoMio,
  type ContenidoNota,
  type ContenidoProceso,
  type ContenidoVinculo,
  type Objetivo,
  type RegistroDeAcompanamiento,
} from '../models/registros';

const CUANDO = '2026-01-01T12:00:00.000Z';

let siguiente = 0;
const nuevoId = (): string => `r${(siguiente += 1)}`;

export const registro = (
  contenido: ContenidoAcompanamiento,
  id = nuevoId(),
): RegistroDeAcompanamiento => ({ ...contenido, id, creadoEn: CUANDO, actualizadoEn: CUANDO });

export const objetivoDe = (mas: Partial<Objetivo> = {}): Objetivo => ({
  id: nuevoId(),
  texto: 'Leer un evangelio',
  estado: 'acordado',
  desde: '2026-12-01',
  acordadoEl: '2026-12-01',
  revisar: null,
  logradoEl: null,
  deElla: false,
  vuelta: 1,
  respuestaVista: '',
  ...mas,
});

export const procesoDe = (
  personaId: string,
  mas: Partial<ContenidoProceso> = {},
): ContenidoProceso => ({
  clase: 'proceso',
  personaId,
  numero: 1,
  inicio: '2026-11-01',
  puntoDePartida: '',
  pasos: [],
  objetivos: [],
  temas: [],
  cierre: null,
  ...mas,
});

export const atencionDe = (
  personaId: string,
  mas: Partial<ContenidoAtencion> = {},
): ContenidoAtencion => ({
  clase: 'atencion',
  personaId,
  desde: null,
  hasta: null,
  motivo: '',
  ...mas,
});

export const vinculoDe = (
  personaId: string,
  mas: Partial<ContenidoVinculo> = {},
): ContenidoVinculo => ({ ...sinVinculo(personaId), ...mas });

/** Cerrada: su sobre no es de verdad. */
export const notaDe = (personaId: string, mas: Partial<ContenidoNota> = {}): ContenidoNota => ({
  clase: 'nota',
  personaId,
  dia: '2026-12-20',
  repasar: null,
  selloId: nuevoId(),
  sobre: {
    encryptedPayload: 'cerrado',
    encryptionVersion: 1,
    keyId: 'k',
    nonce: 'n',
    contentHash: '',
  },
  ...mas,
});

/** De quien es acompañado, sin nada contado todavía. */
export const mioDe = (acompanamientoId: string, mas: Partial<ContenidoMio> = {}): ContenidoMio =>
  esquemaMio.parse({ clase: 'mio', acompanamientoId, quien: 'Elisa', desde: '2026-12-01', ...mas });

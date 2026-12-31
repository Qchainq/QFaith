// Días de mentira para probar las cuentas de las horas.
import { SIN_ORGANIZAR, type Apunte } from '../../models/apunte';
import { HORARIO_SUPUESTO, type ContenidoHorario } from '../../models/organizacion';
import type { Renglon } from '../../models/renglon';
import type { Donde } from '../../use-cases/organizar/huecos';

/** Un lunes. */
export const LUNES = '2027-01-04';
export const MARTES = '2027-01-05';
export const MIERCOLES = '2027-01-06';
export const JUEVES = '2027-01-07';
export const VIERNES = '2027-01-08';
export const SABADO = '2027-01-09';
export const DOMINGO = '2027-01-10';

let cuantos = 0;
export const renglon = (de: Partial<Renglon>): Renglon => {
  cuantos += 1;
  return {
    de: 'cita',
    id: `r${cuantos}`,
    dia: LUNES,
    titulo: 'Algo',
    hora: null,
    horaFin: null,
    lugar: '',
    encargadaA: '',
    hecho: null,
    tramo: null,
    deCadaDia: false,
    ...de,
  };
};

export const enSusDias = (
  ...renglones: readonly Renglon[]
): ReadonlyMap<string, readonly Renglon[]> => {
  const dias = new Map<string, Renglon[]>();
  for (const uno of renglones) dias.set(uno.dia, [...(dias.get(uno.dia) ?? []), uno]);
  return dias;
};

export const horarioCon = (cambios: Partial<ContenidoHorario> = {}): ContenidoHorario => ({
  ...HORARIO_SUPUESTO,
  ...cambios,
});

export const dondeCon = (
  renglones: readonly Renglon[] = [],
  {
    hoy = LUNES,
    ahora = 0,
    ...horario
  }: Partial<ContenidoHorario> & { hoy?: string; ahora?: number } = {},
): Donde => ({
  dias: enSusDias(...renglones),
  horario: horarioCon(horario),
  cuando: { hoy, ahora },
});

export const apunte = (de: Partial<Apunte>): Apunte => {
  cuantos += 1;
  return {
    ...SIN_ORGANIZAR,
    id: `a${cuantos}`,
    clase: 'tarea',
    titulo: 'Algo',
    fecha: null,
    hora: null,
    fechaFin: null,
    horaFin: null,
    lugar: '',
    personas: [],
    notas: '',
    aviso: null,
    repeticion: null,
    acuerdoDe: '',
    encargadaA: '',
    saltadas: [],
    hechas: [],
    completadaEn: null,
    creadoEn: '2027-01-01T10:00:00.000Z',
    actualizadoEn: '2027-01-01T10:00:00.000Z',
    ...de,
  };
};

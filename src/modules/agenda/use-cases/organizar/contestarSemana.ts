// Lo que se escribe en cada pregunta de la semana, puesto en su sitio.
//
// Está aparte de las pantallas porque se añade por dos caminos: con su botón, y al pasar a la
// pregunta siguiente con algo a medio añadir. Quien escribe «dentista el jueves» y pulsa
// «Siguiente» da por hecho que ya está, y no puede perderse callado.
import { igualar } from '@shared/services/contenido/palabras';

import { SIN_ORGANIZAR } from '../../models/apunte';
import type { Entendido } from '../entenderFrase';
import { LO_QUE_LLEVA_SIN_DECIR, SIN_CUANDO, type FormularioSemana } from './formularioSemana';

type Cambio = Partial<FormularioSemana>;
type Dicho = Omit<Entendido, 'sinTitulo'>;

/** Una clase se prepara antes que una predicación. */
const LO_DE_UNA_CLASE = 60;

const entre = (minutos: number, menos: number, mas: number): number =>
  Math.min(mas, Math.max(menos, minutos));

/** Cuándo es, tal como se ha dicho. El día puede ser otro: el que se acaba de tocar. */
const suCuando = ({ fechaFin, hora, repeticion, aviso }: Dicho, dia: string | null) => ({
  dia,
  fechaFin: dia !== null && fechaFin !== null && fechaFin > dia ? fechaFin : null,
  hora,
  repeticion: repeticion === null ? null : { ...repeticion, dias: [...repeticion.dias] },
  aviso,
});

export function conCompromiso(
  { compromisos }: Pick<FormularioSemana, 'compromisos'>,
  dicho: Dicho,
  dia: string | null,
  id: string,
): Cambio {
  const clase = dicho.clase ?? 'cita';
  return {
    frase: '',
    compromisos: [
      ...compromisos,
      {
        ...SIN_ORGANIZAR,
        ...suCuando(dicho, dia),
        id,
        clase,
        titulo: dicho.titulo,
        personas: [...dicho.personas],
        prioridad: dicho.prioridad,
        ...(clase === 'cita'
          ? { horaFin: dicho.horaFin, bloque: dicho.bloque, traslado: dicho.traslado }
          : { horaFin: null, lleva: dicho.lleva }),
      },
    ],
  };
}

/** `propuestas`, las que ya salen en la lista: escribir su nombre es elegirla. */
export function conPersona(
  { personas }: Pick<FormularioSemana, 'personas'>,
  escrito: string,
  propuestas: readonly { readonly id: string; readonly nombre: string }[],
): Cambio {
  const suya = igualar(escrito.trim());
  const clave = propuestas.find(({ nombre }) => igualar(nombre) === suya)?.id ?? suya;
  if (personas.some((una) => una.clave === clave)) return { nombre: '' };
  return {
    nombre: '',
    personas: [...personas, { clave, nombre: escrito.trim(), como: 'visita' }],
  };
}

export const conEnsenanza = (
  { ensenanzas }: Pick<FormularioSemana, 'ensenanzas'>,
  { titulo, fecha }: Dicho,
  clave: string,
): Cambio => ({
  tema: '',
  ensenanzas: [...ensenanzas, { clave, id: '', titulo, fecha, minutos: LO_DE_UNA_CLASE }],
});

export const conPendiente = (
  { pendientes }: Pick<FormularioSemana, 'pendientes'>,
  dicho: Dicho,
  clave: string,
): Cambio => ({
  tarea: '',
  pendientes: [
    ...pendientes,
    {
      ...SIN_CUANDO,
      ...suCuando(dicho, dicho.fecha),
      // Sin día, la hora no es de ninguno.
      hora: dicho.fecha === null ? null : dicho.hora,
      clave,
      id: '',
      titulo: dicho.titulo,
      personas: [...dicho.personas],
      minutos: entre(dicho.lleva ?? LO_QUE_LLEVA_SIN_DECIR, 5, 720),
      prioridad: dicho.prioridad ?? 'normal',
    },
  ],
});

/** Lo que se ha quedado escrito sin añadir en una pregunta, añadido. Vacío si no hay nada. */
export function conLoEscrito(
  form: FormularioSemana,
  {
    entender,
    entenderEnsenanza,
    propuestas,
    nuevoId,
  }: {
    readonly entender: (frase: string) => Dicho;
    readonly entenderEnsenanza: (frase: string) => Dicho;
    readonly propuestas: Parameters<typeof conPersona>[2];
    readonly nuevoId: () => string;
  },
): Cambio {
  const hay = (escrito: string): boolean => escrito.trim() !== '';
  if (form.paso === 'compromisos' && hay(form.frase)) {
    const dicho = entender(form.frase);
    return conCompromiso(form, dicho, dicho.fecha, nuevoId());
  }
  if (form.paso === 'personas' && hay(form.nombre))
    return conPersona(form, form.nombre, propuestas);
  if (form.paso === 'ensenanza' && hay(form.tema)) {
    return conEnsenanza(form, entenderEnsenanza(form.tema), nuevoId());
  }
  if (form.paso === 'pendientes' && hay(form.tarea)) {
    return conPendiente(form, entender(form.tarea), nuevoId());
  }
  return {};
}

/** ¿Se ha dicho algo en esta pregunta? */
export function seHaContestadoA(form: FormularioSemana): boolean {
  switch (form.paso) {
    case 'compromisos':
      return form.compromisos.length > 0 || form.frase.trim() !== '';
    case 'personas':
      return form.personas.length > 0 || form.nombre.trim() !== '';
    case 'ensenanza':
      return form.ensenanzas.length > 0 || form.tema.trim() !== '';
    case 'dios':
      return form.oracion !== null || form.estudio !== null;
    case 'pendientes':
      return form.pendientes.length > 0 || form.tarea.trim() !== '';
    case 'familia':
      return form.familia.length > 0;
    case 'propuesta':
      return true;
  }
}

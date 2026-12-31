// Lo que se está escribiendo, puesto en su día: con qué se junta, si cae fuera de sus horas y
// dónde más cabría.
//
// Se mira antes de guardar, y solo se dice. Quien apunta algo encima de otra cosa puede tener
// sus motivos.
import { diaDeLaSemanaDe, moverDia } from '@shared/i18n/calendario';
import { leerHora } from '@shared/services/notificaciones/programacion';

import { jornadaDe } from '../models/organizacion';
import { ambitoDe, type Renglon } from '../models/renglon';
import { diasEntre } from '../models/repeticion';
import { cambiarAMano, loQueSuele, type Ahora, type FormularioApunte } from './formularioApunte';
import { choquesCon } from './organizar/choques';
import { LO_QUE_LLEVA_SIN_DECIR } from './organizar/formularioSemana';
import { buscarHuecos, type Donde, type Hueco } from './organizar/huecos';
import { loOcupado } from './organizar/ocupado';
import { conQueHoras } from './organizar/planificar';
import { minutosEntre } from './organizar/prepararPredicacion';
import { enMinutos } from './organizar/ratos';

type Escrito = Pick<
  FormularioApunte,
  | 'clase'
  | 'titulo'
  | 'fecha'
  | 'fechaFin'
  | 'hora'
  | 'horaFin'
  | 'dura'
  | 'lugar'
  | 'encargadaA'
  | 'bloque'
  | 'ambito'
  | 'traslado'
  | 'lleva'
>;

/** Lo que se está escribiendo todavía no tiene identificador, y hace falta distinguirlo. */
const ESTE = 'este';
/** Un viaje de tres meses no se compara día a día. */
export const DIAS_QUE_SE_COMPARAN = 31;
const CUANTOS_SE_PROPONEN = 3;

/** Como lo enseñaría la agenda, un renglón por cada día que dure. */
function comoRenglones(escrito: Escrito): readonly Renglon[] {
  const { clase, titulo, fecha, fechaFin, lugar, ambito, bloque, traslado, lleva } = escrito;
  const hora = escrito.hora === '' ? null : leerHora(escrito.hora);
  const horaFin = clase === 'tarea' ? null : leerHora(escrito.horaFin);
  // A medio escribir no se sabe cuándo es, y lo que hace otro no ocupa a quien lo encarga.
  if (fecha === '' || (hora === null && escrito.hora !== '')) return [];
  if (clase === 'tarea' && escrito.encargadaA.trim() !== '') return [];
  const uno: Renglon = {
    de: clase,
    id: ESTE,
    dia: fecha,
    titulo,
    hora,
    horaFin,
    lugar: lugar.trim(),
    encargadaA: '',
    hecho: clase === 'tarea' ? false : null,
    tramo: null,
    deCadaDia: false,
    ...(ambito === null ? {} : { ambito }),
    ...(bloque === null ? {} : { bloque }),
    ...(traslado === null ? {} : { traslado }),
    ...(lleva === null ? {} : { lleva }),
  };
  const mas = fechaFin > fecha ? Math.min(DIAS_QUE_SE_COMPARAN, diasEntre(fecha, fechaFin)) : 0;
  // De algo de varios días sin hora no se sabe si quita tiempo: un ayuno no lo quita.
  if (mas === 0 || hora === null) return [uno];
  return Array.from({ length: mas + 1 }, (_, i) => ({
    ...uno,
    hora: i === 0 ? hora : null,
    horaFin: i === mas ? horaFin : null,
    tramo: { cual: i + 1, de: mas + 1 },
  }));
}

/** Con qué se junta lo que se escribe. */
export interface SeJunta {
  readonly con: Renglon;
  /** El día en que pasa: de un retiro, puede ser el segundo. */
  readonly dia: string;
  readonly clase: 'encima' | 'sinLlegar';
  /** Los que coinciden, o los que faltan para llegar. */
  readonly minutos: number;
  /** De lo que va antes no se sabe cuándo acaba. */
  readonly quizas: boolean;
  /** Lo otro va antes: es de allí de donde no da tiempo a llegar. */
  readonly vieneDe: boolean;
}

export interface LoQueEstorba {
  readonly seJunta: readonly SeJunta[];
  /** Cae en el día de descanso, en uno con el que no cuenta, o fuera de sus horas. */
  readonly fuera: 'descanso' | 'sinHoras' | 'horas' | null;
}

const NADA: LoQueEstorba = { seJunta: [], fuera: null };

/** Al cambiar algo no choca consigo mismo, ni se busca hueco como si siguiera en su sitio. */
const sinEl = (donde: Donde, id: string | undefined): Donde =>
  id === undefined
    ? donde
    : {
        ...donde,
        dias: new Map(
          [...donde.dias].map(([dia, suyos]) => [dia, suyos.filter((uno) => uno.id !== id)]),
        ),
      };

export interface ParaMirar {
  readonly donde: Donde;
  /** Ya ha dicho sus horas: de las que se suponen no se le dice que se sale. */
  readonly conHorario: boolean;
  /** El de lo que se está cambiando. */
  readonly id?: string | undefined;
}

export function loQueEstorba(escrito: Escrito, para: ParaMirar): LoQueEstorba {
  const { cuando } = para.donde;
  const { dias, horario } = sinEl(para.donde, para.id);
  const seJunta: SeJunta[] = [];
  let fuera: LoQueEstorba['fuera'] = null;
  comoRenglones(escrito).forEach((renglon, i) => {
    const dia = moverDia(renglon.dia, i);
    const [suyo] = loOcupado(new Map([[dia, [renglon]]]), dia);
    // De lo que ya pasó no hay nada que cambiar de hora.
    if (suyo === undefined || dia < cuando.hoy) return;
    if (dia === cuando.hoy && suyo.hasta <= cuando.ahora) return;
    for (const { clase, uno, otro, minutos, quizas } of choquesCon(suyo, loOcupado(dias, dia))) {
      const vieneDe = otro.id === ESTE;
      seJunta.push({ con: vieneDe ? uno : otro, dia, clase, minutos, quizas, vieneDe });
    }
    if (i > 0 || !para.conHorario || !esDeSuHorario(renglon)) return;
    const jornada = jornadaDe(horario, dia);
    if (jornada === null)
      fuera = horario.descanso === diaDeLaSemanaDe(dia) ? 'descanso' : 'sinHoras';
    else if (suyo.desde < enMinutos(jornada.desde) || suyo.hasta > enMinutos(jornada.hasta)) {
      fuera = 'horas';
    }
  });
  return seJunta.length === 0 && fuera === null ? NADA : { seJunta, fuera };
}

/** El horario es para lo de fuera: con la familia se está justo cuando se acaba. */
const esDeSuHorario = (renglon: Renglon): boolean => {
  const suyo = ambitoDe(renglon);
  return suyo !== 'familia' && suyo !== 'personal';
};

/** Lo que se le busca: lo que dura, lo que lleva o, sin decirlo, lo que suele. */
export const minutosQueOcupa = ({ clase, dura, lleva, bloque }: Escrito): number =>
  (clase === 'tarea' ? (lleva ?? LO_QUE_LLEVA_SIN_DECIR) : dura) || loQueSuele(bloque);

/** Hasta tres sitios donde cabe, los más cercanos a donde se quería. */
export function huecosPara(
  escrito: Escrito,
  { donde, id }: Pick<ParaMirar, 'donde' | 'id'>,
  /** Para seguir buscando: a partir de qué día. */
  desde: string = escrito.fecha,
): readonly Hueco[] {
  const { bloque, ambito, traslado } = escrito;
  const suyo = ambitoDe({
    de: escrito.clase,
    ...(ambito === null ? {} : { ambito }),
    ...(bloque === null ? {} : { bloque }),
  });
  const hora = leerHora(escrito.hora);
  const sinSuyo = sinEl(donde, id);
  // Lo de Dios y lo de la familia cabe también fuera de la jornada.
  const de = suyo === 'personal' ? 'dios' : suyo === 'familia' ? 'familia' : 'persona';
  return buscarHuecos(
    { ...sinSuyo, horario: conQueHoras({ de }, donde.horario) },
    {
      dia: desde,
      minutos: minutosQueOcupa(escrito),
      cerca: hora === null ? null : enMinutos(hora),
      // Uno más, por si el primero es donde ya está.
      cuantos: CUANTOS_SE_PROPONEN + 1,
      traslado: escrito.clase === 'cita' ? (traslado ?? 0) : 0,
    },
  )
    .filter((hueco) => hueco.dia !== escrito.fecha || hueco.hora !== hora)
    .slice(0, CUANTOS_SE_PROPONEN);
}

/** Se pone en ese sitio. Queda a mano: la frase ya no lo mueve. */
export const enEseHueco = (
  valores: FormularioApunte,
  { dia, hora, horaFin }: Hueco,
  cuando: Ahora,
): FormularioApunte =>
  cambiarAMano(
    valores,
    {
      fecha: dia,
      hora,
      // De una tarea se guarda lo que lleva: sin eso no ocuparía el hueco que se le ha buscado.
      ...(valores.clase === 'tarea' ? { lleva: minutosEntre(hora, horaFin) } : { horaFin }),
    },
    cuando,
  );

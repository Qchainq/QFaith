// Lo que hay en el formulario de la agenda, tal como se escribe.
//
// Casi nadie rellena un formulario para apuntarse un café. Se escribe la frase y los datos
// se ponen solos; quien quiera los cambia. Lo que se cambia a mano se queda: seguir
// escribiendo la frase ya no lo toca.
import { z } from 'zod';

import { diaDeLaSemanaDe, moverDia } from '@shared/i18n/calendario';
import { proximoAvisoDe } from '@modules/notificaciones/use-cases/recordatoriosDeAgenda';
import { ErrorApp } from '@shared/errores/erroresApp';
import {
  AMBITOS,
  ANTELACIONES,
  BLOQUES,
  EL_ULTIMO,
  esquemaAntelacion,
  esquemaRepeticion,
  PRIORIDADES,
} from '@shared/services/contenido/agenda';
import type { ClaseDeBloque, Repeticion } from '@shared/services/contenido/agenda';
import { aHora, aMinutoDelDia, leerHora } from '@shared/services/notificaciones/programacion';
import type { RecordatorioPedido } from '@shared/services/notificaciones/servicioNotificaciones';

import {
  CLASES,
  diasDeMas,
  loDeOrganizar,
  SIN_ORGANIZAR,
  type Apunte,
  type BorradorApunte,
} from '../models/apunte';
import { diasEntre, ordenDe } from '../models/repeticion';
import { entenderFrase, type CuandoSeEscribe } from './entenderFrase';

const CAMPOS = [
  'clase',
  'titulo',
  'fecha',
  'fechaFin',
  'hora',
  'horaFin',
  'lugar',
  'personas',
  'notas',
  'aviso',
  'repeticion',
  'ambito',
  'prioridad',
  'bloque',
  'traslado',
  'lleva',
  'esperaA',
  'preparaA',
] as const;
type Campo = (typeof CAMPOS)[number];

export const esquemaFormularioApunte = z.object({
  /** Vacía si se está cambiando algo que ya estaba. */
  frase: z.string(),
  /** De qué se parte: lo que vale si la frase no dice otra cosa. */
  partida: z.object({ clase: z.enum(CLASES), fecha: z.string() }),
  clase: z.enum(CLASES),
  titulo: z.string(),
  /** `AAAA-MM-DD`, o vacía si no tiene día. */
  fecha: z.string(),
  /** Vacía si acaba el mismo día. */
  fechaFin: z.string(),
  /** Tal como se escribe. Vacía es todo el día. */
  hora: z.string(),
  horaFin: z.string(),
  /**
   * Los minutos que dura, para que la cita que se cambia de hora siga durando lo mismo.
   * Aparte de `horaFin`: mientras se teclea «17:3» no hay de dónde sacarlo.
   */
  dura: z.number().int().nullable(),
  lugar: z.string(),
  /** Separadas con comas. */
  personas: z.string(),
  notas: z.string(),
  aviso: esquemaAntelacion.nullable(),
  repeticion: esquemaRepeticion.nullable(),
  /** No se escriben aquí: se llevan para no perderlos al guardar. */
  acuerdoDe: z.string().default(''),
  accionDe: z.string().default(''),
  /** A quién se le encarga una tarea. */
  encargadaA: z.string().default(''),
  // Lo de organizarse. Lo que se dejó a medias antes de que existiera no lo dice.
  ambito: z.enum(AMBITOS).nullable().default(null),
  prioridad: z.enum(PRIORIDADES).nullable().default(null),
  bloque: z.enum(BLOQUES).nullable().default(null),
  /** En minutos, los dos. */
  traslado: z.number().int().nullable().default(null),
  lleva: z.number().int().nullable().default(null),
  /** Los identificadores de las tareas que van antes. */
  esperaA: z.array(z.string()).default([]),
  /** No se escribe aquí: la lleva un rato que se apartó para prepararla. */
  preparaA: z.string().default(''),
  /** El aviso lo dice la frase: ya no es una propuesta. */
  avisoPedido: z.boolean().default(false),
  /** Lo que se ha cambiado a mano. */
  aMano: z.array(z.enum(CAMPOS)),
});
export type FormularioApunte = z.infer<typeof esquemaFormularioApunte>;
/** Lo que se puede poner a mano, o traer puesto de otra pantalla. */
export type DatosDeApunte = Pick<FormularioApunte, Campo>;
type Datos = DatosDeApunte;

/** Lo que dura una cita mientras no se diga otra cosa. */
const LO_QUE_DURA = 60;
/** Y lo que uno se suele apartar para cada cosa. */
const DURA_UN_BLOQUE: Readonly<Partial<Record<ClaseDeBloque, number>>> = {
  oracion: 30,
  familia: 120,
};
export const loQueSuele = (bloque: ClaseDeBloque | null): number =>
  (bloque === null ? undefined : DURA_UN_BLOQUE[bloque]) ?? LO_QUE_DURA;

/** El que se propone para una cita, y los que siguen si es tan pronto que ya habría pasado. */
const AVISOS_DE_CITA: readonly number[] = [30, 10, 0];
/** A lo que uno se aparta en casa no hay que ir. */
const AVISOS_DE_UN_BLOQUE: readonly number[] = [10, 0];
const UN_DIA = 1440;

/** El momento en que se escribe: el día y los minutos que han pasado de él. */
export type Ahora = Pick<CuandoSeEscribe, 'hoy' | 'ahora'>;

/** Con hora se avisa. Sin ella no se sabe cuándo, y hay que pedirlo. */
function avisoSupuesto(
  {
    clase,
    fecha,
    hora,
    repeticion,
    bloque,
    traslado,
  }: Pick<Datos, 'clase' | 'fecha' | 'hora' | 'repeticion' | 'bloque' | 'traslado'>,
  { hoy, ahora }: Ahora,
): number | null {
  if (hora === '') return null;
  if (clase === 'tarea') return 0;
  // Para «un café en un cuarto de hora», media hora antes no sirve. De lo que se repite
  // sí: el de hoy no llega, y todos los demás sí.
  const empieza = fecha === hoy && repeticion === null ? enMinutos(hora) : null;
  const deSuyo = bloque === null ? AVISOS_DE_CITA : AVISOS_DE_UN_BLOQUE;
  const [suyo = 0] = deSuyo;
  // Si se tarda una hora en llegar, media hora antes ya es tarde.
  const conCamino = ANTELACIONES.find((aviso) => aviso !== null && aviso >= (traslado ?? 0)) ?? 0;
  const avisos = conCamino > suyo ? [conCamino, ...deSuyo] : deSuyo;
  const llega = avisos.find((aviso) => empieza === null || empieza - aviso > ahora);
  return llega ?? avisos[0] ?? 0;
}

const SIN_NADA = {
  frase: '',
  titulo: '',
  fechaFin: '',
  hora: '',
  horaFin: '',
  dura: LO_QUE_DURA,
  lugar: '',
  personas: '',
  notas: '',
  aviso: null,
  repeticion: null,
  acuerdoDe: '',
  accionDe: '',
  encargadaA: '',
  avisoPedido: false,
  ...SIN_ORGANIZAR,
} as const;

/** `con`: es con esa persona, lo diga la frase o no. */
export const formularioNuevo = (
  partida: FormularioApunte['partida'],
  con = '',
): FormularioApunte => ({
  ...SIN_NADA,
  ...partida,
  personas: con,
  aMano: con === '' ? [] : ['personas'],
  partida,
});

/**
 * Uno nuevo con algo ya puesto: un hueco que se ha elegido, para qué es. La frase no lo toca.
 * `accionDe`, si es la acción de un día de un plan.
 */
export const formularioConEsto = (
  partida: FormularioApunte['partida'],
  yaSabido: Partial<DatosDeApunte>,
  cuando: Ahora,
  accionDe = '',
): FormularioApunte => ({
  ...cambiarAMano(formularioNuevo(partida), yaSabido, cuando),
  accionDe,
});

/** Lo guardado, como se escribe. De lo que se repite, la vez que se está cambiando. */
export function formularioDe(apunte: Apunte, dia: string): FormularioApunte {
  const mas = diasDeMas(apunte);
  const fecha = apunte.fecha === null ? '' : dia;
  // De diez a dos acaba al día siguiente, pero nadie lo piensa como dos días.
  const unaNoche = mas === 1 && (apunte.horaFin ?? '99') < (apunte.hora ?? '');
  return {
    ...SIN_NADA,
    partida: { clase: apunte.clase, fecha },
    clase: apunte.clase,
    titulo: apunte.titulo,
    fecha,
    fechaFin: mas === 0 || unaNoche || fecha === '' ? '' : moverDia(fecha, mas),
    hora: apunte.hora ?? '',
    horaFin: apunte.horaFin ?? '',
    // Si no se dijo cuándo acaba, no se le inventa por cambiarla de hora.
    dura: apunte.hora === null ? LO_QUE_DURA : loQueDura(apunte.hora, apunte.horaFin ?? ''),
    lugar: apunte.lugar,
    personas: apunte.personas.join(', '),
    notas: apunte.notas,
    aviso: apunte.aviso,
    repeticion: apunte.repeticion,
    acuerdoDe: apunte.acuerdoDe,
    accionDe: apunte.accionDe ?? '',
    encargadaA: apunte.encargadaA,
    ...loDeOrganizar(apunte),
    // Todo es suyo: cambiar una cosa no puede mover las demás por su cuenta.
    aMano: [...CAMPOS],
  };
}

const enMinutos = (escrita: string): number | null => {
  const leida = leerHora(escrita);
  return leida === null ? null : aMinutoDelDia(leida);
};

/** Los minutos que dura, contando con que puede acabar pasada la medianoche. */
function loQueDura(hora: string, horaFin: string): number | null {
  const [empieza, acaba] = [enMinutos(hora), enMinutos(horaFin)];
  return empieza === null || acaba === null ? null : (acaba - empieza + UN_DIA) % UN_DIA;
}

/** La hora tantos minutos después, o vacía si no se entiende. */
export function horaMas(hora: string, minutos: number): string {
  const empieza = enMinutos(hora);
  return empieza === null ? '' : aHora(empieza + minutos);
}

/** Lo que se cambia a mano, y lo que cambia con ello. */
export function cambiarAMano(
  valores: FormularioApunte,
  cambio: Partial<Datos>,
  cuando: Ahora,
): FormularioApunte {
  const aMano = CAMPOS.filter((campo) => campo in cambio || valores.aMano.includes(campo));
  const nuevo: FormularioApunte = { ...valores, ...cambio, aMano };
  if ('bloque' in cambio && !aMano.includes('horaFin')) nuevo.dura = loQueSuele(nuevo.bloque);

  // Una cita es siempre de algún día.
  if (nuevo.clase === 'cita' && nuevo.fecha === '')
    nuevo.fecha = valores.partida.fecha || cuando.hoy;

  if ('horaFin' in cambio) {
    // A medio escribir no se sabe, y se queda lo que duraba.
    nuevo.dura =
      nuevo.horaFin === '' ? null : (loQueDura(nuevo.hora, nuevo.horaFin) ?? valores.dura);
  } else if (nuevo.clase === 'tarea' || nuevo.hora === '') {
    nuevo.horaFin = '';
  } else if (nuevo.dura !== null && enMinutos(nuevo.hora) !== null) {
    nuevo.horaFin = horaMas(nuevo.hora, nuevo.dura);
  }

  if (!('fechaFin' in cambio) && valores.fechaFin !== '') {
    // El retiro que se mueve de día dura los mismos.
    nuevo.fechaFin =
      nuevo.clase === 'tarea' || nuevo.fecha === '' || valores.fecha === ''
        ? ''
        : moverDia(nuevo.fecha, diasEntre(valores.fecha, valores.fechaFin));
  }
  if ('fecha' in cambio && !('repeticion' in cambio)) {
    nuevo.repeticion = conSuDia(valores.repeticion, valores.fecha, nuevo.fecha);
  }
  if (seProponeAviso(nuevo)) nuevo.aviso = avisoSupuesto(nuevo, cuando);
  return conRepeticionDe(nuevo);
}

/** Nadie lo ha pedido: se propone, y cambia con lo demás. */
const seProponeAviso = ({
  aMano,
  avisoPedido,
}: Pick<FormularioApunte, 'aMano' | 'avisoPedido'>): boolean =>
  !avisoPedido && !aMano.includes('aviso');

const esDeLosUltimosDelMes = (dia: string): boolean =>
  moverDia(dia, 7).slice(0, 7) !== dia.slice(0, 7);

/** «El primer domingo» lo dice el día: si cambia, cambia con él. */
function conRepeticionDe(valores: FormularioApunte): FormularioApunte {
  const { fecha, repeticion } = valores;
  if (repeticion === null) return valores;
  // Sin día no hay desde cuándo.
  if (fecha === '') return { ...valores, repeticion: null };
  if (repeticion.orden === null) return valores;
  // El cuarto viernes puede ser también el último: si se dijo «el último», lo sigue siendo.
  const orden =
    repeticion.orden === EL_ULTIMO && esDeLosUltimosDelMes(fecha) ? EL_ULTIMO : ordenDe(fecha);
  return { ...valores, repeticion: { ...repeticion, orden } };
}

/**
 * Lo de cada martes que se pasa al miércoles es de cada miércoles, y lo de martes y jueves, de
 * miércoles y jueves. Si el nuevo ya era uno de los suyos solo cambia desde cuándo: a lo de
 * lunes a viernes que empieza otro día no se le quita ninguno.
 */
function conSuDia(repeticion: Repeticion | null, antes: string, ahora: string): Repeticion | null {
  if (repeticion === null || antes === '' || ahora === '') return repeticion;
  const [deja, toma] = [diaDeLaSemanaDe(antes), diaDeLaSemanaDe(ahora)];
  const { dias } = repeticion;
  return dias.includes(deja) && !dias.includes(toma)
    ? { ...repeticion, dias: dias.map((dia) => (dia === deja ? toma : dia)).sort() }
    : repeticion;
}

/** Pone lo que dice la frase en todo lo que no se haya cambiado a mano. */
export function conFrase(
  valores: FormularioApunte,
  frase: string,
  cuando: Omit<CuandoSeEscribe, 'dia' | 'elegida' | 'bloque'>,
): FormularioApunte {
  const { partida, aMano } = valores;
  const esSuyo = (campo: Campo): boolean => aMano.includes(campo);
  const dicho = entenderFrase(frase, {
    ...cuando,
    dia: partida.fecha || cuando.hoy,
    elegida: esSuyo('clase') ? valores.clase : undefined,
    bloque: esSuyo('bloque') ? valores.bloque : null,
    siNoSeSabe: cuando.siNoSeSabe ?? partida.clase,
  });

  const clase = esSuyo('clase') ? valores.clase : (dicho.clase ?? partida.clase);
  const bloque = esSuyo('bloque') ? valores.bloque : dicho.bloque;
  const hora = esSuyo('hora') ? valores.hora : (dicho.hora ?? '');
  // Lo que tiene hora es de algún día, aunque no se diga cuál.
  const siNoSeDice = hora !== '' || clase === 'cita' ? cuando.hoy : '';
  const fecha = dicho.fecha ?? (partida.fecha || siNoSeDice);
  const entendido: Datos = {
    ...SIN_ORGANIZAR,
    clase,
    // «De 6:30 a 7:00», con el bloque ya elegido: se llama como él.
    titulo: dicho.sinTitulo && bloque !== null ? '' : dicho.titulo,
    fecha,
    fechaFin: dicho.fechaFin !== null && dicho.fechaFin > fecha ? dicho.fechaFin : '',
    hora,
    horaFin: clase === 'tarea' ? '' : (dicho.horaFin ?? horaMas(hora, loQueSuele(bloque))),
    lugar: '',
    personas: dicho.personas.join(', '),
    notas: '',
    aviso: dicho.aviso,
    repeticion: dicho.repeticion,
    bloque: dicho.bloque,
    prioridad: dicho.prioridad,
    traslado: dicho.traslado,
    lleva: dicho.lleva,
  };
  const suyo = Object.fromEntries(aMano.map((campo) => [campo, valores[campo]]));
  const avisoPedido = dicho.aviso !== null;
  const puesto = { ...valores, ...entendido, ...suyo, frase, avisoPedido };
  if (seProponeAviso(puesto)) puesto.aviso = avisoSupuesto(puesto, cuando);
  return conRepeticionDe({
    ...puesto,
    dura: esSuyo('horaFin')
      ? valores.dura
      : (loQueDura(hora, puesto.horaFin) ?? loQueSuele(bloque)),
  });
}

// ── Qué se apunta ────────────────────────────────────────────────────────

/** Un rato apartado se guarda como una cita, y se elige como otra cosa: a una cita se va. */
export const QUE_SE_APUNTA = ['cita', 'bloque', 'tarea'] as const;
export type QueSeApunta = (typeof QUE_SE_APUNTA)[number];

export const queEs = ({ clase, bloque }: Pick<Datos, 'clase' | 'bloque'>): QueSeApunta =>
  clase === 'tarea' ? 'tarea' : bloque === null ? 'cita' : 'bloque';

/** Lo elige a mano. La frase se vuelve a leer: de una tarea dice cosas que de una cita no. */
export function elegirQue(
  valores: FormularioApunte,
  que: QueSeApunta,
  cuando: Parameters<typeof conFrase>[2],
): FormularioApunte {
  if (que === queEs(valores)) return valores;
  // De un rato para preparar una predicación se vuelve a él, y no a otro.
  const suBloque = valores.preparaA === '' ? 'oracion' : 'preparacion';
  const nuevo = cambiarAMano(
    valores,
    {
      clase: que === 'tarea' ? 'tarea' : 'cita',
      bloque: que === 'bloque' ? suBloque : null,
    },
    cuando,
  );
  return valores.frase === '' ? nuevo : conFrase(nuevo, valores.frase, cuando);
}

export interface LoSobrentendido {
  /** El nombre del bloque elegido, en el idioma de la persona. */
  readonly nombreDelBloque: string;
  /** Lo que se tardó otra vez en ir a ese sitio. */
  readonly traslado: number | null;
  /** A esa hora ha pedido que no suene nada. */
  readonly enSilencio?: (valores: FormularioApunte) => boolean;
}

/**
 * Lo escrito, con lo que se sobrentiende: es lo que se ve y lo que se guarda. Se calcula aparte
 * para que cambie con lo que lo decía: al pasar de oración a estudio, el nombre también pasa.
 */
export function conLoSobrentendido(
  valores: FormularioApunte,
  { nombreDelBloque, traslado, enSilencio }: LoSobrentendido,
  cuando: Ahora,
): FormularioApunte {
  const { aMano } = valores;
  const puesto = { ...valores };
  if (valores.titulo.trim() === '' && valores.bloque !== null) puesto.titulo = nombreDelBloque;
  if (valores.clase === 'cita' && valores.hora !== '' && !aMano.includes('traslado')) {
    puesto.traslado ??= traslado;
  }
  if (seProponeAviso(valores)) {
    puesto.aviso = avisoSupuesto(puesto, cuando);
    // Orar a las seis y media, antes de que suene nada: no se propone un aviso que no sonaría.
    if (puesto.bloque !== null && enSilencio?.(puesto) === true) puesto.aviso = null;
  }
  return puesto;
}

/** El próximo aviso de lo escrito, o nada si no lo hay o todavía no se entiende cuándo es. */
export function avisoDe(valores: FormularioApunte, ahora: Date): RecordatorioPedido | undefined {
  const { clase, fecha, hora, aviso, repeticion } = valores;
  const leida = hora === '' ? null : leerHora(hora);
  if (fecha === '' || (hora !== '' && leida === null)) return undefined;
  return proximoAvisoDe(
    {
      id: 'este',
      clase,
      fecha,
      hora: leida,
      aviso,
      repeticion,
      saltadas: [],
      hechas: [],
      completadaEn: null,
    },
    ahora,
  );
}

/** Lo que se guarda. Lanza si una hora no se entiende: callarlo sería perderla. */
export function borradorDe(valores: FormularioApunte): BorradorApunte {
  const horaLeida = (escrita: string): string | null => {
    if (escrita.trim() === '') return null;
    const leida = leerHora(escrita);
    if (leida !== null) return leida;
    throw new ErrorApp({
      codigo: 'APUNTE_INVALIDO',
      categoria: 'validacion',
      claveMensaje: 'agenda.errores.hora',
      puedeReintentarse: false,
    });
  };
  return {
    clase: valores.clase,
    titulo: valores.titulo,
    fecha: valores.fecha === '' ? null : valores.fecha,
    fechaFin: valores.fechaFin === '' ? null : valores.fechaFin,
    hora: horaLeida(valores.hora),
    horaFin: horaLeida(valores.horaFin),
    lugar: valores.lugar,
    personas: valores.personas.split(','),
    notas: valores.notas,
    aviso: valores.aviso,
    repeticion: valores.repeticion,
    acuerdoDe: valores.acuerdoDe,
    ...(valores.accionDe === '' ? {} : { accionDe: valores.accionDe }),
    encargadaA: valores.encargadaA,
    ...loDeOrganizar(valores),
    // Un rato que ya es para la familia no cuenta como tiempo de preparar el sermón.
    preparaA: valores.bloque === 'preparacion' ? valores.preparaA : '',
  };
}

// ── Cada cuánto, como se elige ───────────────────────────────────────────

export const FORMAS = [
  'nunca',
  'dia',
  'laborables',
  'semana',
  'dosSemanas',
  'mes',
  'mesPorOrden',
  'ano',
] as const;
export type Forma = (typeof FORMAS)[number];

const LABORABLES = [1, 2, 3, 4, 5];

/** La que se elige con un toque, para ese día. */
export function repeticionDe(forma: Forma, fecha: string): Repeticion | null {
  const una = { intervalo: 1, dias: [], orden: null, hasta: null };
  switch (forma) {
    case 'nunca':
      return null;
    case 'dia':
      return { ...una, cada: 'dia' };
    case 'laborables':
      return { ...una, cada: 'semana', dias: LABORABLES };
    case 'semana':
      return { ...una, cada: 'semana', dias: [diaDeLaSemanaDe(fecha)] };
    case 'dosSemanas':
      return { ...una, cada: 'semana', intervalo: 2, dias: [diaDeLaSemanaDe(fecha)] };
    case 'mes':
      return { ...una, cada: 'mes' };
    case 'mesPorOrden':
      return { ...una, cada: 'mes', orden: ordenDe(fecha) };
    case 'ano':
      return { ...una, cada: 'ano' };
  }
}

/** Cuál de esas es, o `null` si es otra: cada tres meses, dicho en la frase. */
export function formaDe(repeticion: Repeticion | null): Forma | null {
  if (repeticion === null) return 'nunca';
  const { cada, intervalo, dias, orden } = repeticion;
  if (cada === 'semana') {
    if (intervalo > 2) return null;
    if (intervalo === 2) return 'dosSemanas';
    return [...dias].sort().join() === LABORABLES.join() ? 'laborables' : 'semana';
  }
  if (intervalo > 1) return null;
  if (cada === 'mes') return orden === null ? 'mes' : 'mesPorOrden';
  return cada;
}

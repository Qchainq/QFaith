// Lo que se contesta al preparar la semana, y lo que se pide poner con ello.
//
// Seis preguntas, una por pantalla, y ninguna obligatoria: quien solo quiere apartar un rato con
// su familia contesta esa. Se guarda a medias como cualquier formulario, porque preparar una
// semana se hace en el autobús.
import { z } from 'zod';

import { diaDeLaSemanaDe, moverDia } from '@shared/i18n/calendario';
import {
  esquemaAntelacion,
  esquemaDia,
  esquemaHora,
  esquemaRepeticion,
  LO_DE_ORGANIZAR,
  PRIORIDADES,
  type Prioridad,
} from '@shared/services/contenido/agenda';
import { leerHora } from '@shared/services/notificaciones/programacion';

import { CLASES, SIN_ORGANIZAR, type Apunte, type BorradorApunte } from '../../models/apunte';
import {
  DIAS_DE_LA_SEMANA,
  diasDeLaSemana,
  type ContenidoHorario,
} from '../../models/organizacion';
import { diasEnQueCae } from '../../models/repeticion';
import { diasDe, MOMENTOS, type Donde } from './huecos';
import { crearLoQueEspera } from './esperas';
import { planificar, type Plan, type PorPoner } from './planificar';
import { minutosEntre, repartirPreparacion } from './prepararPredicacion';

export const PASOS_DE_LA_SEMANA = [
  'compromisos',
  'personas',
  'ensenanza',
  'dios',
  'pendientes',
  'familia',
  'propuesta',
] as const;
export type PasoDeLaSemana = (typeof PASOS_DE_LA_SEMANA)[number];

/** Cómo se acompaña a alguien. Lo que se hace desde casa no necesita hora. */
export const COMO_SE_ACOMPANA = ['visita', 'cafe', 'llamada', 'mensaje'] as const;
export type ComoSeAcompana = (typeof COMO_SE_ACOMPANA)[number];
export const LO_QUE_LLEVA_ACOMPANAR: Readonly<Record<ComoSeAcompana, number>> = {
  visita: 60,
  cafe: 60,
  llamada: 20,
  mensaje: 5,
};

/** A media tarde: ni a la hora de comer ni a la de cenar. */
const HORA_DE_VISITA = 17 * 60;

const esquemaMomento = z.enum(MOMENTOS);
const minutos = z.number().int().min(5).max(720);
/** De 1, lunes, a 7, domingo. */
const diaDeLaSemana = z.number().int().min(1).max(DIAS_DE_LA_SEMANA);

const esquemaRatoConDios = z.object({
  dias: z.array(diaDeLaSemana),
  /** Tal como se escribe. Vacía, se busca una. */
  hora: z.string(),
  momento: esquemaMomento,
  minutos,
});
export type RatoConDios = z.infer<typeof esquemaRatoConDios>;

/** Cuándo es, si se ha dicho al escribirlo. Sin día, el que mejor venga. */
const esquemaCuando = z.object({
  dia: esquemaDia.nullable(),
  /** Si dura varios días. */
  fechaFin: esquemaDia.nullable(),
  hora: esquemaHora.nullable(),
  horaFin: esquemaHora.nullable(),
  repeticion: esquemaRepeticion.nullable(),
  /** Cuánto antes se quiere el aviso, si se ha pedido. */
  aviso: esquemaAntelacion.nullable(),
});
export type Cuando = z.infer<typeof esquemaCuando>;

export const SIN_CUANDO: Cuando = {
  dia: null,
  fechaFin: null,
  hora: null,
  horaFin: null,
  repeticion: null,
  aviso: null,
};

export const esquemaFormularioSemana = z.object({
  lunes: esquemaDia,
  /** Una por cada vez que se prepara: si se corta al guardar, seguir no repite nada. */
  vez: z.string(),
  paso: z.enum(PASOS_DE_LA_SEMANA),
  /** Los que se añaden: los que ya estaban en la agenda siguen en ella. */
  compromisos: z.array(
    esquemaCuando.extend({
      id: z.string(),
      clase: z.enum(CLASES),
      titulo: z.string(),
      personas: z.array(z.string()),
      ambito: LO_DE_ORGANIZAR.ambito,
      bloque: LO_DE_ORGANIZAR.bloque,
      prioridad: LO_DE_ORGANIZAR.prioridad,
      traslado: LO_DE_ORGANIZAR.traslado,
      lleva: LO_DE_ORGANIZAR.lleva,
    }),
  ),
  /** Lo que se está escribiendo y todavía no se ha añadido. */
  frase: z.string(),
  personas: z.array(
    z.object({ clave: z.string(), nombre: z.string(), como: z.enum(COMO_SE_ACOMPANA) }),
  ),
  nombre: z.string(),
  /** Para cuáles se aparta tiempo, y cuánto. Las que no están en Predicaciones, sin `id`. */
  ensenanzas: z.array(
    z.object({
      clave: z.string(),
      id: z.string(),
      titulo: z.string(),
      fecha: esquemaDia.nullable(),
      minutos,
    }),
  ),
  /** La que se está escribiendo. */
  tema: z.string(),
  oracion: esquemaRatoConDios.nullable(),
  estudio: esquemaRatoConDios.nullable(),
  /** Que lo de Dios quede apuntado todas las semanas, y no solo esta. */
  diosCadaSemana: z.boolean(),
  /** Tareas que ya estaban, y las que se añaden, con el identificador vacío. */
  pendientes: z.array(
    esquemaCuando.extend({
      clave: z.string(),
      id: z.string(),
      titulo: z.string(),
      minutos,
      prioridad: z.enum(PRIORIDADES),
      personas: z.array(z.string()),
    }),
  ),
  tarea: z.string(),
  familia: z.array(
    z.object({ clave: z.string(), dia: diaDeLaSemana, momento: esquemaMomento, minutos }),
  ),
  familiaCadaSemana: z.boolean(),
  /** El día que se descansa. `null`, ninguno. */
  descanso: diaDeLaSemana.nullable(),
  ajustes: z.record(
    z.string(),
    z.object({
      quitada: z.boolean().optional(),
      dia: esquemaDia.optional(),
      hora: esquemaHora.optional(),
    }),
  ),
});
export type FormularioSemana = z.infer<typeof esquemaFormularioSemana>;

export const semanaEnBlanco = (
  lunes: string,
  vez: string,
  { descanso }: Pick<ContenidoHorario, 'descanso'>,
): FormularioSemana => ({
  lunes,
  vez,
  paso: 'compromisos',
  compromisos: [],
  frase: '',
  personas: [],
  nombre: '',
  ensenanzas: [],
  tema: '',
  oracion: null,
  estudio: null,
  diosCadaSemana: false,
  pendientes: [],
  tarea: '',
  familia: [],
  familiaCadaSemana: false,
  descanso,
  ajustes: {},
});

/** Cómo se llama cada cosa en la agenda. Los pone la pantalla, en el idioma de la persona. */
export interface Titulos {
  readonly oracion: string;
  readonly estudio: string;
  readonly familia: string;
  readonly pendientes: string;
  readonly acompanar: (como: ComoSeAcompana, nombre: string) => string;
  readonly preparar: (titulo: string) => string;
}

export interface ParaPonerla {
  readonly donde: Donde;
  readonly apuntes: readonly Apunte[];
  readonly predicaciones: readonly {
    readonly id: string;
    readonly titulo: string;
    readonly fecha: string | null;
  }[];
  readonly horario: Pick<ContenidoHorario, 'preparacion'>;
  readonly titulos: Titulos;
}

const EN_BLANCO = {
  ...SIN_ORGANIZAR,
  lugar: '',
  personas: [],
  notas: '',
  aviso: null,
  acuerdoDe: '',
  encargadaA: '',
} as const satisfies Partial<BorradorApunte>;

/** Con una hora concreta se recuerda; de lo que se aparta para uno mismo basta diez minutos antes. */
const AVISO_DE_CITA = 30;
const AVISO_DE_UN_RATO = 10;
/** De lo que se apunta sin decir cuánto. */
const LO_DE_UNA_HORA = 60;

type Puesta = Pick<PorPoner, 'dias' | 'minutos' | 'hora' | 'talCual'>;

/** Lo que se ha dicho con su día va ese día: dure varios o se repita, se guarda como se dijo. */
function enSuDia(
  { dia, fechaFin, hora, horaFin, repeticion }: Omit<Cuando, 'dia'> & { readonly dia: string },
  minutosSuyos: number,
  { desde, hasta }: { readonly desde: string; readonly hasta: string },
): Puesta {
  const suyo = { minutos: minutosSuyos, hora };
  if (fechaFin === null && repeticion === null) return { ...suyo, dias: [dia] };
  const seVen =
    repeticion === null
      ? diasDe(dia, fechaFin ?? dia)
      : diasEnQueCae({ fecha: dia, repeticion, saltadas: [] }, desde, hasta);
  return {
    ...suyo,
    // Si empieza otra semana, se enseña el primero.
    dias: seVen.length === 0 ? [dia] : seVen,
    talCual: { fecha: dia, fechaFin, horaFin, repeticion },
  };
}

/** Todo lo que se ha contestado, como cosas que poner en la semana. */
export function loQueSePide(
  form: FormularioSemana,
  { donde, apuntes, predicaciones, horario, titulos }: ParaPonerla,
): readonly PorPoner[] {
  const { hoy } = donde.cuando;
  const dias = diasDeLaSemana(form.lunes, hoy);
  const domingo = moverDia(form.lunes, DIAS_DE_LA_SEMANA - 1);
  const laSemana = { desde: dias[0] ?? hoy, hasta: domingo };
  /**
   * Los que quedan de esos. Lo de todas las semanas, si en esta ya han pasado, empieza la que
   * viene. Lo de solo esta, si se dejó a medias y se pasó el día, se queda sin sitio y se dice.
   */
  const suyos = (cuales: readonly number[], cadaSemana: boolean): readonly string[] => {
    const quedan = dias.filter((dia) => cuales.includes(diaDeLaSemanaDe(dia)));
    return quedan.length > 0 || !cadaSemana
      ? quedan
      : cuales.map((cual) => moverDia(domingo, cual));
  };
  const sinDescanso = dias.filter((dia) => diaDeLaSemanaDe(dia) !== form.descanso);

  const compromisos = form.compromisos.map((uno): PorPoner => {
    const { id, clase, titulo, dia, hora, horaFin, personas, aviso } = uno;
    const { ambito, bloque, prioridad, traslado, lleva } = uno;
    const dura =
      clase === 'cita' && hora !== null ? minutosEntre(hora, horaFin) : (lleva ?? LO_DE_UNA_HORA);
    return {
      clave: `compromiso:${id}`,
      de: 'compromiso',
      borrador: {
        ...EN_BLANCO,
        clase,
        titulo,
        personas,
        ambito,
        bloque,
        prioridad,
        traslado,
        lleva,
        aviso: aviso ?? (clase === 'tarea' ? null : AVISO_DE_CITA),
      },
      ...(dia === null
        ? {
            minutos: dura,
            dias: sinDescanso,
            ...(clase === 'tarea' ? { sinHora: true as const } : hora === null ? {} : { hora }),
          }
        : enSuDia({ ...uno, dia }, dura, laSemana)),
    };
  });

  const conDios = (['oracion', 'estudio'] as const).flatMap((cual): PorPoner[] => {
    const rato = form[cual];
    if (rato === null || rato.dias.length === 0) return [];
    const hora = leerHora(rato.hora);
    return [
      {
        clave: `dios:${cual}`,
        de: 'dios',
        borrador: {
          ...EN_BLANCO,
          clase: 'cita',
          titulo: titulos[cual],
          bloque: cual,
          aviso: AVISO_DE_UN_RATO,
        },
        minutos: rato.minutos,
        dias: suyos(rato.dias, form.diosCadaSemana),
        momento: rato.momento,
        ...(hora === null ? {} : { hora }),
        aLaVez: { cadaSemana: form.diosCadaSemana, hasta: domingo, cuales: rato.dias },
      },
    ];
  });

  const familia = form.familia.map(({ clave, dia, momento, minutos: dura }): PorPoner => ({
    clave: `familia:${clave}`,
    de: 'familia',
    borrador: {
      ...EN_BLANCO,
      clase: 'cita',
      titulo: titulos.familia,
      bloque: 'familia',
      aviso: AVISO_DE_UN_RATO,
    },
    minutos: dura,
    dias: suyos([dia], form.familiaCadaSemana),
    momento,
    ...(form.familiaCadaSemana
      ? { aLaVez: { cadaSemana: true, hasta: domingo, cuales: [dia] } }
      : {}),
  }));

  const ensenanzas = form.ensenanzas.flatMap((una): PorPoner[] => {
    const suya = predicaciones.find(({ id }) => id === una.id);
    // Se borró mientras se preparaba la semana.
    if (una.id !== '' && suya === undefined) return [];
    const { titulo, fecha } = suya ?? una;
    const antesDe = fecha ?? moverDia(domingo, 1);
    // Aquí solo se decide en cuántos ratos y qué días: la hora la busca el que pone.
    const repartir = (hasta: string) =>
      repartirPreparacion(donde, {
        fecha: antesDe,
        minutos: una.minutos,
        rato: horario.preparacion.rato,
        hasta,
      });
    // El domingo es para estar en el culto, no para preparar el siguiente: solo si no hay otro.
    const sinDomingo = repartir(moverDia(domingo, -1));
    const { huecos, faltan } = sinDomingo.faltan === 0 ? sinDomingo : repartir(domingo);
    const rato = (cual: number | 'falta', cuanto: number, enCuales: readonly string[]) => ({
      clave: `ensenanza:${una.clave}:${cual}`,
      de: 'ensenanza' as const,
      borrador: {
        ...EN_BLANCO,
        clase: 'cita' as const,
        titulo: titulos.preparar(titulo),
        bloque: 'preparacion' as const,
        preparaA: una.id,
        aviso: AVISO_DE_UN_RATO,
      },
      minutos: cuanto,
      dias: enCuales,
    });
    const quedan = sinDescanso.filter((dia) => dia < antesDe);
    return [
      ...huecos.map(({ dia, hora, horaFin }, i) =>
        // Si ese día se llena con lo que va antes, otro de los que quedan.
        rato(i + 1, minutosEntre(hora, horaFin), [dia, ...quedan.filter((otro) => otro !== dia)]),
      ),
      // Lo que ya se sabe que no cabe, para decirlo.
      ...(faltan === 0 ? [] : [rato('falta', faltan, [])]),
    ];
  });

  const personas = form.personas.map(({ clave, nombre, como }): PorPoner => {
    const seVa = como === 'visita' || como === 'cafe';
    const lleva = LO_QUE_LLEVA_ACOMPANAR[como];
    const cumple = dias.find((dia) =>
      (donde.dias.get(dia) ?? []).some(({ de, id }) => de === 'cumple' && id === clave),
    );
    const cuando = seVa
      ? { momento: 'tarde' as const, cerca: HORA_DE_VISITA }
      : { sinHora: true as const };
    return {
      clave: `persona:${clave}`,
      de: 'persona',
      borrador: {
        ...EN_BLANCO,
        clase: seVa ? 'cita' : 'tarea',
        titulo: titulos.acompanar(como, nombre),
        personas: [nombre],
        ambito: 'ministerio',
        lleva: seVa ? null : lleva,
        aviso: seVa ? AVISO_DE_CITA : null,
      },
      minutos: lleva,
      ...(cumple === undefined
        ? { dias: sinDescanso, ...cuando }
        : seVa
          ? { dias: [cumple, ...sinDescanso.filter((dia) => dia !== cumple)], ...cuando }
          : // Se felicita ese día, aunque esté lleno o sea el de descanso.
            { dias: [cumple], hora: null }),
    };
  });

  const deCada = new Map(apuntes.map((uno) => [uno.id, uno]));
  const loQueEspera = crearLoQueEspera(apuntes);
  const claveDeTarea = new Map(form.pendientes.map(({ id, clave }) => [id, `pendiente:${clave}`]));
  const pendientes = form.pendientes.map(
    ({ clave, id, titulo, minutos: lleva, prioridad, personas: conQuien, ...cuando }): PorPoner => {
      const antes = id === '' ? undefined : deCada.get(id);
      // La que ya tenía día esta semana, no más tarde de ese día.
      const suDia = antes?.fecha ?? null;
      const tope = suDia !== null && dias.includes(suDia) ? suDia : domingo;
      return {
        clave: `pendiente:${clave}`,
        de: 'pendiente',
        borrador: {
          ...(antes === undefined
            ? {
                ...EN_BLANCO,
                clase: 'tarea' as const,
                personas: conQuien,
                aviso: cuando.aviso ?? (cuando.hora === null ? null : 0),
              }
            : loQueSeQueda(antes)),
          titulo: antes?.titulo ?? titulo,
          lleva,
          prioridad: enSuSitio(prioridad),
        },
        ...(antes === undefined && cuando.dia !== null
          ? enSuDia({ ...cuando, dia: cuando.dia }, lleva, laSemana)
          : {
              minutos: lleva,
              dias: sinDescanso.filter((dia) => dia <= tope),
              sinHora: true,
              suHora: antes?.hora ?? null,
            }),
        despuesDe: (antes === undefined ? [] : loQueEspera(antes)).flatMap(
          (otra) => claveDeTarea.get(otra.id) ?? [],
        ),
      };
    },
  );

  return [...compromisos, ...conDios, ...familia, ...ensenanzas, ...personas, ...pendientes];
}

const enSuSitio = (prioridad: Prioridad): Prioridad | null =>
  prioridad === 'normal' ? null : prioridad;

/** De una que ya estaba cambia el día, y nada más. */
function loQueSeQueda(antes: Apunte): PorPoner['borrador'] {
  const {
    id,
    clase,
    titulo,
    lugar,
    personas,
    notas,
    aviso,
    acuerdoDe,
    encargadaA,
    ambito,
    prioridad,
    bloque,
    traslado,
    lleva,
    esperaA,
    preparaA,
  } = antes;
  return {
    id,
    clase,
    titulo,
    lugar,
    personas,
    notas,
    aviso,
    acuerdoDe,
    encargadaA,
    ambito,
    prioridad,
    bloque,
    traslado,
    lleva,
    esperaA,
    preparaA,
  };
}

/** Lo que se tarda en hacer algo de lo que no se ha dicho cuánto. */
export const LO_QUE_LLEVA_SIN_DECIR = 30;

/** ¿Hay algo contestado? Sin nada no hay semana que proponer. */
export const seHaContestado = (form: FormularioSemana): boolean =>
  form.compromisos.length +
    form.personas.length +
    form.ensenanzas.length +
    form.pendientes.length +
    form.familia.length >
    0 ||
  form.oracion !== null ||
  form.estudio !== null;

/** La semana que sale de lo contestado, con lo que se haya cambiado a mano. */
export function proponerSemana(form: FormularioSemana, para: ParaPonerla): Plan {
  // El día de descanso es el que se acaba de decir, aunque el horario diga otro.
  const { descanso, ajustes } = form;
  const donde = { ...para.donde, horario: { ...para.donde.horario, descanso } };
  return planificar(donde, loQueSePide(form, { ...para, donde }), {
    ajustes,
    ratoDePendientes: para.titulos.pendientes,
  });
}

// Contar en palabras qué hay en un registro, sea del tipo que sea.
//
// Los cambios por decidir y la papelera enseñan de todo, y para elegir o para
// restaurar hay que reconocer lo que se está mirando. La tabla dice de cada
// tipo qué parte del contenido es el título, cuál el texto y qué datos se
// enseñan. Los que no se enseñan **se nombran** en `internos`: así una columna
// nueva no se queda sin decidir, porque la prueba falla.
//
// No traduce: devuelve claves y valores, y quien pinta pone el idioma.
import { z } from 'zod';

import type { AlmacenLocal, Metadatos, RegistroLocal, ValorMetadato } from '@shared/database/tipos';
import { esDia } from '@shared/i18n/calendario';
import { esMoneda, MONEDA_DE_SERIE, type Moneda } from '@shared/i18n/dinero';
import { diaDe } from '@shared/i18n/fechas';
import type { SobreCifrado } from '@shared/services/crypto/tipos';
import { avisoGuardado } from '@shared/services/notificaciones/aviso';

import { abrirContenido, type LlaveDeContenido } from './abrirContenido';
import {
  esquemaAntelacion,
  esquemaDatosDeAgenda,
  esquemaDia,
  esquemaHora,
  esquemaJornada,
  esquemaRepeticion,
  type Jornada,
  type Repeticion,
} from './agenda';
import { esTipoDeContenido, type TipoContenido } from './catalogo';
import { CLASES_DE_FINANZAS, esCategoriaDeSerie, TIPOS_DE_MOVIMIENTO } from './finanzas';
import { CADA_CUANTO, esquemaCumple, esquemaPasos, type Paso } from './lider';
import {
  CLASE_ILUSTRACION,
  tallerPorEnsenar,
  type Bloque,
  type Ensayo,
  type Respuesta,
  type Vez,
} from './predicacion';
import { pasajesGuardados, type Referencia } from './referencia';
import { sermonGuardado } from './sermonEnlazado';

type Contenido = Readonly<Record<string, unknown>>;

/** Cómo se enseña un dato. Con `opciones`, la clave donde están traducidas. */
type Formato = 'fecha' | 'hora' | 'siNo' | 'numero' | 'dias' | { readonly opciones: string };

export interface Ficha {
  /** El campo donde está, o cómo se saca si no siempre es el mismo. */
  readonly titulo?: string | ((contenido: Contenido) => string);
  /** El campo donde está, o cómo se saca si está repartido entre varios. */
  readonly texto?: string | ((contenido: Contenido) => string);
  readonly lista?: string;
  /** Qué es, si en el mismo sitio se guardan cosas distintas. `null` si es lo de siempre. */
  readonly queEs?: (contenido: Contenido) => string | null;
  /** Dónde está escrito a qué pasaje pertenece. */
  readonly pasaje?: readonly [inicio: string, fin: string | null];
  /** El dato que lo identifica cuando no tiene título: el día de un hábito. */
  readonly identidad?: readonly string[];
  readonly pertenece?: { readonly campo: string; readonly tipo: TipoContenido };
  /** Lo mismo, cuando de quién es también va dentro de lo cifrado. */
  readonly cuelgaDe?: (contenido: Contenido) => LoQueLleva | null;
  /** Se guarda en el Arca aunque el servidor no lo sepa: qué es va dentro de lo cifrado. */
  readonly enElArca?: (contenido: Contenido) => boolean;
  readonly datos: Readonly<Record<string, Formato>>;
  /** Lo que se escribió lleva dentro qué se le ha enlazado. */
  readonly conEnlace?: Enlace;
  /** Lo que se escribió lleva dentro cuándo se quiere un recordatorio. */
  readonly conAviso?: true;
  /** Lo que no va fuera de lo cifrado: el día y la hora de una cita, un cumpleaños. */
  readonly dentro?: (contenido: Contenido) => readonly Dato[];
  readonly internos: readonly string[];
}

/** Aquello de lo que cuelga un registro. */
export interface LoQueLleva {
  readonly tipo: TipoContenido;
  readonly id: string;
}

/** Qué se enlaza. Es también el nombre del dato, y el del campo donde va. */
type Enlace = 'pasajes' | 'sermon';

const RANGO = ['verse_start', 'verse_end'] as const;
const DEL_PASAJE = ['translation_id', 'book_code', 'chapter_number'] as const;

export const FICHAS: Readonly<Record<TipoContenido, Ficha>> = {
  journal_entries: {
    titulo: 'titulo',
    texto: 'cuerpo',
    lista: 'etiquetas',
    conEnlace: 'sermon',
    datos: {
      entry_type: { opciones: 'diario.tipos' },
      entry_date: 'fecha',
      is_favorite: 'siNo',
      is_ark_protected: 'siNo',
    },
    internos: [],
  },
  prayers: {
    titulo: 'titulo',
    texto: 'detalle',
    lista: 'personas',
    conEnlace: 'pasajes',
    conAviso: true,
    datos: {
      status: { opciones: 'oracion.estados' },
      category_code: { opciones: 'oracion.categorias' },
      reminder_enabled: 'siNo',
      next_reminder_at: 'fecha',
      answered_at: 'fecha',
      archived_at: 'fecha',
    },
    // Todavía no hay ninguna pantalla donde se cambie.
    internos: ['visibility'],
  },
  prayer_updates: {
    texto: 'texto',
    pertenece: { campo: 'prayer_id', tipo: 'prayers' },
    datos: {},
    internos: ['prayer_id'],
  },
  habits: {
    titulo: 'titulo',
    texto: 'descripcion',
    datos: {
      category_code: { opciones: 'habitos.categorias' },
      frequency: { opciones: 'habitos.frecuencias' },
      schedule_config: 'dias',
      start_date: 'fecha',
      end_date: 'fecha',
      reminder_enabled: 'siNo',
      reminder_time: 'hora',
      is_active: 'siNo',
    },
    internos: ['sort_order'],
  },
  habit_logs: {
    texto: 'nota',
    identidad: ['completion_date'],
    pertenece: { campo: 'habit_id', tipo: 'habits' },
    datos: { completion_date: 'fecha', completed: 'siNo' },
    internos: ['habit_id', 'completed_at'],
  },
  bible_notes: {
    texto: 'texto',
    pasaje: RANGO,
    datos: {},
    internos: [...DEL_PASAJE, ...RANGO],
  },
  bible_highlights: {
    texto: 'nota',
    pasaje: RANGO,
    datos: { highlight_style: { opciones: 'biblia.marcas.estilos' } },
    internos: [...DEL_PASAJE, ...RANGO],
  },
  bible_bookmarks: {
    pasaje: ['verse_number', null],
    datos: {},
    internos: [...DEL_PASAJE, 'verse_number'],
  },
  life_library_items: {
    titulo: 'titulo',
    texto: 'resumen',
    datos: { occurred_at: 'fecha', is_favorite: 'siNo' },
    internos: ['source_type', 'source_id'],
  },
  memorials: {
    titulo: 'titulo',
    texto: 'relato',
    lista: 'personas',
    datos: { occurred_on: 'fecha', is_favorite: 'siNo' },
    internos: ['prayer_id'],
  },
  ai_conversations: {
    titulo: 'titulo',
    datos: {},
    internos: ['conversation_type', 'provider_reference_hash'],
  },
  ai_messages: {
    texto: 'texto',
    pertenece: { campo: 'conversation_id', tipo: 'ai_conversations' },
    datos: {},
    internos: ['conversation_id', 'role', 'safety_category'],
  },
  sermon_notes: {
    titulo: 'titulo',
    texto: 'texto',
    lista: 'destacados',
    conEnlace: 'pasajes',
    datos: {},
    internos: ['sermon_id'],
  },
  sermon_actions: {
    texto: 'texto',
    conAviso: true,
    datos: { due_date: 'fecha', completed_at: 'fecha', reminder_enabled: 'siNo' },
    internos: ['sermon_note_id'],
  },
  spiritual_pulses: {
    texto: 'nota',
    identidad: ['pulse_date'],
    dentro: datosDeUnPulso,
    datos: {
      pulse_date: 'fecha',
      mood_code: { opciones: 'pulso.estados' },
      intensity: 'numero',
    },
    internos: [],
  },
  user_reading_plans: {
    // Solo si es a medida: el de los del catálogo no está aquí.
    titulo: 'nombre',
    identidad: ['started_at'],
    dentro: datosDeUnPlan,
    datos: {
      status: { opciones: 'planes.estado' },
      started_at: 'fecha',
      current_day: 'numero',
      completed_at: 'fecha',
    },
    internos: ['plan_id'],
  },
  reading_progress: {
    texto: 'reflexion',
    identidad: ['day_number'],
    pertenece: { campo: 'user_plan_id', tipo: 'user_reading_plans' },
    dentro: datosDeUnDiaDelPlan,
    datos: { day_number: 'numero', completed_at: 'fecha' },
    internos: ['user_plan_id'],
  },
  agenda_items: {
    titulo: 'titulo',
    texto: 'notas',
    lista: 'personas',
    dentro: datosDeLaAgenda,
    datos: { completed_at: 'fecha' },
    internos: [],
  },
  agenda_plans: {
    // No tiene nombre: es el horario, una semana, un día, Inicio o la foto, y eso dice cuál es.
    queEs: ({ clase }) => {
      const { data } = z.enum(CLASES_DE_LO_ORGANIZADO).safeParse(clase);
      return data === undefined ? null : `agenda_${data}`;
    },
    identidad: ['dia'],
    dentro: datosDeLoOrganizado,
    datos: {},
    internos: [],
  },
  encounters: {
    titulo: 'titulo',
    texto: 'notas',
    lista: 'personas',
    dentro: datosDeUnEncuentro,
    datos: {},
    internos: [],
  },
  people: {
    titulo: 'nombre',
    texto: 'notas',
    dentro: datosDeUnaPersona,
    datos: {},
    internos: [],
  },
  accompaniment_records: {
    titulo: 'quien',
    texto: ({ texto, puntoDePartida, motivo }) =>
      [texto, puntoDePartida, motivo].find((uno) => typeof uno === 'string') ?? '',
    queEs: ({ clase }) => {
      const { data } = z.enum(CLASES_DE_ACOMPANAMIENTO).safeParse(clase);
      return data === undefined ? null : `acompanamiento_${data}`;
    },
    // Un proceso, por cuándo empezó. Lo demás, por su día.
    identidad: ['dia'],
    dentro: datosDeUnAcompanamiento,
    cuelgaDe: ({ personaId }) =>
      typeof personaId === 'string' ? { tipo: 'people', id: personaId } : null,
    // Lo que dice va en otro sobre: aquí se sabe que hay una nota, y nada más.
    enElArca: ({ clase }) => clase === 'nota',
    datos: {},
    internos: [],
  },
  teachings: {
    titulo: 'titulo',
    texto: loQueSeDice,
    queEs: ({ clase }) => (clase === CLASE_ILUSTRACION ? CLASE_ILUSTRACION : null),
    conEnlace: 'pasajes',
    dentro: datosDeUnaPredicacion,
    datos: {},
    internos: [],
  },
  goals: {
    titulo: 'titulo',
    texto: 'porque',
    // Las que no llevan nombre son de una clase que lo dice todo: «Leer la Biblia».
    identidad: ['clase'],
    dentro: datosDeUnaMeta,
    datos: {},
    internos: [],
  },
  finance_records: {
    // Cada cosa se llama en su campo: a quién se le debe, qué se compró, el nombre de una cuenta.
    titulo: ({ descripcion, acreedor, nombre }) =>
      [descripcion, acreedor, nombre].find((uno) => typeof uno === 'string') ?? '',
    texto: 'nota',
    lista: 'etiquetas',
    queEs: ({ clase, tipo }) => {
      const { data } = z.enum(CLASES_DE_FINANZAS).safeParse(clase);
      if (data === undefined) return null;
      const movimiento = z.enum(TIPOS_DE_MOVIMIENTO).safeParse(tipo);
      return `finanzas_${data === 'movimiento' && movimiento.success ? movimiento.data : data}`;
    },
    // Un presupuesto no tiene nombre: se reconoce por su mes.
    identidad: ['valor', 'mes'],
    dentro: datosDeFinanzas,
    datos: {},
    internos: [],
  },
  private_media: {
    titulo: 'nombre',
    identidad: ['mime_type'],
    datos: { mime_type: { opciones: 'archivos.tipos' } },
    internos: [
      'owner_type',
      'owner_id',
      'storage_path',
      'encrypted_file_key',
      'file_nonce',
      'file_size_bytes',
      'content_hash',
      'upload_status',
      'key_id',
      'encryption_version',
    ],
  },
};

export type ValorVisible =
  | { readonly clase: 'literal'; readonly texto: string }
  | { readonly clase: 'fecha'; readonly dia: string }
  /** Un mes entero: «2026-08». */
  | { readonly clase: 'mes'; readonly mes: string }
  | { readonly clase: 'clave'; readonly clave: string; readonly siFalta: string }
  /** De la semana, de 1 a 7. Ninguno es cada día. */
  | { readonly clase: 'dias'; readonly dias: readonly number[] }
  | { readonly clase: 'pasajes'; readonly pasajes: readonly Referencia[] }
  /** De lunes a domingo, desde y hasta qué hora. `null`, ese día no. */
  | { readonly clase: 'jornadas'; readonly jornadas: readonly (Jornada | null)[] }
  /** Días sueltos. Los que sean, y los que quepan. */
  | { readonly clase: 'fechas'; readonly dias: readonly string[] }
  | {
      readonly clase: 'repeticion';
      readonly repeticion: Repeticion;
      readonly fecha: string | null;
    }
  /** Cuántos minutos antes. */
  | { readonly clase: 'antelacion'; readonly minutos: number }
  /** Líneas que se marcan, con las que ya lo están y el día para el que se quieren. */
  | {
      readonly clase: 'pasos';
      readonly pasos: readonly (Pick<Paso, 'texto' | 'hecho'> & { readonly dia?: string })[];
    }
  /** Cuánto se quiere que dure. */
  | { readonly clase: 'minutos'; readonly minutos: number }
  /** Las partes de un bosquejo y lo que lleva cada una. Lo escrito en ellas va en el texto. */
  | {
      readonly clase: 'bloques';
      readonly bloques: readonly Pick<Bloque, 'clase' | 'titulo' | 'minutos' | 'pasajes'>[];
    }
  /** Lo que se contestó a cada pregunta del estudio. */
  | { readonly clase: 'respuestas'; readonly respuestas: readonly Respuesta[] }
  | {
      readonly clase: 'ensayos';
      readonly ensayos: readonly Pick<Ensayo, 'fecha' | 'segundos'>[];
    }
  /** Las veces que se dio, y lo que se contó de cada una. */
  | { readonly clase: 'veces'; readonly veces: readonly Omit<Vez, 'id'>[] }
  /** `MM-DD`. */
  | { readonly clase: 'cumple'; readonly cumple: string }
  /** En la parte más pequeña de su moneda. */
  | { readonly clase: 'dinero'; readonly valor: number; readonly moneda: Moneda }
  /** Otra cosa suya, que se dice por su nombre: de qué cuenta sale un gasto. */
  | { readonly clase: 'registro'; readonly tipo: TipoContenido; readonly id: string }
  /** Un JPEG pequeño en base64. Con palabras no se sabe cuál es: hay que verla. */
  | { readonly clase: 'foto'; readonly foto: string }
  | { readonly clase: 'vacio' };

export interface Dato {
  readonly campo: string;
  readonly valor: ValorVisible;
}

export interface Descripcion {
  readonly tipo: TipoContenido;
  /** Cómo se llama lo que es, si no es lo que dice su tipo. */
  readonly queEs?: string;
  readonly legible: boolean;
  readonly titulo: string;
  readonly texto: string;
  readonly lista: readonly string[];
  readonly referencia: Referencia | null;
  /** El dato que lo identifica, si no tiene título. */
  readonly identidad: Dato | null;
  readonly datos: readonly Dato[];
  /** Los que van dentro de lo cifrado porque se escribieron. También están entre los datos. */
  readonly escritos: readonly Dato[];
  /** Lo que se le ha enlazado, si hay algo. También está entre los datos. */
  readonly enlazado: Dato | null;
  /** Entrada en el Arca: no se enseña nada suyo en una lista. */
  readonly protegida: boolean;
  /** De qué cuelga, si solo se sabe al abrirlo. */
  readonly cuelgaDe: LoQueLleva | null;
}

const VACIO: ValorVisible = { clase: 'vacio' };

/** Los de un hábito. Van juntos en un dato que podría llevar algo más. */
const diasElegidos = z.object({ dias: z.array(z.number().int().min(1).max(7)) });

function valorVisible(valor: ValorMetadato | undefined, formato: Formato): ValorVisible {
  if (valor === null || valor === undefined || valor === '') {
    // Lo que no se ha tocado nunca llega sin valor, y eso es «no».
    return formato === 'siNo' ? { clase: 'clave', clave: 'contenido.no', siFalta: '' } : VACIO;
  }
  if (formato === 'siNo') {
    const clave = valor === true ? 'contenido.si' : 'contenido.no';
    return { clase: 'clave', clave, siFalta: '' };
  }
  if (formato === 'dias') {
    const { data } = diasElegidos.safeParse(valor);
    return data === undefined || data.dias.length === 0 ? VACIO : { clase: 'dias', ...data };
  }
  const texto = String(valor);
  if (typeof formato === 'object') {
    return { clase: 'clave', clave: `${formato.opciones}.${texto}`, siFalta: texto };
  }
  if (formato === 'fecha') return { clase: 'fecha', dia: diaDe(texto) };
  if (formato === 'hora') return { clase: 'literal', texto: texto.slice(0, 5) };
  return { clase: 'literal', texto };
}

const numeroONulo = (valor: ValorMetadato | undefined): number | null =>
  typeof valor === 'number' ? valor : null;

function referenciaDe(ficha: Ficha, metadatos: Metadatos): Referencia | null {
  const capitulo = metadatos.chapter_number;
  if (ficha.pasaje === undefined || typeof capitulo !== 'number') return null;
  const [inicio, fin] = ficha.pasaje;
  return {
    libro: String(metadatos.book_code),
    capitulo,
    versiculoInicio: numeroONulo(metadatos[inicio]),
    versiculoFin: fin === null ? null : numeroONulo(metadatos[fin]),
  };
}

/** Cuándo suena. Sin esto, dos versiones que solo cambian en eso parecerían iguales. */
function datosDelAviso(contenido: Contenido): readonly Dato[] {
  const aviso = avisoGuardado.parse(contenido.aviso);
  if (aviso === null) return [];
  return [
    { campo: 'reminder_time', valor: { clase: 'literal', texto: aviso.hora } },
    {
      campo: 'reminder_days',
      valor:
        aviso.fecha === null
          ? { clase: 'dias', dias: aviso.dias }
          : { clase: 'fecha', dia: aviso.fecha },
    },
  ];
}

const dia = (cual: string | null): ValorVisible =>
  cual === null ? VACIO : { clase: 'fecha', dia: cual };
const literal = (escrito: string | null): ValorVisible =>
  escrito === null || escrito === '' ? VACIO : { clase: 'literal', texto: escrito };
const antelacion = (minutos: number | null): ValorVisible =>
  minutos === null ? VACIO : { clase: 'antelacion', minutos };
const fechas = (dias: readonly string[]): ValorVisible =>
  dias.length === 0 ? VACIO : { clase: 'fechas', dias };
const losPasos = esquemaPasos.catch([]);
const porMarcar = (pasos: readonly Paso[]): ValorVisible =>
  pasos.length === 0
    ? VACIO
    : { clase: 'pasos', pasos: pasos.map(({ texto, hecho }) => ({ texto, hecho })) };

const enumerar = (valores: Readonly<Record<string, ValorVisible>>): readonly Dato[] =>
  Object.entries(valores).map(([campo, valor]) => ({ campo, valor }));

/** Todo, también lo que está vacío: que una de las dos no tenga hora es una diferencia. */
function datosDeLaAgenda(contenido: Contenido): readonly Dato[] {
  const {
    clase,
    fecha,
    hora,
    fechaFin,
    horaFin,
    lugar,
    aviso,
    repeticion,
    saltadas,
    hechas,
    encargadaA,
    ambito,
    prioridad,
    bloque,
    traslado,
    lleva,
    esperaA,
    preparaA,
  } = esquemaDatosDeAgenda.parse(contenido);
  const deLaAgenda = (campo: string, cual: string): ValorVisible => ({
    clase: 'clave',
    clave: `agenda.${campo}.${cual}`,
    siFalta: cual,
  });
  return enumerar({
    clase: { clase: 'clave', clave: `agenda.clases.${clase}`, siFalta: clase },
    fecha: dia(fecha),
    hora: literal(hora),
    fechaFin: dia(fechaFin),
    horaFin: literal(horaFin),
    lugar: literal(lugar),
    repeticion: repeticion === null ? VACIO : { clase: 'repeticion', repeticion, fecha },
    aviso: antelacion(aviso),
    saltadas: fechas(saltadas),
    hechas: fechas(hechas),
    // Casi todo es de quien lo apunta: solo se dice si no.
    ...(encargadaA === '' ? {} : { encargadaA: literal(encargadaA) }),
    ...(ambito === null ? {} : { ambito: deLaAgenda('ambitos', ambito) }),
    ...(prioridad === null ? {} : { prioridad: deLaAgenda('prioridades', prioridad) }),
    ...(bloque === null ? {} : { bloque: deLaAgenda('bloques', bloque) }),
    ...(traslado === null ? {} : { traslado: { clase: 'minutos', minutos: traslado } }),
    ...(lleva === null ? {} : { lleva: { clase: 'minutos', minutos: lleva } }),
    // De las que se espera, y de lo que prepara, aquí solo se sabe que las hay.
    ...(esperaA.length === 0 ? {} : { esperaA: literal(String(esperaA.length)) }),
    ...(preparaA === '' ? {} : { preparaA: valorVisible(true, 'siNo') }),
  });
}

/** Cómo dijo que se sentía después: sin ello, dos versiones que solo difieren en eso son iguales. */
function datosDeUnPulso(contenido: Contenido): readonly Dato[] {
  const { despues } = z
    .object({ despues: z.string().optional().catch(undefined) })
    .parse(contenido);
  return despues === undefined
    ? []
    : enumerar({
        despues: { clase: 'clave', clave: `pulso.ahora.opciones.${despues}`, siFalta: despues },
      });
}

/** Lo que hay de cómo se organiza alguien. Ver `agenda/models/organizacion.ts`. */
const CLASES_DE_LO_ORGANIZADO = ['horario', 'semana', 'dia', 'inicio', 'retrato'] as const;

function datosDeLoOrganizado(contenido: Contenido): readonly Dato[] {
  const unDia = esquemaDia.nullable().catch(null);
  const unaHora = esquemaHora.nullable().catch(null);
  if (contenido.clase === 'semana') {
    const { lunes, preparadaEl, apuntes } = z
      .object({ lunes: unDia, preparadaEl: unDia, apuntes: z.array(z.unknown()).catch([]) })
      .parse(contenido);
    return enumerar({
      dia: dia(lunes),
      preparadaEl: dia(preparadaEl),
      apuntados: literal(String(apuntes.length)),
    });
  }
  if (contenido.clase === 'dia') {
    const { dia: cual, importantes } = z
      .object({ dia: unDia, importantes: z.array(z.unknown()).catch([]) })
      .parse(contenido);
    return enumerar({ dia: dia(cual), importantes: literal(String(importantes.length)) });
  }
  if (contenido.clase === 'retrato') {
    const { foto } = z.object({ foto: z.string().min(1).nullable().catch(null) }).parse(contenido);
    return enumerar({ foto: foto === null ? VACIO : { clase: 'foto', foto } });
  }
  if (contenido.clase === 'inicio') {
    const { experiencia } = z
      .object({ experiencia: z.string().nullable().catch(null) })
      .parse(contenido);
    return enumerar({
      experiencia:
        experiencia === null
          ? VACIO
          : {
              clase: 'clave',
              clave: `miInicio.experiencias.${experiencia}.nombre`,
              siFalta: experiencia,
            },
    });
  }
  const { jornadas, descanso, respiro, avisoDeSemana, avisoDeManana, preparacion } = z
    .object({
      jornadas: z.array(esquemaJornada.nullable().catch(null)).catch([]),
      descanso: z.number().nullable().catch(null),
      respiro: z.number().catch(0),
      avisoDeSemana: unaHora,
      avisoDeManana: unaHora,
      preparacion: z.object({ minutos: z.number() }).nullable().catch(null),
    })
    .parse(contenido);
  return enumerar({
    jornadas: jornadas.length === 0 ? VACIO : { clase: 'jornadas', jornadas },
    descanso: descanso === null ? VACIO : { clase: 'dias', dias: [descanso] },
    respiro: { clase: 'minutos', minutos: respiro },
    preparar: preparacion === null ? VACIO : { clase: 'minutos', minutos: preparacion.minutos },
    avisoDeSemana: literal(avisoDeSemana),
    avisoDeManana: literal(avisoDeManana),
  });
}

function datosDeUnEncuentro(contenido: Contenido): readonly Dato[] {
  const { dia: cual, puntos } = z
    .object({ dia: esquemaDia.nullable().catch(null), puntos: losPasos })
    .parse(contenido);
  return enumerar({ dia: dia(cual), puntos: porMarcar(puntos) });
}

function datosDeUnaPersona(contenido: Contenido): readonly Dato[] {
  const { cumple, avisoDeCumple, cadaCuanto, nombresDeAntes } = z
    .object({
      cumple: esquemaCumple.nullable().catch(null),
      avisoDeCumple: z.boolean().catch(false),
      cadaCuanto: z.enum(CADA_CUANTO).nullable().catch(null),
      nombresDeAntes: z.array(z.string()).catch([]),
    })
    .parse(contenido);
  return enumerar({
    cumple: cumple === null ? VACIO : { clase: 'cumple', cumple },
    // Sin cumpleaños no hay de qué avisar.
    ...(cumple === null ? {} : { avisoDeCumple: valorVisible(avisoDeCumple, 'siNo') }),
    ...(cadaCuanto === null
      ? {}
      : { cadaCuanto: valorVisible(cadaCuanto, { opciones: 'personas.cadaCuanto' }) }),
    ...(nombresDeAntes.length === 0 ? {} : { nombresDeAntes: literal(nombresDeAntes.join(', ')) }),
  });
}

/** Lo que hay de un acompañamiento. Ver `acompanamiento/models/registros.ts`. */
export const CLASES_DE_ACOMPANAMIENTO = [
  'proceso',
  'avance',
  'nota',
  'vinculo',
  'atencion',
  'mio',
] as const;

const conTexto = z.array(z.object({ texto: z.string() })).catch([]);

function datosDeUnAcompanamiento(contenido: Contenido): readonly Dato[] {
  const unDia = esquemaDia.nullable().catch(null);
  const lista = (unos: readonly { readonly texto: string }[], hecho: (i: number) => boolean) =>
    varios(unos, {
      clase: 'pasos',
      pasos: unos.map(({ texto }, i) => ({ texto, hecho: hecho(i) })),
    });
  switch (contenido.clase) {
    case 'proceso': {
      const { inicio, pasos, objetivos, temas, cierre } = z
        .object({
          inicio: unDia,
          pasos: z.array(z.object({ etapa: z.string().nullable() })).catch([]),
          objetivos: z.array(z.object({ texto: z.string(), estado: z.string() })).catch([]),
          temas: z.array(z.object({ texto: z.string(), hasta: unDia })).catch([]),
          cierre: z
            .object({
              dia: esquemaDia,
              balance: z.string().catch(''),
              palabras: z.string().catch(''),
            })
            .nullable()
            .catch(null),
        })
        .parse(contenido);
      const etapa = pasos.at(-1)?.etapa ?? null;
      return enumerar({
        dia: dia(inicio),
        etapa:
          etapa === null
            ? VACIO
            : { clase: 'clave', clave: `acompanamiento.etapas.${etapa}.nombre`, siFalta: etapa },
        objetivos: lista(objetivos, (i) => objetivos[i]?.estado === 'logrado'),
        temas: lista(temas, (i) => (temas[i]?.hasta ?? null) !== null),
        ...(cierre === null
          ? {}
          : {
              terminado: dia(cierre.dia),
              balance: literal(cierre.balance),
              despedida: literal(cierre.palabras),
            }),
      });
    }
    case 'avance':
      return enumerar({ dia: dia(unDia.parse(contenido.dia)) });
    case 'nota':
      return enumerar({
        dia: dia(unDia.parse(contenido.dia)),
        repasar: dia(unDia.parse(contenido.repasar)),
      });
    case 'atencion':
      return enumerar({
        dia: dia(unDia.parse(contenido.desde)),
        hasta: dia(unDia.parse(contenido.hasta)),
      });
    case 'vinculo': {
      const si = z.boolean().catch(false);
      const { comparto, palabras, miNombre } = z
        .object({
          miNombre: z.string().catch(''),
          comparto: z
            .object({ etapa: si, proxima: si, encargos: si })
            .catch({ etapa: false, proxima: false, encargos: false }),
          palabras: z.object({ texto: z.string() }).nullable().catch(null),
        })
        .parse(contenido);
      return enumerar({
        comparteEtapa: valorVisible(comparto.etapa, 'siNo'),
        comparteProxima: valorVisible(comparto.proxima, 'siNo'),
        comparteEncargos: valorVisible(comparto.encargos, 'siNo'),
        palabras: literal(palabras?.texto ?? null),
        miNombre: literal(miNombre),
      });
    }
    case 'mio': {
      const { desde, miNombre, acepte, respuestas, propuestos, avances } = z
        .object({
          desde: unDia,
          miNombre: z.string().catch(''),
          acepte: conTexto,
          respuestas: z.array(z.object({ nota: z.string() })).catch([]),
          propuestos: conTexto,
          avances: conTexto,
        })
        .parse(contenido);
      return enumerar({
        dia: dia(desde),
        miNombre: literal(miNombre),
        objetivos: lista(acepte, () => false),
        // Solo donde escribió algo: es lo que se perdería al elegir la otra versión.
        respuestas: lista(
          respuestas.flatMap(({ nota }) => (nota === '' ? [] : [{ texto: nota }])),
          () => false,
        ),
        propuestos: lista(propuestos, () => false),
        avances: lista(avances, () => false),
      });
    }
    default:
      return [];
  }
}

/** Lo que tiene cualquiera de sus clases. Cada una enseña lo suyo. */
function datosDeFinanzas(contenido: Contenido): readonly Dato[] {
  const { clase } = contenido;
  const moneda = esMoneda(contenido.moneda) ? contenido.moneda : MONEDA_DE_SERIE;
  const texto = (campo: string): string | null => {
    const valor = contenido[campo];
    return typeof valor === 'string' && valor !== '' ? valor : null;
  };
  const unDia = (campo: string): ValorVisible =>
    dia(esquemaDia.nullable().catch(null).parse(contenido[campo]));
  const dinero = (campo: string): ValorVisible => {
    const valor = contenido[campo];
    return typeof valor === 'number' ? { clase: 'dinero', valor, moneda } : VACIO;
  };
  const otra = (campo: string): ValorVisible => {
    const id = texto(campo);
    return id === null ? VACIO : { clase: 'registro', tipo: 'finance_records', id };
  };
  /** Solo si está: de un gasto en efectivo no hay que decir que no es de ninguna deuda. */
  const siHay = (campos: Readonly<Record<string, ValorVisible>>) =>
    Object.fromEntries(Object.entries(campos).filter(([, valor]) => valor.clase !== 'vacio'));
  const deUna = (campo: string, lista: string): ValorVisible => {
    const valor = texto(campo);
    return valor === null
      ? VACIO
      : { clase: 'clave', clave: `finanzas.${lista}.${valor}`, siFalta: valor };
  };
  const categoria = texto('categoria');
  const enQue: ValorVisible =
    categoria === null
      ? VACIO
      : esCategoriaDeSerie(categoria)
        ? { clase: 'clave', clave: `finanzas.categorias.${categoria}`, siFalta: categoria }
        : // Una suya: su nombre está en los ajustes, y aquí no se abren.
          { clase: 'clave', clave: 'finanzas.categorias.tuya', siFalta: '' };
  const cuando = z
    .object({
      primera: esquemaDia,
      repeticion: esquemaRepeticion.nullable().catch(null),
      aviso: esquemaAntelacion.nullable().catch(null),
    })
    .nullable()
    .catch(null)
    .parse(contenido.cuando ?? null);
  const suCuando = {
    primera: dia(cuando?.primera ?? null),
    ...siHay({
      repeticion:
        cuando === null || cuando.repeticion === null
          ? VACIO
          : { clase: 'repeticion', repeticion: cuando.repeticion, fecha: cuando.primera },
      aviso: antelacion(cuando?.aviso ?? null),
    }),
  };
  switch (clase) {
    case 'movimiento':
      return enumerar({
        valor: dinero('valor'),
        dia: unDia('dia'),
        ...siHay({
          categoria: enQue,
          dar: deUna('dar', 'destinos'),
          cuenta: otra('cuenta'),
          cuentaDestino: otra('cuentaDestino'),
          deuda: otra('deudaId'),
          ahorro: otra('ahorroId'),
          interes: contenido.interes === 0 ? VACIO : dinero('interes'),
          persona: literal(texto('persona')),
        }),
      });
    case 'cuenta':
      return enumerar({
        inicial: dinero('inicial'),
        tipo: deUna('tipo', 'tiposDeCuenta'),
        desde: unDia('desde'),
        cerrada: valorVisible(contenido.cerrada === true, 'siNo'),
      });
    case 'fijo':
      return enumerar({
        valor: dinero('valor'),
        ...suCuando,
        ...siHay({
          categoria: enQue,
          cuenta: otra('cuenta'),
          persona: literal(texto('persona')),
        }),
        enPausa: valorVisible(contenido.enPausa === true, 'siNo'),
      });
    case 'deuda': {
      const { tasa } = contenido;
      return enumerar({
        inicial: dinero('inicial'),
        cuota: dinero('cuota'),
        tasa: typeof tasa === 'number' ? literal(`${tasa} %`) : VACIO,
        cada: deUna('tasaEs', 'tasas'),
        desde: unDia('desde'),
        ...suCuando,
        ...siHay({ valorInicial: dinero('valorInicial'), cupo: dinero('cupo') }),
      });
    }
    case 'ahorro':
      return enumerar({
        objetivo: dinero('objetivo'),
        inicial: dinero('inicial'),
        aporte: dinero('aporte'),
        para: unDia('fecha'),
        ...suCuando,
        ...siHay({ cuenta: otra('cuenta') }),
        cerrado: valorVisible(contenido.cerrado === true, 'siNo'),
      });
    case 'ajustes':
      return enumerar({
        moneda: literal(moneda),
        conLlave: valorVisible(contenido.conLlave === true, 'siNo'),
        tapadas: valorVisible(contenido.tapadas === true, 'siNo'),
        extra: dinero('extra'),
      });
    case 'presupuesto': {
      const mes = texto('mes');
      const lineas = z
        .array(z.object({ categoria: z.string(), valor: z.number() }))
        .catch([])
        .parse(contenido.lineas);
      return enumerar({
        mes: mes === null || !esDia(`${mes}-01`) ? VACIO : { clase: 'mes', mes },
        ingreso: dinero('ingreso'),
        presupuestado: {
          clase: 'dinero',
          valor: lineas.reduce((total, { valor }) => total + valor, 0),
          moneda,
        },
      });
    }
    default:
      return [];
  }
}

/** El bosquejo entero, se escribiera de una pieza o por bloques. O la historia, si es una. */
function loQueSeDice(contenido: Contenido): string {
  const { bosquejo, texto } = z
    .object({ bosquejo: z.string().catch(''), texto: z.string().catch('') })
    .parse(contenido);
  if (contenido.clase === CLASE_ILUSTRACION) return texto.trim();
  const { bloques } = tallerPorEnsenar.parse(contenido);
  return [...bloques.flatMap((uno) => [uno.titulo, uno.texto]), bosquejo]
    .map((parte) => parte.trim())
    .filter((parte) => parte !== '')
    .join('\n');
}

const varios = <V extends ValorVisible>(cuantos: readonly unknown[], valor: V): ValorVisible =>
  cuantos.length === 0 ? VACIO : valor;

function datosDeUnaPredicacion(contenido: Contenido): readonly Dato[] {
  // De una historia suelta no hay más que lo que cuenta.
  if (contenido.clase === CLASE_ILUSTRACION) return [];
  const { serie, minutos, estudio, proposito, bloques, diasDePasos, ensayos, veces } =
    tallerPorEnsenar.parse(contenido);
  const diaDelPaso = new Map(diasDePasos.map((uno) => [uno.id, uno.dia]));
  const { clase, fecha, hora, lugar, idea, pasos, aviso } = z
    .object({
      clase: z.string().catch(''),
      fecha: esquemaDia.nullable().catch(null),
      hora: esquemaHora.nullable().catch(null),
      lugar: z.string().catch(''),
      idea: z.string().catch(''),
      pasos: losPasos,
      aviso: esquemaAntelacion.nullable().catch(null),
    })
    .parse(contenido);
  return enumerar({
    clase: { clase: 'clave', clave: `predicaciones.clases.${clase}`, siFalta: clase },
    fecha: dia(fecha),
    hora: literal(hora),
    lugar: literal(lugar),
    serie: literal(serie),
    minutos: minutos === null ? VACIO : { clase: 'minutos', minutos },
    idea: literal(idea),
    ...Object.fromEntries(
      (['sepa', 'sienta', 'haga'] as const).map((cual) => [cual, literal(proposito[cual])]),
    ),
    respuestas: varios(estudio.respuestas, {
      clase: 'respuestas',
      respuestas: estudio.respuestas,
    }),
    apuntes: literal(estudio.apuntes),
    bloques: varios(bloques, {
      clase: 'bloques',
      bloques: bloques.map(({ clase: suya, titulo, minutos: suyos, pasajes }) => ({
        clase: suya,
        titulo,
        minutos: suyos,
        pasajes,
      })),
    }),
    pasos: varios(pasos, {
      clase: 'pasos',
      pasos: pasos.map(({ id, texto, hecho }) => {
        const suyo = diaDelPaso.get(id);
        return { texto, hecho, ...(suyo === undefined ? {} : { dia: suyo }) };
      }),
    }),
    aviso: antelacion(aviso),
    ensayos: varios(ensayos, {
      clase: 'ensayos',
      ensayos: ensayos.map(({ fecha: cuando, segundos }) => ({ fecha: cuando, segundos })),
    }),
    veces: varios(veces, {
      clase: 'veces',
      veces: veces.map(({ id: _, ...vez }) => vez),
    }),
  });
}

function datosDeUnPlan(contenido: Contenido): readonly Dato[] {
  const { lecturas, orden, empieza, dias, aviso, objetivos } = z
    .object({
      lecturas: z.array(z.unknown()).nullable().catch(null),
      orden: z.string().catch(''),
      empieza: esquemaDia.nullable().catch(null),
      dias: diasElegidos.shape.dias.catch([]),
      aviso: esquemaHora.nullable().catch(null),
      objetivos: z.array(z.number()).catch([]),
    })
    .parse(contenido);
  return enumerar({
    // De uno del catálogo solo se elige cuándo.
    ...(lecturas === null
      ? {}
      : {
          lecturas: literal(String(lecturas.length)),
          orden: { clase: 'clave', clave: `planes.orden.${orden}`, siFalta: orden },
          empieza: dia(empieza),
        }),
    dias: { clase: 'dias', dias: dias.length === 7 ? [] : dias },
    aviso: literal(aviso),
    ...(objetivos.length === 0 ? {} : { semanasCumplidas: literal(objetivos.join(', ')) }),
  });
}

/** Lo que se apuntó de un día, además de lo que se escribió. De lo que no se hizo no se dice nada. */
function datosDeUnDiaDelPlan(contenido: Contenido): readonly Dato[] {
  const { practica, animo } = z
    .object({ practica: z.string().catch(''), animo: z.string().catch('') })
    .parse(contenido);
  return enumerar({
    ...(practica === 'propuesta' || practica === 'hecha'
      ? {
          practica: {
            clase: 'clave',
            clave: `planes.guiado.practica.${practica}`,
            siFalta: '',
          },
        }
      : {}),
    ...(animo === ''
      ? {}
      : { animo: { clase: 'clave', clave: `planes.grupo.animo.${animo}`, siFalta: '' } }),
  });
}

function datosDeUnaMeta(contenido: Contenido): readonly Dato[] {
  const unDia = esquemaDia.nullable().catch(null);
  const { clase, cuanto, ventana, hasta, empezada, marcas, pausada, cumplida } = z
    .object({
      clase: z.string().catch(''),
      cuanto: z.number().nullable().catch(null),
      ventana: z.string().catch(''),
      hasta: unDia,
      empezada: unDia,
      marcas: z.array(z.object({ dia: esquemaDia })).catch([]),
      pausada: unDia,
      cumplida: unDia,
    })
    .parse(contenido);
  return enumerar({
    clase: { clase: 'clave', clave: `metas.clases.${clase}`, siFalta: clase },
    cuanto: literal(cuanto === null ? null : String(cuanto)),
    ventana: { clase: 'clave', clave: `metas.ventanas.${ventana}`, siFalta: ventana },
    empezada: dia(empezada),
    // Lo demás, solo si lo hay: casi ninguna lo tiene.
    ...(hasta === null ? {} : { hasta: dia(hasta) }),
    ...(marcas.length === 0 ? {} : { marcas: fechas(marcas.map((marca) => marca.dia)) }),
    ...(pausada === null ? {} : { pausada: dia(pausada) }),
    ...(cumplida === null ? {} : { cumplida: dia(cumplida) }),
  });
}

function loEnlazado(enlace: Enlace | undefined, contenido: Contenido): Dato | null {
  if (enlace === 'pasajes') {
    const pasajes = pasajesGuardados.parse(contenido.pasajes);
    return pasajes.length === 0 ? null : { campo: enlace, valor: { clase: 'pasajes', pasajes } };
  }
  const sermon = enlace === 'sermon' ? sermonGuardado.parse(contenido.sermon) : null;
  if (sermon === null) return null;
  const titulo = 'titulo' in sermon ? sermon.titulo : '';
  return {
    campo: 'sermon',
    valor:
      titulo === ''
        ? {
            clase: 'clave',
            clave: `contenido.${'notaId' in sermon ? 'unaNota' : 'unSermon'}`,
            siFalta: '',
          }
        : { clase: 'literal', texto: titulo },
  };
}

export function describirContenido(
  llave: LlaveDeContenido,
  registro: {
    readonly tipo: TipoContenido;
    readonly id: string;
    readonly sobre: SobreCifrado;
    readonly metadatos: Metadatos;
  },
): Descripcion {
  const ficha = FICHAS[registro.tipo];
  const abierto = abrirContenido(llave, registro);
  const contenido =
    abierto.legible && typeof abierto.contenido === 'object' && abierto.contenido !== null
      ? (abierto.contenido as Contenido)
      : {};

  const textoDe = (campo: string | undefined): string => {
    const valor = campo === undefined ? undefined : contenido[campo];
    return typeof valor === 'string' ? valor.trim() : '';
  };
  const lista = ficha.lista === undefined ? undefined : contenido[ficha.lista];

  const queEs = ficha.queEs?.(contenido) ?? null;
  const enlazado = loEnlazado(ficha.conEnlace, contenido);
  const escritos = abierto.legible ? (ficha.dentro?.(contenido) ?? []) : [];
  const datos: readonly Dato[] = [
    ...(enlazado === null ? [] : [enlazado]),
    ...escritos,
    ...Object.entries(ficha.datos).map(([campo, formato]) => ({
      campo,
      valor: valorVisible(registro.metadatos[campo], formato),
    })),
    ...(ficha.conAviso === true && registro.metadatos.reminder_enabled === true
      ? datosDelAviso(contenido)
      : []),
  ];

  return {
    tipo: registro.tipo,
    ...(queEs === null ? {} : { queEs }),
    legible: abierto.legible,
    titulo:
      typeof ficha.titulo === 'function' ? ficha.titulo(contenido).trim() : textoDe(ficha.titulo),
    texto: typeof ficha.texto === 'function' ? ficha.texto(contenido) : textoDe(ficha.texto),
    lista: Array.isArray(lista)
      ? lista.filter((elemento): elemento is string => typeof elemento === 'string')
      : [],
    referencia: referenciaDe(ficha, registro.metadatos),
    identidad: datos.find(({ campo }) => ficha.identidad?.includes(campo)) ?? null,
    datos,
    escritos,
    enlazado,
    protegida:
      registro.metadatos.is_ark_protected === true || (ficha.enElArca?.(contenido) ?? false),
    cuelgaDe: ficha.cuelgaDe?.(contenido) ?? null,
  };
}

/** La clave de su nombre: «Entrada del diario», «Ilustración». */
export const claveDeQueEs = ({ tipo, queEs }: Pick<Descripcion, 'tipo' | 'queEs'>): string =>
  `contenido.tipos.${queEs ?? tipo}`;

const LARGO_DEL_ROTULO = 80;

/**
 * Una línea con la que reconocerlo en una lista, o `null` si no hay ninguna.
 *
 * De lo protegido con el Arca no se dice nada: en una lista se ve sin haberlo
 * abierto.
 */
export function rotuloDe(
  descripcion: Pick<Descripcion, 'titulo' | 'texto' | 'protegida'>,
): string | null {
  if (descripcion.protegida) return null;
  const primeraLinea = descripcion.texto.split('\n', 1)[0]?.trim() ?? '';
  const rotulo = descripcion.titulo || primeraLinea;
  if (rotulo === '') return null;
  // Por letras y no por unidades: cortar un emoji por la mitad lo rompe.
  const letras = [...rotulo];
  return letras.length > LARGO_DEL_ROTULO
    ? `${letras.slice(0, LARGO_DEL_ROTULO).join('').trimEnd()}…`
    : rotulo;
}

/**
 * Cómo se llama aquello de lo que cuelga un registro: la petición de un avance,
 * el hábito de un día. `null` si no cuelga de nada o no se puede saber.
 */
export async function deQueCuelga(
  llave: LlaveDeContenido & { readonly almacen: Pick<AlmacenLocal, 'obtener'> },
  registro: Pick<RegistroLocal, 'id' | 'sobre' | 'tipoEntidad' | 'metadatos'>,
): Promise<string | null> {
  const lleva = quienLoLleva(llave, registro);
  if (lleva === null) return null;
  const padre = await llave.almacen.obtener(lleva.tipo, lleva.id);
  return padre === null
    ? null
    : rotuloDe(describirContenido(llave, { ...padre, tipo: lleva.tipo }));
}

/** Lo otro suyo que nombra, por su nombre: de qué cuenta sale un gasto, de qué deuda es un pago. */
export async function conSusNombres(
  llave: LlaveDeContenido & { readonly almacen: Pick<AlmacenLocal, 'obtener'> },
  contenido: Descripcion,
): Promise<Descripcion> {
  const datos = await Promise.all(
    contenido.datos.map(async (dato): Promise<Dato> => {
      if (dato.valor.clase !== 'registro') return dato;
      const { tipo, id } = dato.valor;
      const suyo = await llave.almacen.obtener(tipo, id);
      const nombre = suyo === null ? null : rotuloDe(describirContenido(llave, { ...suyo, tipo }));
      return nombre === null ? dato : { ...dato, valor: { clase: 'literal', texto: nombre } };
    }),
  );
  return { ...contenido, datos };
}

function quienLoLleva(
  llave: LlaveDeContenido,
  {
    tipoEntidad: tipo,
    id,
    sobre,
    metadatos,
  }: Pick<RegistroLocal, 'id' | 'sobre' | 'tipoEntidad' | 'metadatos'>,
): LoQueLleva | null {
  if (!esTipoDeContenido(tipo)) return null;
  const { pertenece, cuelgaDe } = FICHAS[tipo];
  if (cuelgaDe !== undefined) {
    return describirContenido(llave, { tipo, id, sobre, metadatos }).cuelgaDe;
  }
  const suyo = pertenece === undefined ? undefined : metadatos[pertenece.campo];
  return pertenece === undefined || typeof suyo !== 'string'
    ? null
    : { tipo: pertenece.tipo, id: suyo };
}

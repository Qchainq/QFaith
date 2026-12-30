// Algo que alguien elige hacer, y cuánto quiere hacerlo.
//
// Aquí va lo que se guarda: qué es, cuánto y por qué la quiere. Cuánto lleva no se guarda
// nunca: se cuenta cada vez con lo que hay en los demás módulos (`use-cases/avance.ts`). Así
// no puede decir una cosa la meta y otra el hábito.
//
// Solo se cuenta lo hecho. Ni rachas, ni porcentajes, ni lo que falta (invariante 12).
import { z } from 'zod';

import type { ConMarca } from '@shared/database/tipos';
import { esquemaDia } from '@shared/services/contenido/agenda';
import type { TipoContenido } from '@shared/services/contenido/catalogo';
import type { Guardado } from '@shared/services/contenido/repositorioCifrado';

/** En el orden en que se ofrecen. */
export const CLASES_DE_META = [
  'leer',
  'habito',
  'personas',
  'diario',
  'plan',
  'predicacion',
  'propia',
] as const;
export type ClaseDeMeta = (typeof CLASES_DE_META)[number];

/**
 * En qué se cuenta. `semana` y `mes` son los últimos siete y los últimos treinta días, con hoy
 * incluido, y no los del calendario: esos volverían a cero de golpe.
 */
export const VENTANAS = ['semana', 'mes', 'total'] as const;
export type Ventana = (typeof VENTANAS)[number];

/** Las que puede llevar cada clase. La primera es la que se propone. */
export const VENTANAS_DE: Readonly<
  Record<ClaseDeMeta, readonly [propuesta: Ventana, ...otras: Ventana[]]>
> = {
  leer: ['semana'],
  habito: ['semana'],
  personas: ['semana', 'mes'],
  diario: ['semana', 'mes'],
  // Las dos acaban solas: al terminar el plan, y al hacer todos los pasos.
  plan: ['total'],
  predicacion: ['total'],
  propia: ['semana', 'mes', 'total'],
};

/** Las que son de algo que ya está en otro módulo, y de qué. */
export const DE_QUE_ES: Readonly<Partial<Record<ClaseDeMeta, TipoContenido>>> = {
  habito: 'habits',
  plan: 'user_reading_plans',
  predicacion: 'teachings',
};

/** Las que se apuntan con la mano. Las demás se cuentan solas. */
export const seApuntaAMano = (clase: ClaseDeMeta): boolean =>
  clase === 'propia' || clase === 'personas';

/** Cada día cuenta una vez, o cuenta cada vez que se apunta. */
export const unaPorDia = ({ clase, ventana }: Pick<ContenidoMeta, 'clase' | 'ventana'>): boolean =>
  clase === 'propia' && ventana !== 'total';

export const CUANTO_COMO_MUCHO: Readonly<Record<Ventana, number>> = {
  semana: 7,
  mes: 30,
  total: 1000,
};
export const EN_MARCHA_COMO_MUCHO = 5;
export const EN_INICIO_COMO_MUCHO = 3;
export const LARGO_DEL_TITULO = 80;
export const LARGO_DEL_PORQUE = 500;
/** Las de una meta de cada día durante casi tres años. Después se sueltan las más viejas. */
export const MARCAS_QUE_SE_GUARDAN = 1000;

/** Algo apuntado con la mano. Su identificador permite juntar las de dos teléfonos. */
const esquemaMarca = z.object({
  id: z.string().min(1).max(64),
  dia: esquemaDia,
  /**
   * Un encuentro que se apuntó con una cita de ese día ya contada: es otro. Sin esto puede ser
   * el mismo, y no se cuenta dos veces.
   */
  ademas: z.literal(true).optional().catch(undefined),
});
export type Marca = Readonly<z.infer<typeof esquemaMarca>>;

/**
 * Lo que viaja cifrado.
 *
 * Lo que solo acompaña lleva `catch`: si no se entiende, la meta se ve sin ello, y al guardar
 * se conserva como estuviera. Lo que hace falta para contar no lo lleva: contar sobre algo
 * que no se ha entendido sería decir un número inventado, y es mejor que no se abra.
 */
export const esquemaContenidoMeta = z.object({
  /** Una clase que aquí no se conoce se cuenta como algo suyo, con lo que tenga apuntado. */
  clase: z.enum(CLASES_DE_META).catch('propia'),
  /**
   * Su nombre si es `propia`. Si es de un hábito, un plan o una predicación, cómo se llamaba
   * al elegirlo, por si aquello se borra. Vacío en las demás.
   */
  titulo: z.string().max(LARGO_DEL_TITULO).catch(''),
  de: z.object({ tipo: z.string(), id: z.string() }).nullable().catch(null),
  /** De un plan o una predicación, lo que tenía al elegirlo. Manda lo que tenga ahora. */
  cuanto: z.number().int().min(1).max(CUANTO_COMO_MUCHO.total),
  ventana: z.enum(VENTANAS),
  /** El día para el que la quiere, si es en total y se ha puesto uno. */
  hasta: esquemaDia.nullable().catch(null),
  empezada: esquemaDia,
  /** Por día. Lo que se cuenta solo no está aquí. */
  marcas: z.array(esquemaMarca).max(MARCAS_QUE_SE_GUARDAN),
  /** Para qué la quiere. No sale en Inicio. */
  porque: z.string().max(LARGO_DEL_PORQUE).catch(''),
  /** Desde qué día la ha dejado por ahora. */
  pausada: esquemaDia.nullable().catch(null),
  cumplida: esquemaDia.nullable().catch(null),
  /**
   * La dio por cumplida la persona. Si no, se anotó sola al terminar lo suyo, y si aquello
   * deja de estar terminado vuelve a estar en marcha.
   */
  cumplidaAMano: z.boolean().catch(false),
  /** El recuerdo del Memorial que nació de haberla cumplido: dos de lo mismo sobran. */
  recuerdo: z.string().nullable().catch(null),
});
export type ContenidoMeta = z.infer<typeof esquemaContenidoMeta>;

export type Meta = Readonly<Guardado<ContenidoMeta>>;

export const enMarcha = ({ pausada, cumplida }: Pick<Meta, 'pausada' | 'cumplida'>): boolean =>
  pausada === null && cumplida === null;

/** Lo que hay en el formulario. */
export const esquemaFormularioMeta = z.object({
  /** `null` mientras no se ha elegido qué. */
  clase: z.enum(CLASES_DE_META).nullable(),
  titulo: z.string(),
  de: z.object({ tipo: z.string(), id: z.string() }).nullable(),
  cuanto: z.number().int(),
  ventana: z.enum(VENTANAS),
  hasta: esquemaDia.nullable(),
  porque: z.string(),
});
export type FormularioMeta = z.infer<typeof esquemaFormularioMeta>;

/** Lo que se quiere guardar. Lo apuntado y los estados los ponen las acciones. */
export interface BorradorMeta extends FormularioMeta, ConMarca {
  /** Sin él, es nueva. */
  readonly id?: string;
}

const VACIO: FormularioMeta = {
  clase: null,
  titulo: '',
  de: null,
  cuanto: 3,
  ventana: 'semana',
  hasta: null,
  porque: '',
};

/** El formulario de una que ya está, o el de una nueva con lo que se sepa de ella. */
export function formularioDe(meta: Partial<FormularioMeta> = {}): FormularioMeta {
  const { clase, titulo, de, cuanto, ventana, hasta, porque } = { ...VACIO, ...meta };
  return { clase, titulo, de, cuanto, ventana, hasta, porque };
}

/** Con cuánto empieza cada una, si no son tres. */
const CUANTO_PROPUESTO: Readonly<Partial<Record<ClaseDeMeta, number>>> = {
  leer: 4,
  personas: 1,
  diario: 2,
};

export const cuantoQueCabe = (cuanto: number, ventana: Ventana): number =>
  Math.min(CUANTO_COMO_MUCHO[ventana], Math.max(1, Math.trunc(cuanto)));

/** Al elegir otra clase u otra ventana, el resto del formulario tiene que seguir valiendo. */
export function alElegir(
  formulario: FormularioMeta,
  elegido: { readonly clase: ClaseDeMeta } | { readonly ventana: Ventana },
): FormularioMeta {
  const cambia = 'clase' in elegido && elegido.clase !== formulario.clase;
  const { clase } = { ...formulario, ...elegido };
  const pedida = 'ventana' in elegido ? elegido.ventana : formulario.ventana;
  const [propuesta, ...otras] = clase === null ? VENTANAS : VENTANAS_DE[clase];
  const ventana = otras.includes(pedida) ? pedida : propuesta;
  const propuesto = CUANTO_PROPUESTO[clase ?? 'propia'] ?? VACIO.cuanto;
  return {
    ...formulario,
    clase,
    // Lo elegido era de la otra clase.
    ...(cambia ? { titulo: '', de: null } : {}),
    ventana,
    // Cuatro días leyendo y cuatro personas a la semana no son lo mismo: cada una, el suyo.
    cuanto: cambia ? propuesto : cuantoQueCabe(formulario.cuanto, ventana),
    hasta: clase === 'propia' && ventana === 'total' ? formulario.hasta : null,
  };
}

/** Recién elegida la clase, con lo que trae puesto: ahí no hay nada escrito que perder. */
export const sinNadaPuesto = (formulario: FormularioMeta): boolean =>
  formulario.clase === null ||
  JSON.stringify(formulario) ===
    JSON.stringify(alElegir(formularioDe(), { clase: formulario.clase }));

/** De qué hábito, plan o predicación es. De los dos últimos se dice cuánto tienen. */
export function alElegirDeCual(
  formulario: FormularioMeta,
  {
    id,
    titulo,
    cuantos,
  }: { readonly id: string; readonly titulo: string; readonly cuantos?: number },
): FormularioMeta {
  const tipo = formulario.clase === null ? undefined : DE_QUE_ES[formulario.clase];
  if (tipo === undefined) return formulario;
  return {
    ...formulario,
    titulo,
    de: { tipo, id },
    cuanto: cuantoQueCabe(cuantos ?? formulario.cuanto, formulario.ventana),
  };
}

/** Con las que se empieza de un toque: no hay que elegir nada más. */
export const SUGERENCIAS: readonly FormularioMeta[] = [
  alElegir(formularioDe(), { clase: 'leer' }),
  alElegir(formularioDe(), { clase: 'personas' }),
  alElegir(formularioDe(), { clase: 'diario' }),
];

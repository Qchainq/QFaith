// Los planes que escribe Agenda de Líder, con la forma de los demás.
//
// Aquí se les pone el idioma de quien lee. Se construyen al pedirlos y se guardan: un plan se
// mira desde muchas pantallas, y lo que dice es siempre lo mismo.
import { FICHAS_ESCRITAS } from './fichas';
import { DIAS_DE } from './dias';
import type { DiaEscrito, FichaEscrita } from './escrito';
import type { FichaGuiada } from '../models/guia';
import { capitulosDe, claveDeCapitulo, escribirLectura } from '../models/lectura';
import type { DiaPlan, Plan, ReferenciaPlan } from '../models/plan';
import { LIBROS_EN_ORDEN } from '../models/reparto';

export type IdiomaEscrito = 'es' | 'en';
export const IDIOMAS_DE_LOS_PLANES: readonly IdiomaEscrito[] = ['es', 'en'];

/** El que hay para ese idioma del teléfono. Los planes se escriben en los de la aplicación. */
const elIdioma = (idioma: string): IdiomaEscrito => (idioma.startsWith('en') ? 'en' : 'es');

/** Un plan de la casa: lo de cualquier plan, y su ficha. */
export type PlanDeLaCasa = Plan & { readonly guia: FichaGuiada };

const POR_NUMERO: ReadonlyMap<number, FichaEscrita> = new Map(
  FICHAS_ESCRITAS.map((ficha) => [ficha.numero, ficha]),
);

export const esDeLaCasa = (numero: number | null): numero is number =>
  numero !== null && POR_NUMERO.has(numero);

// ── Los identificadores ──────────────────────────────────────────────────

const PREFIJO = '91a00000-0000-4000-8000-';
const LOS_DE_LA_CASA = /^91a00000-0000-4000-8000-(\d{12})$/;

/** El de su ficha. Es el mismo con el que se publicaron en el servidor los primeros. */
export const idDePlanDeLaCasa = (numero: number, idioma: string): string =>
  `${PREFIJO}${String(numero * 10_000 + (IDIOMAS_DE_LOS_PLANES.indexOf(elIdioma(idioma)) + 1) * 1_000).padStart(12, '0')}`;

/** Qué plan de la casa es ese, en el idioma que sea. `null` si es de otro sitio. */
export function numeroDePlan(id: string): number | null {
  const cola = LOS_DE_LA_CASA.exec(id)?.[1];
  const numero = cola === undefined ? null : Math.floor(Number(cola) / 10_000);
  return esDeLaCasa(numero) ? numero : null;
}

/**
 * Qué plan de la casa se sigue en esa inscripción. `null` si es de otro sitio, o a medida.
 *
 * Puede ser uno que esta versión todavía no conozca: se empezó en otro teléfono, ya actualizado.
 */
export const guiaDe = ({
  planId,
  propio,
}: {
  readonly planId: string;
  readonly propio: { readonly guia?: number | null | undefined } | null;
}): number | null => propio?.guia ?? numeroDePlan(planId);

// ── Las referencias ──────────────────────────────────────────────────────

/** `MAT 6:5-8` → Mateo, 6, del 5 al 8. */
export function referenciaEscrita(cita: string): ReferenciaPlan {
  const [, libro = '', capitulo = '', desde, hasta = desde] =
    /^(\S{3}) (\d+)(?::(\d+)(?:-(\d+))?)?$/.exec(cita) ?? [];
  return {
    libro,
    capitulo: Number(capitulo),
    ...(desde === undefined
      ? {}
      : { versiculoInicial: Number(desde), versiculoFinal: Number(hasta) }),
  };
}

const capituloEscrito = (cita: string): string => {
  const { libro, capitulo } = referenciaEscrita(cita);
  return claveDeCapitulo(libro, capitulo);
};

/** Los capítulos de ese día, sin repetir. */
const lecturaDelDia = ({ leer }: DiaEscrito): string =>
  escribirLectura([...new Set(leer.map(capituloEscrito))]);

/**
 * Los capítulos de cada día: lo que se guarda en la inscripción y lo que se propone a un grupo.
 *
 * Con ellos, una versión de la aplicación que no conozca este plan enseña al menos qué se lee.
 */
export function lecturasDelPlan(numero: number): readonly string[] {
  return (DIAS_DE.get(numero)?.() ?? []).map(lecturaDelDia);
}

/** De qué libros es, en el orden de la Biblia. */
export function librosDelPlan(numero: number): readonly string[] {
  const suyos = new Set(
    lecturasDelPlan(numero)
      .flatMap(capitulosDe)
      .map((clave) => clave.slice(0, 3)),
  );
  return LIBROS_EN_ORDEN.filter((libro) => suyos.has(libro));
}

// ── Los planes ───────────────────────────────────────────────────────────

function conSuFicha(ficha: FichaEscrita, idioma: IdiomaEscrito, id: string): PlanDeLaCasa {
  const { numero, coleccion, nivel, minutos, para, luego, semanas } = ficha;
  return {
    id,
    autor: 'qfaith',
    titulo: ficha[idioma].titulo,
    descripcion: ficha[idioma].descripcion,
    idioma,
    dias: ficha.dias,
    esDePago: false,
    guia: {
      numero,
      coleccion,
      nivel,
      minutos,
      para,
      luego,
      semanas: semanas.map((semana) => semana[idioma]),
    },
  };
}

function comoDia(dia: DiaEscrito, i: number, idioma: IdiomaEscrito, planId: string): DiaPlan {
  const { titulo, texto, preguntas, oracion, accion } = dia[idioma];
  return {
    id: `${planId}-${i + 1}`,
    planId,
    numero: i + 1,
    titulo,
    contenido: texto,
    referencias: dia.leer.map(referenciaEscrita),
    preguntas,
    guia: {
      esRepaso: dia.tipo === 'repaso',
      corto: referenciaEscrita(dia.corto),
      hondo: (dia.hondo ?? []).map(referenciaEscrita),
      oracion,
      accion,
      abre: dia.abre ?? null,
      cuidado: dia.cuidado ?? null,
      preguntasEnOtrosIdiomas: IDIOMAS_DE_LOS_PLANES.filter((otro) => otro !== idioma).map(
        (otro) => dia[otro].preguntas,
      ),
    },
  };
}

const fichas = new Map<IdiomaEscrito, readonly PlanDeLaCasa[]>();

/** Todos, en ese idioma, por su número. Sin abrir ninguno. */
export function planesDeLaCasa(idioma: string): readonly PlanDeLaCasa[] {
  const cual = elIdioma(idioma);
  const ya = fichas.get(cual);
  if (ya !== undefined) return ya;
  const todos = FICHAS_ESCRITAS.map((ficha) =>
    conSuFicha(ficha, cual, idDePlanDeLaCasa(ficha.numero, cual)),
  );
  fichas.set(cual, todos);
  return todos;
}

export interface PlanDeLaCasaConDias {
  readonly plan: PlanDeLaCasa;
  readonly dias: readonly DiaPlan[];
}

const abiertos = new Map<string, PlanDeLaCasaConDias>();

/**
 * Uno, con todos sus días. `null` si esta versión no lo conoce.
 *
 * @param planId Con qué identificador se busca: el suyo, o el de la inscripción de quien lo sigue.
 */
export function planDeLaCasa(
  numero: number,
  idioma: string,
  planId = idDePlanDeLaCasa(numero, idioma),
): PlanDeLaCasaConDias | null {
  const ficha = POR_NUMERO.get(numero);
  const escritos = DIAS_DE.get(numero)?.();
  if (ficha === undefined || escritos === undefined) return null;
  const cual = elIdioma(idioma);
  const clave = `${cual} ${planId}`;
  const ya = abiertos.get(clave);
  if (ya !== undefined) return ya;
  const hecho = {
    plan: conSuFicha(ficha, cual, planId),
    dias: escritos.map((dia, i) => comoDia(dia, i, cual, planId)),
  };
  abiertos.set(clave, hecho);
  return hecho;
}

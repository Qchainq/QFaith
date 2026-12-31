// De lo que hay guardado a lo que se ve en el taller, y de vuelta.
//
// Cada parada del taller cambia lo suyo y se guarda sola, sobre lo que haya guardado en ese
// momento. Mientras se escribe la idea ha podido llegar de otro teléfono un bosquejo nuevo,
// y guardar la predicación entera lo borraría (invariante 5).
import {
  esLoMismo,
  juntarCampos,
  juntarLista,
  juntarValor,
  type Juntador,
  type Junto,
} from '@shared/services/contenido/juntar';
import { MAXIMO_DE_PASOS } from '@shared/services/contenido/lider';
import {
  LARGO_DE_COMO_FUE,
  LARGO_DE_LA_SERIE,
  LARGO_DE_LOS_APUNTES,
  LARGO_DE_UNA_RESPUESTA,
  LARGO_DEL_BOSQUEJO,
  LARGO_DEL_PROPOSITO,
  LARGO_DEL_TITULO_DE_UN_BLOQUE,
  MAXIMO_DE_BLOQUES,
  MAXIMO_DE_ENSAYOS,
  type Bloque,
  type Ensayo,
  type Estudio,
  type Proposito,
  type Respuesta,
  type Vez,
} from '@shared/services/contenido/predicacion';
import { claveDeReferencia, MAXIMO_DE_PASAJES } from '@shared/services/contenido/referencia';

import {
  LARGO_DE_LA_IDEA,
  LARGO_DEL_LUGAR,
  LARGO_DEL_TITULO,
  type ContenidoPredicacion,
  type PasoConDia,
  type Taller,
} from '../models/predicacion';
import { noVale } from './noVale';

/** El identificador del bloque en que se ve un bosquejo escrito de una pieza. */
export const BLOQUE_DE_ANTES = 'bosquejo';

type ConBosquejo = Pick<ContenidoPredicacion, 'bosquejo' | 'bloques'>;

/**
 * El bosquejo por bloques, se escribiera como se escribiera.
 *
 * El de una pieza es un bloque libre. Puede estar junto a otros: una versión de antes no
 * los conoce, y lo que se escriba en ella va ahí. Se ve al final, y no se pierde.
 */
export function bloquesDe({ bosquejo, bloques }: ConBosquejo): readonly Bloque[] {
  if (bosquejo.trim() === '') return bloques;
  const usados = new Set(bloques.map(({ id }) => id));
  let id = BLOQUE_DE_ANTES;
  // Siempre el mismo mientras no se guarde por bloques: dos teléfonos tienen que verlo igual.
  for (let otro = 2; usados.has(id); otro += 1) id = `${BLOQUE_DE_ANTES}-${otro}`;
  return [
    ...bloques,
    {
      id,
      clase: 'libre',
      titulo: '',
      texto: bosquejo,
      pasajes: [],
      minutos: null,
      deIlustracion: null,
      guia: '',
    },
  ];
}

/** Los pasos, cada uno con el día para el que se quiere. */
export function pasosConDia({
  pasos,
  diasDePasos,
}: Pick<ContenidoPredicacion, 'pasos' | 'diasDePasos'>): readonly PasoConDia[] {
  const dias = new Map(diasDePasos.map(({ id, dia }) => [id, dia]));
  return pasos.map((paso) => ({ ...paso, dia: dias.get(paso.id) ?? null }));
}

/** Lo que se ve en el taller. */
export const tallerDe = (contenido: ContenidoPredicacion): Taller => ({
  titulo: contenido.titulo,
  clase: contenido.clase,
  fecha: contenido.fecha,
  hora: contenido.hora,
  lugar: contenido.lugar,
  aviso: contenido.aviso,
  serie: contenido.serie,
  minutos: contenido.minutos,
  pasajes: contenido.pasajes,
  estudio: contenido.estudio,
  idea: contenido.idea,
  proposito: contenido.proposito,
  bloques: bloquesDe(contenido),
  pasos: pasosConDia(contenido),
  ensayos: contenido.ensayos,
  veces: contenido.veces,
});

/**
 * Lo del taller, como se guarda.
 *
 * Mientras no se toquen los bloques, un bosquejo de una pieza se queda donde estaba: quien
 * tenga otro teléfono sin actualizar lo sigue viendo allí. Al tocarlos pasa a ser uno más.
 * En `habia` van las formas de guardarlo que ya existen, por si alguna dice justo eso.
 */
export function contenidoDe(
  taller: Taller,
  ...habia: readonly [ConBosquejo, ...ConBosquejo[]]
): ContenidoPredicacion {
  const { pasos, bloques, pasajes, estudio, ensayos, veces, ...lo } = taller;
  const comoEstaba = habia.find((una) => esLoMismo(bloques, bloquesDe(una)));
  return {
    ...lo,
    // Sin día no hay a qué hora, ni de qué avisar.
    ...(lo.fecha === null ? { hora: null, aviso: null } : {}),
    pasajes: [...pasajes],
    estudio: { ...estudio, respuestas: [...estudio.respuestas] },
    ...(comoEstaba === undefined
      ? {
          bosquejo: '',
          bloques: bloques.map((bloque) => ({ ...bloque, pasajes: [...bloque.pasajes] })),
        }
      : { bosquejo: comoEstaba.bosquejo, bloques: comoEstaba.bloques }),
    pasos: pasos.map(({ id, texto, hecho }) => ({ id, texto, hecho })),
    diasDePasos: pasos.flatMap(({ id, dia }) => (dia === null ? [] : [{ id, dia }])),
    ensayos: ensayos.map((uno) => ({ ...uno, porBloque: [...uno.porBloque] })),
    veces: [...veces],
  };
}

// ── Juntar ──

const porId = ({ id }: { readonly id: string }): string => id;

/** El día y la hora son una sola cosa: el sábado a las seis no es el domingo a las seis. */
type Cuando = Pick<Taller, 'fecha' | 'hora'>;
const cuandoDe = (uno: Partial<Taller>, siNo: Cuando): Cuando => ({
  fecha: uno.fecha === undefined ? siNo.fecha : uno.fecha,
  hora: uno.hora === undefined ? siNo.hora : uno.hora,
});

const juntarEnsayos: Juntador<readonly Ensayo[]> = (antes, aqui, alli) => {
  const { valor, choca } = juntarLista<Ensayo>(({ fecha }) => fecha)(antes, aqui, alli);
  const enOrden = [...valor].sort((uno, otro) => (uno.fecha < otro.fecha ? -1 : 1));
  return { valor: enOrden.slice(-MAXIMO_DE_ENSAYOS), choca };
};

const JUNTADORES: {
  readonly [Campo in Exclude<keyof Taller, 'fecha' | 'hora'>]: Juntador<Taller[Campo]>;
} = {
  titulo: juntarValor,
  clase: juntarValor,
  lugar: juntarValor,
  aviso: juntarValor,
  serie: juntarValor,
  minutos: juntarValor,
  idea: juntarValor,
  pasajes: juntarLista(claveDeReferencia),
  proposito: juntarCampos<Proposito>(),
  estudio: juntarCampos<Estudio>({
    respuestas: juntarLista<Respuesta>(({ pregunta }) => pregunta),
  }),
  bloques: juntarLista<Bloque>(
    porId,
    juntarCampos<Bloque>({ pasajes: juntarLista(claveDeReferencia) }),
  ),
  pasos: juntarLista<PasoConDia>(porId, juntarCampos<PasoConDia>()),
  ensayos: juntarEnsayos,
  veces: juntarLista<Vez>(porId, juntarCampos<Vez>()),
};

/** Lo que se ha cambiado en una parada. Solo lleva las partes que se tocan en ella. */
export interface CambioDelTaller {
  /** Como estaban la última vez que se supo. */
  readonly antes: Partial<Taller>;
  readonly ahora: Partial<Taller>;
}

/** Lo que se cambió aquí, sobre lo que hay. Lo que aquí no se tocó, como esté. */
export function juntarTaller({ antes, ahora }: CambioDelTaller, hay: Taller): Junto<Taller> {
  const juntarUno = <Campo extends keyof typeof JUNTADORES>(campo: Campo) => {
    const aqui = ahora[campo] as Taller[Campo] | undefined;
    if (aqui === undefined) return { valor: hay[campo], choca: false };
    const previo = antes[campo] as Taller[Campo] | undefined;
    // `juntarValor` y los demás reciben los tres del mismo campo: lo dice la tabla.
    const juntar = JUNTADORES[campo] as unknown as Juntador<Taller[Campo]>;
    return juntar(previo === undefined ? hay[campo] : previo, aqui, hay[campo]);
  };
  const cuando = juntarValor(cuandoDe(antes, hay), cuandoDe(ahora, hay), cuandoDe({}, hay));
  let choca = cuando.choca;
  const partes = (Object.keys(JUNTADORES) as (keyof typeof JUNTADORES)[]).map((campo) => {
    const junto = juntarUno(campo);
    choca ||= junto.choca;
    return [campo, junto.valor] as const;
  });
  return { valor: { ...hay, ...Object.fromEntries(partes), ...cuando.valor }, choca };
}

/**
 * Lo mismo para lo que se tiene en pantalla, que son solo unas partes. Lo de aquí manda: si
 * choca con lo que ha llegado, quien pregunta es quien guarda.
 */
export function juntarPartes<P extends Partial<Taller>>(
  { antes, ahora }: { readonly antes: P; readonly ahora: P },
  hay: P,
): P {
  const { valor } = juntarTaller({ antes, ahora }, hay as unknown as Taller);
  return Object.fromEntries(
    Object.keys(hay).map((campo) => [campo, valor[campo as keyof Taller]]),
  ) as P;
}

// ── Lo que no cabe ──

const letrasDelBloque = ({ titulo, texto }: Bloque): number => titulo.length + texto.length;
const letrasDe = (bloques: readonly Bloque[]): number =>
  bloques.reduce((suma, bloque) => suma + letrasDelBloque(bloque), 0);

/** Queda poco sitio, o ya no queda: es el momento de pasar una parte a otra. */
export const estaCasiLleno = (bloques: readonly Bloque[]): boolean =>
  letrasDe(bloques) > LARGO_DEL_BOSQUEJO * 0.9;

/** El que ya se pasaba, por juntar lo de dos teléfonos, puede quedarse como está. */
const noEntra = (bloques: readonly Bloque[], habia: readonly Bloque[]): boolean =>
  letrasDe(bloques) > Math.max(LARGO_DEL_BOSQUEJO, letrasDe(habia));

/**
 * Lo que se puede guardar de un bosquejo que se pasa: lo que ha crecido, menos lo que más, que
 * se queda como estaba. `null` si así tampoco entra.
 *
 * Quien pega un libro en una parte y sigue escribiendo en las demás no puede quedarse con
 * ninguna guardada. Lo que se quita no se guarda todavía: puede haberse pasado a la que no cabe.
 */
export function loQueCabe(
  bloques: readonly Bloque[],
  habia: readonly Bloque[],
): readonly Bloque[] | null {
  const antes = new Map(habia.map((bloque) => [bloque.id, bloque]));
  const estan = new Set(bloques.map(({ id }) => id));
  if (habia.some(({ id }) => !estan.has(id))) return null;
  const crecio = (bloque: Bloque): number => {
    const previo = antes.get(bloque.id);
    return letrasDelBloque(bloque) - (previo === undefined ? 0 : letrasDelBloque(previo));
  };
  const comoEstaban = new Set(bloques.filter((bloque) => crecio(bloque) < 0));
  const quedarian = (): readonly Bloque[] =>
    bloques.flatMap((bloque) => {
      if (!comoEstaban.has(bloque)) return [bloque];
      const previo = antes.get(bloque.id);
      return previo === undefined ? [] : [previo];
    });
  for (const cual of [...bloques].sort((uno, otro) => crecio(otro) - crecio(uno))) {
    if (!noEntra(quedarian(), habia)) break;
    comoEstaban.add(cual);
  }
  return noEntra(quedarian(), habia) ? null : quedarian();
}

/**
 * Lanza si algo no vale, con el texto que lo explica.
 *
 * No recorta ni quita espacios: se guarda mientras se escribe, y quitar el último borraría
 * el que se acaba de poner entre dos palabras.
 */
export function comprobarTaller(taller: Taller, habia: Taller): void {
  if (taller.titulo.trim() === '') noVale('sinTitulo');
  if (taller.titulo.length > LARGO_DEL_TITULO) noVale('tituloLargo');
  if (taller.lugar.length > LARGO_DEL_LUGAR) noVale('lugarLargo');
  if (taller.serie.length > LARGO_DE_LA_SERIE) noVale('serieLarga');
  if (taller.idea.length > LARGO_DE_LA_IDEA) noVale('ideaLarga');
  if (Object.values(taller.proposito).some(({ length }) => length > LARGO_DEL_PROPOSITO)) {
    noVale('propositoLargo');
  }
  if (taller.estudio.respuestas.some(({ texto }) => texto.length > LARGO_DE_UNA_RESPUESTA)) {
    noVale('respuestaLarga');
  }
  if (taller.estudio.apuntes.length > LARGO_DE_LOS_APUNTES) noVale('apuntesLargos');
  if (taller.bloques.length > MAXIMO_DE_BLOQUES) noVale('muchosBloques');
  if (taller.bloques.some(({ titulo }) => titulo.length > LARGO_DEL_TITULO_DE_UN_BLOQUE)) {
    noVale('tituloDeBloqueLargo');
  }
  // Juntando lo de dos teléfonos se puede pasar: entonces, que se pueda seguir quitando.
  if (noEntra(taller.bloques, habia.bloques)) noVale('bosquejoLargo');
  if (taller.pasos.length > MAXIMO_DE_PASOS) noVale('muchosPasos');
  if (
    taller.pasajes.length > MAXIMO_DE_PASAJES ||
    taller.bloques.some(({ pasajes }) => pasajes.length > MAXIMO_DE_PASAJES)
  ) {
    noVale('muchosPasajes');
  }
  if (
    taller.veces.some(
      ({ comoFue, cambiaria }) => Math.max(comoFue.length, cambiaria.length) > LARGO_DE_COMO_FUE,
    )
  ) {
    noVale('comoFueLargo');
  }
}

/** Un paso sin nada escrito, o una pregunta sin contestar, no se guarda. */
export function sinLoVacio<T extends Partial<Taller>>(partes: T): T {
  const { pasos, estudio } = partes;
  return {
    ...partes,
    ...(pasos === undefined ? {} : { pasos: pasos.filter(({ texto }) => texto.trim() !== '') }),
    ...(estudio === undefined
      ? {}
      : {
          estudio: {
            ...estudio,
            respuestas: estudio.respuestas.filter(({ texto }) => texto.trim() !== ''),
          },
        }),
  };
}

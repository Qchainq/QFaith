// Lo que se tiene de cada vez que se ven, puesto junto para enseñarlo.
//
// De una misma vez puede haber dos: en dos teléfonos sin conexión se escribe algo de la
// reunión del martes, y al elegir se quedan las dos versiones. Aquí se ven como una sola; al
// guardar, `gestionEncuentros.ts` las deja en una.
import type { Paso } from '@shared/services/contenido/lider';

import {
  mudanzasDe,
  seRepite,
  serieDe,
  type Apunte,
  type Mudanza,
  type Ocasion,
} from '../models/apunte';
import { claveDeFormulario, leerClaveDeFormulario } from '../models/clave';
import {
  puntosPorTratar,
  type ContenidoEncuentro,
  type CualVez,
  type Encuentro,
} from '../models/encuentro';
import { caeEn, proximaVez } from '../models/repeticion';

type ConPuntos = { readonly puntos: readonly Paso[] };

/** Lo de una vez, esté en uno o en varios. */
export interface LoDeLaVez extends ContenidoEncuentro {
  /** El primero es el que se queda al guardar. */
  readonly ids: readonly [string, ...string[]];
}

type ConEdad = Pick<Encuentro, 'id' | 'creadoEn'>;
/** El que se escribió antes, primero: así todos los teléfonos se quedan con el mismo. */
const porAntiguedad = (uno: ConEdad, otro: ConEdad): number =>
  uno.creadoEn.localeCompare(otro.creadoEn) || uno.id.localeCompare(otro.id);

/** Cada punto una vez. Si en alguno ya se trató, se trató. */
function juntarPuntos(encuentros: readonly Encuentro[]): Paso[] {
  const juntos = new Map<string, Paso>();
  for (const punto of encuentros.flatMap(({ puntos }) => puntos)) {
    const antes = juntos.get(punto.id);
    juntos.set(
      punto.id,
      antes === undefined ? punto : { ...antes, hecho: antes.hecho || punto.hecho },
    );
  }
  return [...juntos.values()];
}

const ENTRE_NOTAS = '\n\n';
const entera = (nota: string): string => `${ENTRE_NOTAS}${nota}${ENTRE_NOTAS}`;

/** Una detrás de otra. La que ya está en las de antes, tal cual, no se repite. */
export const juntarNotas = (notas: readonly string[]): string =>
  notas
    .map((nota) => nota.trim())
    .reduce(
      (juntas, nota) =>
        nota === '' || entera(juntas).includes(entera(nota))
          ? juntas
          : [juntas, nota].filter((una) => una !== '').join(ENTRE_NOTAS),
      '',
    );

/** Todos los que son de la misma vez, como uno. `null` si no hay ninguno. */
export function juntar(encuentros: readonly Encuentro[]): LoDeLaVez | null {
  const enOrden = [...encuentros].sort(porAntiguedad);
  const [primero, ...resto] = enOrden;
  if (primero === undefined) return null;
  // Cómo se llamaba y con quién era lo copia cada vez que se guarda: vale lo último.
  const { titulo, personas } = enOrden.reduce((uno, otro) =>
    otro.actualizadoEn > uno.actualizadoEn ? otro : uno,
  );
  return {
    ids: [primero.id, ...resto.map(({ id }) => id)],
    apunteId: primero.apunteId,
    dia: primero.dia,
    titulo,
    personas,
    puntos: juntarPuntos(enOrden),
    notas: juntarNotas(enOrden.map(({ notas }) => notas)),
  };
}

/** Lo de una vez de una cita. Se busca por lo que lleva dentro, y nunca por su identificador. */
export const deLaVez = (
  encuentros: readonly Encuentro[],
  { apunteId, dia }: CualVez,
): LoDeLaVez | null =>
  juntar(
    // Dos charlas del mismo día, sin cita, son dos charlas.
    apunteId === '' ? [] : encuentros.filter((uno) => uno.apunteId === apunteId && uno.dia === dia),
  );

/** El que se nombra, con los que sean de su misma vez. */
export function conSuId(encuentros: readonly Encuentro[], id: string): LoDeLaVez | null {
  const suyo = encuentros.find((uno) => uno.id === id);
  if (suyo === undefined) return null;
  return suyo.apunteId === '' ? juntar([suyo]) : deLaVez(encuentros, suyo);
}

/**
 * De qué se escribe: una vez de una cita, o una charla que no estaba apuntada.
 *
 * Lleva cómo se llama la cita y con quién es, para dejarlo copiado: si se borra, lo que se
 * habló sigue diciendo de qué era.
 */
export interface DeQue extends CualVez {
  /** De una charla, cuál: no hay cita por la que buscarla. */
  readonly id?: string;
  readonly titulo: string;
  readonly personas: readonly string[];
}

/** De qué es, y lo que hay escrito de ello, si hay algo. */
export interface LoDeUna {
  readonly de: DeQue;
  readonly lo: LoDeLaVez | null;
}

export const loDeLaCita = (
  { id, titulo, personas }: Apunte,
  dia: string,
  encuentros: readonly Encuentro[],
): LoDeUna => ({
  de: { apunteId: id, dia, titulo, personas },
  lo: deLaVez(encuentros, { apunteId: id, dia }),
});

export const loDeSiMismo = (lo: LoDeLaVez): LoDeUna => ({
  lo,
  de: {
    ...(lo.apunteId === '' ? { id: lo.ids[0] } : {}),
    apunteId: lo.apunteId,
    dia: lo.dia,
    titulo: lo.titulo,
    personas: lo.personas,
  },
});

/** Con qué se nombra en la clave de sus formularios. */
export const claveDeLoDe = ({ id, apunteId, dia }: DeQue): string =>
  id ?? claveDeFormulario({ id: apunteId, dia });

/** ¿Sigue la cita teniendo esa vez? Se pudo borrar, saltar o pasar a otro día. */
export const tieneEsaVez = (apunte: Apunte, dia: string): boolean =>
  seRepite(apunte) ? caeEn(serieDe(apunte), dia) : apunte.fecha === dia;

/** Dónde está ahora la vez que se nombra. Si no se ha movido, es ella misma. */
export type DondeEsta = <C extends CualVez>(cual: C) => C;

/** Una serie que se quedó con las veces de otra desde un día, y a qué día se llevó la primera. */
interface Corte extends Pick<Mudanza, 'dia' | 'a'> {
  readonly nueva: Apunte;
}

/**
 * Lee de las citas a dónde fue cada vez que se movió, y qué serie se quedó con las que venían.
 *
 * Solo la que ya no está donde estaba: si aquel día vuelve a haberla, lo de ese día es suyo. Y
 * si dos teléfonos la movieron a la vez, va con la que se apuntó antes, la misma en los dos.
 *
 * Lo dicen las de ahora. La serie de la que salieron no hace falta: sin veces que le queden se
 * va sola a la papelera, y lo que se escribió en ella tiene que seguir encontrándose.
 */
export function crearDondeEsta(apuntes: readonly Apunte[]): DondeEsta {
  const porId = new Map(apuntes.map((apunte) => [apunte.id, apunte]));
  const fueA = new Map<string, CualVez>();
  const cortes = new Map<string, Corte[]>();
  const cortar = (de: string, corte: Corte): void => {
    cortes.set(de, [...(cortes.get(de) ?? []), corte]);
  };
  const otras = apuntes.filter(({ sigueA, vieneDe }) => sigueA !== undefined || vieneDe?.length);
  for (const nueva of otras.sort(porAntiguedad)) {
    const { id, sigueA } = nueva;
    const mudanzas = mudanzasDe(nueva);
    for (const { de, dia, a, siguen } of mudanzas) {
      if (siguen && seRepite(nueva)) cortar(de, { nueva, dia, a });
      const clave = claveDeFormulario({ id: de, dia });
      const era = porId.get(de);
      const sigueAlli = era !== undefined && tieneEsaVez(era, dia);
      if (fueA.has(clave) || sigueAlli || !tieneEsaVez(nueva, a)) continue;
      fueA.set(clave, { apunteId: id, dia: a });
    }
    // La separó un teléfono que no anota esto, y no se sabe desde qué día.
    const sinAnotar = !mudanzas.some(({ de }) => de === sigueA);
    if (sigueA !== undefined && sinAnotar && seRepite(nueva)) {
      cortar(sigueA, { nueva, dia: '', a: '' });
    }
  }
  /** Las que se quedaron con lo de esa desde ese día o desde antes, la última la primera. */
  const lasQueSiguen = ({ apunteId, dia }: CualVez): readonly string[] => {
    const serie = porId.get(apunteId);
    // La que se quitó suelta no era de ninguna de ellas.
    if (serie?.saltadas.includes(dia)) return [];
    // Si se cambió de día, ni el que dejó la primera ni al que se llevó son de otra: de esos dos
    // solo vale lo que esté anotado.
    const esSuya = (corte: Corte): boolean =>
      corte.a === corte.dia || (dia !== corte.dia && dia !== corte.a);
    return (cortes.get(apunteId) ?? [])
      .filter((corte) => corte.dia <= dia && esSuya(corte))
      .sort((uno, otro) => otro.dia.localeCompare(uno.dia) || porAntiguedad(uno.nueva, otro.nueva))
      .map(({ nueva }) => nueva.id);
  };
  const dondeFue = ({ apunteId, dia }: CualVez): CualVez | null => {
    const porMirar = [apunteId];
    for (const id of porMirar) {
      const vez = { apunteId: id, dia };
      const serie = porId.get(id);
      if (serie !== undefined && tieneEsaVez(serie, dia)) return vez;
      const movida = fueA.get(claveDeFormulario({ id, dia }));
      if (movida !== undefined) return movida;
      // Cambiarla «desde esta» dejó las que venían en otra, que después ha podido cambiar igual.
      porMirar.push(...lasQueSiguen(vez).filter((otra) => !porMirar.includes(otra)));
    }
    return null;
  };
  return (cual) => {
    const vez = dondeFue(cual);
    return vez === null || (vez.apunteId === cual.apunteId && vez.dia === cual.dia)
      ? cual
      : { ...cual, ...vez };
  };
}

/** Lo escrito, cada cosa con la vez en que está ahora su cita. */
export const enSuSitio = (
  encuentros: readonly Encuentro[],
  dondeEsta: DondeEsta,
): readonly Encuentro[] => encuentros.map(dondeEsta);

/** Al revés: de qué habla esa clave, si queda la cita o queda algo escrito. */
export function buscarLoDe(
  clave: string,
  {
    encuentros,
    apuntes,
  }: {
    readonly encuentros: readonly Encuentro[];
    readonly apuntes: readonly Apunte[];
  },
): LoDeUna | null {
  const dondeEsta = crearDondeEsta(apuntes);
  const todos = enSuSitio(encuentros, dondeEsta);
  const vez = leerClaveDeFormulario(clave);
  if (vez === null) {
    const lo = conSuId(todos, clave);
    return lo === null ? null : loDeSiMismo(lo);
  }
  const cual = dondeEsta({ apunteId: vez.id, dia: vez.dia });
  const apunte = apuntes.find(({ id }) => id === cual.apunteId);
  if (apunte !== undefined) {
    // Las que se movieron antes de que se anotara: la que no se repite es la misma.
    const sinAnotar = !seRepite(apunte) && apunte.vieneDe === undefined;
    return loDeLaCita(apunte, (sinAnotar ? apunte.fecha : null) ?? cual.dia, todos);
  }
  const lo = deLaVez(todos, cual);
  return lo === null ? null : loDeSiMismo(lo);
}

/** Cuántos puntos quedan por tratar en cada vez, con `claveDeFormulario` de clave. */
export function porTratarDeCadaVez(encuentros: readonly Encuentro[]): ReadonlyMap<string, number> {
  const deCadaUna = new Map<string, Encuentro[]>();
  for (const encuentro of encuentros) {
    if (encuentro.apunteId === '') continue;
    const clave = claveDeFormulario({ id: encuentro.apunteId, dia: encuentro.dia });
    deCadaUna.set(clave, [...(deCadaUna.get(clave) ?? []), encuentro]);
  }
  return new Map(
    [...deCadaUna].map(([clave, suyos]) => [
      clave,
      puntosPorTratar({ puntos: juntarPuntos(suyos) }),
    ]),
  );
}

/**
 * De qué serie salió primero cada una.
 *
 * Cambiar la reunión «desde enero» guarda otra serie, y mover una sola vez, una cita suelta.
 * Para quien va es la misma reunión, y lo que quedó pendiente en diciembre sigue pendiente.
 */
export function crearRaizDe(apuntes: readonly Apunte[]): (id: string) => string {
  const deQuien = new Map(apuntes.map(({ id, sigueA }) => [id, sigueA]));
  // De las que ya están en la papelera lo dicen las que salieron de ellas.
  for (const apunte of apuntes) {
    const antes = mudanzasDe(apunte).map(({ de }) => de);
    [...new Set(antes)].reduce<string | undefined>((madre, hija) => {
      if (!deQuien.has(hija)) deQuien.set(hija, madre);
      return hija;
    }, undefined);
  }
  return (id) => {
    const vistos = new Set<string>();
    let raiz = id;
    for (let otra = deQuien.get(raiz); otra !== undefined && !vistos.has(otra);) {
      vistos.add(raiz);
      raiz = otra;
      otra = deQuien.get(raiz);
    }
    return raiz;
  };
}

/** La última vez, antes de esta, en que se escribió algo. */
export function vezAnterior(
  encuentros: readonly Encuentro[],
  apuntes: readonly Apunte[],
  { apunteId, dia }: CualVez,
): LoDeLaVez | null {
  const raizDe = crearRaizDe(apuntes);
  const raiz = raizDe(apunteId);
  const [ultimo, ...antes] = encuentros.filter(
    (uno) => uno.apunteId !== '' && uno.dia < dia && raizDe(uno.apunteId) === raiz,
  );
  if (ultimo === undefined) return null;
  return deLaVez(
    encuentros,
    antes.reduce((uno, otro) => (otro.dia > uno.dia ? otro : uno), ultimo),
  );
}

/** Lo que quedó sin tratar y todavía no se ha traído. */
export const porTraer = (anterior: ConPuntos, esta: ConPuntos | null): readonly Paso[] =>
  anterior.puntos.filter(
    ({ id, hecho }) => !hecho && !(esta?.puntos ?? []).some((punto) => punto.id === id),
  );

export const salioDe = ({ ids }: Pick<LoDeLaVez, 'ids'>, { acuerdoDe }: Apunte): boolean =>
  ids.includes(acuerdoDe);

/**
 * Las tareas que salieron de esa vez, en el orden en que se acordaron. Las que se repiten, en
 * su próxima vez.
 */
export const acuerdosDe = (
  apuntes: readonly Apunte[],
  lo: Pick<LoDeLaVez, 'ids'>,
  hoy: string,
): readonly Ocasion[] =>
  apuntes
    .filter((apunte) => salioDe(lo, apunte))
    .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn) || a.id.localeCompare(b.id))
    .map((apunte) => ({
      apunte,
      dia: (seRepite(apunte) ? proximaVez(serieDe(apunte), hoy) : null) ?? apunte.fecha ?? '',
    }));

/**
 * Pone lo que alguien ha cambiado en la lista sobre lo que hay guardado ahora.
 *
 * La lista se guarda sola, y mientras se escribía ha podido llegar algo de otro teléfono.
 * Guardarla tal cual lo borraría sin que nadie se enterase (invariante 5).
 */
export function conLoCambiado(
  guardados: readonly Paso[],
  { antes, ahora }: { readonly antes: readonly Paso[]; readonly ahora: readonly Paso[] },
): Paso[] {
  const deAntes = new Map(antes.map((punto) => [punto.id, punto]));
  const deAhora = new Set(ahora.map(({ id }) => id));
  const queHay = new Map(guardados.map((punto) => [punto.id, punto]));
  return [
    ...ahora.flatMap((punto) => {
      const era = deAntes.get(punto.id);
      if (era === undefined) return [punto];
      const cambiado = punto.texto !== era.texto || punto.hecho !== era.hecho;
      const guardado = queHay.get(punto.id);
      // Se quitó en otro teléfono. Si aquí se acaba de tocar, es que hace falta.
      if (guardado === undefined) return cambiado ? [punto] : [];
      return [
        {
          ...guardado,
          ...(punto.texto === era.texto ? {} : { texto: punto.texto }),
          ...(punto.hecho === era.hecho ? {} : { hecho: punto.hecho }),
        },
      ];
    }),
    ...guardados.filter(({ id }) => !deAntes.has(id) && !deAhora.has(id)),
  ];
}

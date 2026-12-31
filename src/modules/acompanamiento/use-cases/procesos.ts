// Lo que se hace con un proceso.
//
// Todo cambio espera su turno, lee lo que hay en ese momento y pone encima solo lo suyo: se
// puede estar tocando el mismo desde la ficha, y a la vez llegar la respuesta de la persona.
import type { ConMarca, MarcaDeVersion } from '@shared/database/tipos';
import { esLoMismo } from '@shared/services/contenido/juntar';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';

import type { Etapa } from '../models/etapas';
import {
  estaEnPie,
  etapaDe,
  type Cierre,
  type ContenidoProceso,
  type EstadoDeObjetivo,
  type Objetivo,
} from '../models/registros';
import type { RepositorioRegistros } from '../repositories/repositorioRegistros';

type Repositorio = Pick<
  RepositorioRegistros,
  'cambiar' | 'idDe' | 'existe' | 'obtener' | 'porTurno' | 'guardar'
>;

export interface AlEmpezar {
  readonly personaId: string;
  readonly inicio: string;
  readonly puntoDePartida: string;
  readonly etapa: Etapa | null;
}

/** Empieza uno. Los que terminaron, o se quitaron, se quedan con su número. */
export async function empezarProceso(
  repositorio: Repositorio,
  { personaId, inicio, puntoDePartida, etapa }: AlEmpezar,
): Promise<string> {
  const nuevo = (numero: number): ContenidoProceso => ({
    clase: 'proceso',
    personaId,
    numero,
    inicio,
    puntoDePartida: puntoDePartida.trim(),
    pasos: etapa === null ? [] : [{ etapa, dia: inicio }],
    objetivos: [],
    temas: [],
    cierre: null,
  });
  return repositorio.porTurno(async () => {
    for (let numero = 1; ; numero += 1) {
      const contenido = nuevo(numero);
      const id = repositorio.idDe(contenido);
      if (await repositorio.existe(id)) {
        // Recién empezado y sin tocar es el mismo toque, dos veces.
        const hay = await repositorio.obtener(id);
        if (hay !== null && esLoMismo(hay, { ...hay, ...contenido })) return id;
        continue;
      }
      await repositorio.guardar({ id, contenido, marca: null });
      return id;
    }
  });
}

type Cambio = (proceso: ContenidoProceso) => ContenidoProceso;

const cambiar = async (
  repositorio: Pick<Repositorio, 'cambiar'>,
  procesoId: string,
  cambio: Cambio,
  marca?: MarcaDeVersion,
): Promise<ContenidoProceso | null> => repositorio.cambiar(procesoId, null, cambio, marca);

/**
 * La etapa con la que se empezó es de ese día: si se corrige cuándo fue, se mueve con él. Salvo
 * que después viniera otra antes: entonces ya no se sabría cuál fue primero.
 */
function desdeElNuevoInicio(
  { inicio: antes, pasos }: Pick<ContenidoProceso, 'inicio' | 'pasos'>,
  inicio: string,
): ContenidoProceso['pasos'] {
  const [primero, segundo] = pasos;
  if (primero === undefined || primero.dia !== antes) return pasos;
  if (segundo !== undefined && segundo.dia <= inicio) return pasos;
  return [{ ...primero, dia: inicio }, ...pasos.slice(1)];
}

/** Cuándo empezó y cómo estaba. */
export const corregirInicio = (
  repositorio: Repositorio,
  procesoId: string,
  { inicio, puntoDePartida, marca }: Pick<ContenidoProceso, 'inicio' | 'puntoDePartida'> & ConMarca,
) =>
  cambiar(
    repositorio,
    procesoId,
    (proceso) => ({
      ...proceso,
      inicio,
      puntoDePartida: puntoDePartida.trim(),
      pasos: desdeElNuevoInicio(proceso, inicio),
    }),
    marca,
  );

/**
 * Por dónde va ahora. Se puede volver a una de antes, o no decir ninguna.
 *
 * Cambiarla dos veces el mismo día es corregirla: solo queda la última.
 */
export const cambiarEtapa = (
  repositorio: Repositorio,
  procesoId: string,
  { etapa, dia }: { readonly etapa: Etapa | null; readonly dia: string },
) =>
  cambiar(repositorio, procesoId, (proceso) => {
    if (etapaDe(proceso) === etapa) return proceso;
    // Nunca antes que la última: está en la de más adelante, y al cambiar de país puede ser
    // todavía ayer.
    const ultimo = proceso.pasos.at(-1)?.dia ?? dia;
    const cuando = ultimo > dia ? ultimo : dia;
    const pasos = proceso.pasos.filter((paso) => paso.dia !== cuando);
    // Al corregirla puede quedar donde ya estaba: entonces no se ha movido.
    const igual = (pasos.at(-1)?.etapa ?? null) === etapa;
    return { ...proceso, pasos: igual ? pasos : [...pasos, { etapa, dia: cuando }] };
  });

// ── Objetivos ────────────────────────────────────────────────────────────

export interface ObjetivoEscrito {
  readonly texto: string;
  readonly revisar: string | null;
  /** Ya lo han hablado y los dos están de acuerdo. Si participa, lo dice ella: se le propone. */
  readonly acordado: boolean;
}

export const anadirObjetivo = (
  repositorio: Repositorio,
  procesoId: string,
  { texto, revisar, acordado }: ObjetivoEscrito,
  hoy: string,
  participa: boolean,
) => {
  const yaEsta = acordado && !participa;
  return cambiar(repositorio, procesoId, (proceso) => ({
    ...proceso,
    objetivos: [
      ...proceso.objetivos,
      {
        id: generarUuid(),
        texto: texto.trim(),
        estado: yaEsta ? 'acordado' : 'propuesto',
        desde: hoy,
        acordadoEl: yaEsta ? hoy : null,
        revisar,
        logradoEl: null,
        deElla: false,
        vuelta: 1,
        respuestaVista: '',
      },
    ],
  }));
};

const enUno =
  (objetivoId: string, cambio: (objetivo: Objetivo) => Objetivo): Cambio =>
  (proceso) => {
    let cambiado = false;
    const objetivos = proceso.objetivos.map((objetivo) => {
      if (objetivo.id !== objetivoId) return objetivo;
      const queda = cambio(objetivo);
      cambiado ||= queda !== objetivo;
      return queda;
    });
    return cambiado ? { ...proceso, objetivos } : proceso;
  };

/** Una más: lo que la persona contestó a la de antes ya no vale. */
const otraVez = (objetivo: Objetivo): Objetivo => ({
  ...objetivo,
  estado: 'propuesto',
  acordadoEl: null,
  logradoEl: null,
  vuelta: objetivo.vuelta + 1,
});

const yaCerrado = ({ estado }: Objetivo): boolean => estado === 'logrado' || estado === 'dejado';

/**
 * Cambia lo que dice o cuándo mirarlo. Si participa y cambia lo que dice, hay que volver a
 * preguntarle: aceptó otra cosa. Salvo que ya se lograra o se dejara, que ahí se queda.
 *
 * La vuelta sube siempre: en el otro teléfono puede saberse ya que ella participa, y su respuesta
 * era a lo que decía antes.
 */
export const corregirObjetivo = (
  repositorio: Repositorio,
  procesoId: string,
  objetivoId: string,
  { texto, revisar, marca }: Pick<ObjetivoEscrito, 'texto' | 'revisar'> & ConMarca,
  participa: boolean,
) =>
  cambiar(
    repositorio,
    procesoId,
    enUno(objetivoId, (objetivo) => {
      const dice = { ...objetivo, texto: texto.trim(), revisar };
      if (objetivo.texto === dice.texto) return dice;
      return participa && !yaCerrado(objetivo)
        ? otraVez(dice)
        : { ...dice, vuelta: objetivo.vuelta + 1 };
    }),
    marca,
  );

export const quitarObjetivo = (repositorio: Repositorio, procesoId: string, objetivoId: string) =>
  cambiar(repositorio, procesoId, (proceso) => ({
    ...proceso,
    objetivos: proceso.objetivos.filter(({ id }) => id !== objetivoId),
  }));

/** Lo que quien acompaña puede decir de uno. */
export type PonerObjetivo = Extract<
  EstadoDeObjetivo,
  'acordado' | 'propuesto' | 'logrado' | 'dejado'
>;

/**
 * En qué queda uno.
 *
 * **Nadie acuerda algo en nombre de otra persona.** Si participa desde su aplicación, aquí no se
 * puede dar por acordado lo que ella no ha aceptado: si espera su respuesta se sigue esperando, y
 * si dijo que ahora no, o que quería hablarlo, se le vuelve a proponer. Lo que aceptó y después
 * se marcó logrado o dejado sí vuelve a estar como estaba.
 */
export const ponerObjetivo = (
  repositorio: Repositorio,
  procesoId: string,
  objetivoId: string,
  { estado, hoy, participa }: { estado: PonerObjetivo; hoy: string; participa: boolean },
) =>
  cambiar(
    repositorio,
    procesoId,
    enUno(objetivoId, (objetivo) => {
      if (objetivo.estado === estado) return objetivo;
      switch (estado) {
        case 'propuesto':
          return otraVez(objetivo);
        case 'acordado': {
          const loAcepto = yaCerrado(objetivo) && objetivo.acordadoEl !== null;
          if (participa && !loAcepto) {
            return objetivo.estado === 'propuesto' ? objetivo : otraVez(objetivo);
          }
          return {
            ...objetivo,
            estado,
            acordadoEl: objetivo.acordadoEl ?? hoy,
            logradoEl: null,
          };
        }
        case 'logrado':
          return { ...objetivo, estado, logradoEl: hoy, revisar: null };
        case 'dejado':
          return { ...objetivo, estado, logradoEl: null, revisar: null };
      }
    }),
  );

/** Uno que propuso la persona. Conserva su identificador: así ella sabe que es el suyo. */
export const acogerPropuesta = (
  repositorio: Repositorio,
  procesoId: string,
  propuesto: { readonly id: string; readonly texto: string },
  hoy: string,
) =>
  cambiar(repositorio, procesoId, (proceso) =>
    proceso.objetivos.some(({ id }) => id === propuesto.id)
      ? proceso
      : {
          ...proceso,
          objetivos: [
            ...proceso.objetivos,
            {
              id: propuesto.id,
              texto: propuesto.texto,
              estado: 'acordado',
              desde: hoy,
              acordadoEl: hoy,
              revisar: null,
              logradoEl: null,
              deElla: true,
              vuelta: 1,
              respuestaVista: '',
            },
          ],
        },
  );

// ── Temas ────────────────────────────────────────────────────────────────

const seguido = (texto: string): string => texto.trim().toLocaleLowerCase();

/** Varios a la vez. Los que ya están no se repiten, y uno que se dio por hablado vuelve. */
export const anadirTemas = (
  repositorio: Repositorio,
  procesoId: string,
  textos: readonly string[],
  hoy: string,
) =>
  cambiar(repositorio, procesoId, (proceso) => {
    let temas = [...proceso.temas];
    for (const texto of textos.map((uno) => uno.trim()).filter((uno) => uno !== '')) {
      const ya = temas.find((tema) => seguido(tema.texto) === seguido(texto));
      if (ya === undefined) {
        temas.push({ id: generarUuid(), texto, desde: hoy, hasta: null });
      } else if (ya.hasta !== null) {
        temas = temas.map((tema) => (tema === ya ? { ...tema, hasta: null } : tema));
      }
    }
    return esLoMismo(temas, proceso.temas) ? proceso : { ...proceso, temas };
  });

/** Se da por hablado, o se retoma. */
export const marcarTema = (
  repositorio: Repositorio,
  procesoId: string,
  temaId: string,
  hasta: string | null,
) =>
  cambiar(repositorio, procesoId, (proceso) => ({
    ...proceso,
    temas: proceso.temas.map((tema) => (tema.id === temaId ? { ...tema, hasta } : tema)),
  }));

export const quitarTema = (repositorio: Repositorio, procesoId: string, temaId: string) =>
  cambiar(repositorio, procesoId, (proceso) => ({
    ...proceso,
    temas: proceso.temas.filter(({ id }) => id !== temaId),
  }));

// ── Terminar ─────────────────────────────────────────────────────────────

/** En qué queda lo que seguía abierto. Lo que no se diga se queda como estaba. */
export interface LoQueQuedaAbierto {
  readonly logrados: readonly string[];
  readonly dejados: readonly string[];
  /** Los temas, por hablados. */
  readonly temasHablados: boolean;
}

const COMO_ESTABA: LoQueQuedaAbierto = { logrados: [], dejados: [], temasHablados: false };

/**
 * Termina, o corrige lo que se dijo al terminar. Lo que hubiera por mirar deja de avisarse.
 *
 * Todo en un cambio: a medias, la persona podría ver que ha terminado y no en qué quedó.
 */
export const cerrarProceso = (
  repositorio: Repositorio,
  procesoId: string,
  { marca, ...cierre }: Cierre & Partial<ConMarca>,
  { logrados, dejados, temasHablados }: LoQueQuedaAbierto = COMO_ESTABA,
) =>
  cambiar(
    repositorio,
    procesoId,
    (proceso) => ({
      ...proceso,
      objetivos: proceso.objetivos.map((objetivo): Objetivo => {
        const queda = { ...objetivo, revisar: null };
        if (!estaEnPie(objetivo)) return queda;
        if (logrados.includes(objetivo.id)) {
          return { ...queda, estado: 'logrado', logradoEl: cierre.dia };
        }
        return dejados.includes(objetivo.id) ? { ...queda, estado: 'dejado' } : queda;
      }),
      temas: temasHablados
        ? proceso.temas.map((tema) => (tema.hasta === null ? { ...tema, hasta: cierre.dia } : tema))
        : proceso.temas,
      cierre: {
        ...cierre,
        balance: cierre.balance.trim(),
        palabras: cierre.palabras.trim(),
        // Corregirlo después no cambia cuándo se cerró.
        hechoEn: proceso.cierre?.hechoEn ?? new Date().toISOString(),
      },
      cierreDeAntes: undefined,
    }),
    marca,
  );

/** Se cerró sin querer, o se retoma donde estaba. Lo que se escribió al cerrar no se tira. */
export const reabrirProceso = (repositorio: Repositorio, procesoId: string) =>
  cambiar(repositorio, procesoId, (proceso) =>
    proceso.cierre === null ? proceso : { ...proceso, cierre: null, cierreDeAntes: proceso.cierre },
  );

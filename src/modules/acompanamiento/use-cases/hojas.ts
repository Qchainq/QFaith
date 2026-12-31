// Qué se enseña a la otra persona, cómo se sella y qué se hace con lo que ella enseña.
//
// **Componer una hoja es una operación de seguridad.** Lo que no se ponga aquí a mano no sale:
// no se copia nunca un registro entero, ni siquiera quitándole campos.
import { aBytes, limpiar } from '@shared/services/crypto/codificacion';
import {
  abrirSobreSellado,
  contextoDeHoja,
  sellarPara,
  type ParDeClavesComparticion,
} from '@shared/services/crypto/comparticion';
import { calcularHashContenido } from '@shared/services/crypto/servicioCriptografia';
import {
  falloDeAcompanamiento,
  TOPE_DE_UNA_HOJA,
  type AcompanamientoEnElServidor,
  type HojaSellada,
} from '@shared/services/supabase/repositorioAcompanamiento';

import type { Etapa } from '../models/etapas';
import {
  ENCARGOS_COMO_MUCHO,
  LARGO_DE_UN_ENCARGO,
  esquemaHojaDeQuienAcompana,
  esquemaHojaDeQuienEsAcompanado,
  type Acompanamiento,
  type EncargoVisto,
  type HojaDeQuienAcompana,
  type HojaDeQuienEsAcompanado,
  type ObjetivoVisto,
} from '../models/hojas';
import {
  AVANCES_QUE_SE_ENSENAN,
  etapaDe,
  type ContenidoMio,
  type ContenidoProceso,
  type ContenidoVinculo,
  type EstadoDeObjetivo,
  type Objetivo,
  type Proceso,
  type Respuesta,
  type RespuestaAObjetivo,
} from '../models/registros';
import type { LoDeUnaPersona } from './reunir';

// ── Componer ─────────────────────────────────────────────────────────────

/** Lo que vive en la agenda, que solo sale si quien acompaña lo encendió. */
export interface LoDeLaAgenda {
  readonly proxima: { readonly dia: string; readonly hora: string | null } | null;
  readonly encargos: readonly EncargoVisto[];
}

export function hojaDeQuienAcompana(
  miNombre: string,
  proceso: Pick<ContenidoProceso, 'objetivos' | 'pasos' | 'cierre'> | null,
  { comparto, palabras }: Pick<ContenidoVinculo, 'comparto' | 'palabras'>,
  agenda: LoDeLaAgenda,
): HojaDeQuienAcompana {
  const cierre = proceso?.cierre ?? null;
  const etapa: Etapa | null = proceso === null ? null : etapaDe(proceso);
  return {
    nombre: miNombre,
    objetivos: (proceso?.objetivos ?? []).map(({ id, texto, estado, vuelta, revisar }) => ({
      id,
      texto,
      estado,
      vuelta,
      revisar,
    })),
    etapa: comparto.etapa ? etapa : null,
    proxima: comparto.proxima ? agenda.proxima : null,
    encargos: comparto.encargos
      ? agenda.encargos.slice(0, ENCARGOS_COMO_MUCHO).map(({ id, texto, dia, hecho }) => ({
          id,
          texto: texto.slice(0, LARGO_DE_UN_ENCARGO),
          dia,
          hecho,
        }))
      : null,
    palabras: palabras === null ? null : { texto: palabras.texto, dia: palabras.dia },
    fin: cierre === null ? null : { dia: cierre.dia, palabras: cierre.palabras },
  };
}

/** De lo que contestó y de lo que marcó como hecho, lo último: lo de antes ya se leyó. */
const COSAS_QUE_SE_ENSENAN = 100;

/** Lo que cabe sin sellar: el sobre va en base64, que ocupa un tercio más. */
const LO_QUE_CABE = Math.floor((TOPE_DE_UNA_HOJA * 3) / 4) - 64;
const noCabeEnUna = (hoja: HojaDeQuienEsAcompanado): boolean =>
  aBytes(JSON.stringify(hoja)).length > LO_QUE_CABE;

export function hojaDeQuienEsAcompanado(
  mio: Pick<
    ContenidoMio,
    'miNombre' | 'respuestas' | 'propuestos' | 'avances' | 'hechos' | 'hablar'
  >,
): HojaDeQuienEsAcompanado {
  let hoja: HojaDeQuienEsAcompanado = {
    nombre: mio.miNombre,
    respuestas: mio.respuestas
      .slice(-COSAS_QUE_SE_ENSENAN)
      .map(({ id, objetivoId, vuelta, respuesta, dia, nota, texto }) => ({
        id,
        objetivoId,
        vuelta,
        respuesta,
        dia,
        nota,
        ...(texto === undefined ? {} : { texto }),
      })),
    propuestos: mio.propuestos.map(({ id, texto, dia }) => ({ id, texto, dia })),
    avances: mio.avances
      .filter(({ compartido }) => compartido)
      .sort((uno, otro) => otro.dia.localeCompare(uno.dia))
      .slice(0, AVANCES_QUE_SE_ENSENAN)
      .map(({ id, dia, texto, objetivoId }) => ({ id, dia, texto, objetivoId })),
    hechos: mio.hechos.slice(-COSAS_QUE_SE_ENSENAN),
    hablar: mio.hablar === null ? null : { id: mio.hablar.id, dia: mio.hablar.dia },
  };
  // Si no cupiera, el servidor la rechazaría entera y no le llegaría nada nuevo nunca más. Se
  // quita lo más viejo, y antes lo contado que lo contestado.
  while (hoja.avances.length > 0 && noCabeEnUna(hoja)) {
    hoja = { ...hoja, avances: hoja.avances.slice(0, -1) };
  }
  while (hoja.respuestas.length > 0 && noCabeEnUna(hoja)) {
    hoja = { ...hoja, respuestas: hoja.respuestas.slice(1) };
  }
  return hoja;
}

/** Lo que hay de alguien y decide qué se le enseña. */
type LoSuyo = Pick<LoDeUnaPersona, 'proceso' | 'terminados' | 'vinculo'>;

/**
 * De qué proceso ve algo: del que está en marcha o, si no hay, del último que terminó. Pero ese
 * solo si terminó participando ella: lo de antes se escribió sin contar con que lo leyera.
 */
export function procesoQueVe({ proceso, terminados, vinculo }: LoSuyo): Proceso | null {
  if (proceso !== null) return proceso;
  const ultimo = terminados[0] ?? null;
  const { hechoEn } = ultimo?.cierre ?? {};
  const { participaDesde } = vinculo;
  // Sin saber cuándo fue lo uno o lo otro, no se enseña.
  if (hechoEn === undefined || participaDesde === undefined) return null;
  return Date.parse(hechoEn) > Date.parse(participaDesde) ? ultimo : null;
}

/** Lo que ve ahora quien participa. Es lo mismo que se publica. */
export const loQueLeEnseno = (lo: LoSuyo, agenda: LoDeLaAgenda): HojaDeQuienAcompana =>
  hojaDeQuienAcompana(lo.vinculo.miNombre, procesoQueVe(lo), lo.vinculo, agenda);

/** Lo que ve ahora quien le acompaña, o `null` si ha dejado de enseñar nada. */
export const loQueEnseno = (mio: ContenidoMio): HojaDeQuienEsAcompanado | null =>
  mio.enPausa ? null : hojaDeQuienEsAcompanado(mio);

// ── Sellar y abrir ───────────────────────────────────────────────────────

/**
 * De qué sale el resumen: lo que dice, para quién y para cuál. Si la otra persona estrena clave,
 * lo que hay ya no lo puede abrir, y hay que volver a ponerlo aunque diga lo mismo.
 *
 * Es un HMAC con una clave que no sale del teléfono: al servidor no le sirve ni para saber si
 * dos hojas dicen lo mismo que otra que él conozca.
 */
export const resumenDeHoja = (
  claveHash: Uint8Array,
  hoja: HojaDeQuienAcompana | HojaDeQuienEsAcompanado,
  para: { readonly acompanamientoId: string; readonly publicaBase64: string },
): string =>
  calcularHashContenido(
    claveHash,
    JSON.stringify(['hoja', para.acompanamientoId, para.publicaBase64, hoja]),
  );

export function sellarHoja(parametros: {
  readonly hoja: HojaDeQuienAcompana | HojaDeQuienEsAcompanado;
  readonly acompanamientoId: string;
  readonly autorId: string;
  readonly publicaBase64: string;
}): HojaSellada {
  const { hoja, acompanamientoId, autorId, publicaBase64 } = parametros;
  const sobre = sellarPara({
    publicaDestinoBase64: publicaBase64,
    contenido: JSON.stringify(hoja),
    datosAsociados: contextoDeHoja({ acompanamientoId, autorId }),
  });
  return {
    cargaCifrada: sobre.criptogramaBase64,
    efimeraPublica: sobre.efimeraPublicaBase64,
    nonce: sobre.nonceBase64,
  };
}

function abrirHoja<T>(
  { id, otraPersonaId, hoja }: AcompanamientoEnElServidor,
  privada: Uint8Array,
  abrir: (crudo: unknown) => T,
): { readonly hoja: T | null; readonly ilegible: boolean } {
  if (hoja === null) return { hoja: null, ilegible: false };
  try {
    const crudo: unknown = JSON.parse(
      abrirSobreSellado({
        privada,
        sobre: {
          criptogramaBase64: hoja.cargaCifrada,
          efimeraPublicaBase64: hoja.efimeraPublica,
          nonceBase64: hoja.nonce,
        },
        datosAsociados: contextoDeHoja({ acompanamientoId: id, autorId: otraPersonaId }),
      }),
    );
    return { hoja: abrir(crudo), ilegible: false };
  } catch {
    // Ni de quién ni por qué: el motivo hablaría de lo que hay dentro (invariante 2).
    return { hoja: null, ilegible: true };
  }
}

/** Lo que hay en el servidor, ya abierto. Una hoja que no se abre no deja sin ver las demás. */
export function abrirAcompanamientos(
  filas: readonly AcompanamientoEnElServidor[],
  miPar: () => ParDeClavesComparticion,
): readonly Acompanamiento[] {
  if (filas.length === 0) return [];
  const { privada } = miPar();
  try {
    return filas.map((fila): Acompanamiento => {
      const comun = {
        id: fila.id,
        otraPersonaId: fila.otraPersonaId,
        iglesiaId: fila.iglesiaId,
        desde: fila.desde,
        publicaBase64: fila.publicaBase64,
        miResumen: fila.miResumen,
      };
      return fila.soyMentor
        ? {
            ...comun,
            soyMentor: true,
            invitacionId: fila.invitacionId,
            ...abrirHoja(fila, privada, (crudo) => esquemaHojaDeQuienEsAcompanado.parse(crudo)),
          }
        : {
            ...comun,
            soyMentor: false,
            ...abrirHoja(fila, privada, (crudo) => esquemaHojaDeQuienAcompana.parse(crudo)),
          };
    });
  } finally {
    limpiar(privada);
  }
}

// ── Lo que la persona contesta ───────────────────────────────────────────

const QUEDA_EN: Readonly<Record<Respuesta, EstadoDeObjetivo>> = {
  acepto: 'acordado',
  hablarlo: 'porHablar',
  ahoraNo: 'ahoraNo',
};

/** Si eso es lo que contestó a lo que el objetivo dice ahora, y no a lo que decía antes. */
export const contestaA = (
  { objetivoId, vuelta, texto }: RespuestaAObjetivo,
  objetivo: Pick<ObjetivoVisto, 'id' | 'vuelta' | 'texto'>,
): boolean =>
  objetivoId === objetivo.id &&
  vuelta === objetivo.vuelta &&
  // Dos teléfonos pueden haberlo cambiado a la vez, y entonces la vuelta es la misma.
  (texto === undefined || texto === objetivo.texto);

/**
 * Apunta en el proceso lo que la persona ha contestado a cada objetivo.
 *
 * Solo lo que contestó a lo que dice ahora, y una vez: si después lo hablan y queda en otra
 * cosa, no se vuelve atrás en la ronda siguiente. Devuelve el mismo si no hay nada nuevo.
 */
export function conSusRespuestas<P extends Pick<ContenidoProceso, 'objetivos'>>(
  proceso: P,
  { respuestas }: Pick<HojaDeQuienEsAcompanado, 'respuestas'>,
): P {
  const ultima = new Map(respuestas.map((respuesta) => [respuesta.objetivoId, respuesta]));
  let hayNuevas = false;
  const objetivos = proceso.objetivos.map((objetivo): Objetivo => {
    const suya = ultima.get(objetivo.id);
    if (suya === undefined || !contestaA(suya, objetivo) || suya.id === objetivo.respuestaVista) {
      return objetivo;
    }
    hayNuevas = true;
    // Lo que ya se logró o se dejó se queda así: contestó antes de saberlo.
    const sigueEnPie = objetivo.estado !== 'logrado' && objetivo.estado !== 'dejado';
    return {
      ...objetivo,
      respuestaVista: suya.id,
      ...(sigueEnPie
        ? {
            estado: QUEDA_EN[suya.respuesta],
            acordadoEl: suya.respuesta === 'acepto' ? (objetivo.acordadoEl ?? suya.dia) : null,
          }
        : {}),
    };
  });
  return hayNuevas ? { ...proceso, objetivos } : proceso;
}

/** El servidor dice que ya no está en marcha: no es un fallo, es que la otra persona lo terminó. */
export const yaTermino = (causa: unknown): boolean => {
  const fallo = falloDeAcompanamiento(causa);
  return fallo === 'terminado' || fallo === 'noEsta';
};

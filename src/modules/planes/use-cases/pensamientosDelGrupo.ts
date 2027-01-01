// «Lo que me llevo»: una frase sobre una lectura, sellada para cada persona del grupo.
//
// Se sella igual que una oración compartida (`compartirPeticion.ts`): una copia por persona, en
// el teléfono, y el servidor solo ve sobres. No es un chat: no hay respuestas, y de cada
// persona hay como mucho una por lectura.
import { z } from 'zod';

import { ErrorApp } from '@shared/errores/erroresApp';
import { avisarSiPuedeHerir } from '@shared/services/contenido/loQueHiere';
import { crearRespiro } from '@shared/services/contenido/respiro';
import { limpiar } from '@shared/services/crypto/codificacion';
import {
  abrirSobreSellado,
  contextoDePensamiento,
  sellarPara,
  type ParDeClavesComparticion,
} from '@shared/services/crypto/comparticion';
import type { CopiaSellada, Motivo } from '@shared/services/supabase/repositorioComparticion';
import {
  LARGO_DEL_PENSAMIENTO,
  type FichaDeLectura,
  type PensamientoSellado,
} from '@shared/services/supabase/repositorioLecturaEnGrupo';

import type { LoDeUnaLectura, Pensamiento } from '../models/loDelGrupo';
import { semanaDelGrupo, semanaDeLaLectura } from './guiaDelGrupo';
import { explicando, nombresEnLaLectura, type FuentesDelGrupo } from './lecturaEnGrupo';

const esquemaPensamiento = z.object({
  texto: z.string().trim().min(1).max(LARGO_DEL_PENSAMIENTO),
});

function abrirUno(
  { autorId, copia }: PensamientoSellado,
  cual: { readonly lecturaId: string; readonly numero: number },
  privada: Uint8Array,
): string | null {
  try {
    const abierto = abrirSobreSellado({
      privada,
      sobre: {
        efimeraPublicaBase64: copia.efimeraPublica,
        criptogramaBase64: copia.cargaCifrada,
        nonceBase64: copia.nonce,
      },
      datosAsociados: contextoDePensamiento({ ...cual, autorId }),
    });
    return esquemaPensamiento.parse(JSON.parse(abierto)).texto;
  } catch {
    return null;
  }
}

/** Lo que hace falta de una ficha para saber qué se vive alrededor de una de sus lecturas. */
export type LecturaPorMirar = Pick<
  FichaDeLectura,
  'id' | 'iglesiaId' | 'lecturas' | 'dias' | 'guia' | 'objetivos'
>;

/**
 * Quién ha leído esa y qué se lleva cada cual, ya abierto y con su nombre. Y quién ha cumplido el
 * objetivo de esa semana, si hay alguno.
 */
export async function verLoDeUnaLectura(
  fuentes: Pick<FuentesDelGrupo, 'grupo' | 'iglesia'>,
  ficha: LecturaPorMirar,
  numero: number,
  usuarioId: string,
  miPar: () => ParDeClavesComparticion,
): Promise<LoDeUnaLectura> {
  const { grupo } = fuentes;
  const { id } = ficha;
  const cual = { lecturaId: id, numero };
  const semana = semanaDeLaLectura(ficha, numero);
  // En qué idioma se mire da igual: lo que se quiere saber es si hay alguno.
  const hayObjetivo =
    ficha.objetivos !== null && semanaDelGrupo(ficha, semana, 'es').objetivo !== null;
  const [marcas, sellados, cumplieron] = await explicando(
    Promise.all([
      grupo.quienHaLeido(cual),
      grupo.pensamientos(cual),
      hayObjetivo ? grupo.quienHaCumplido({ lecturaId: id, semana }) : [],
    ]),
  );
  const nombres = await nombresEnLaLectura(fuentes, ficha, [
    ...marcas.map((una) => una.usuarioId),
    ...sellados.map(({ autorId }) => autorId),
    ...cumplieron,
  ]);
  const alguien = (quien: string) => ({
    usuarioId: quien,
    nombre: nombres.get(quien) ?? null,
    soyYo: quien === usuarioId,
  });

  const pensamientos: Pensamiento[] = [];
  let ilegibles = 0;
  if (sellados.length > 0) {
    const { privada } = miPar();
    const respiro = crearRespiro();
    try {
      for (const sellado of sellados) {
        await respiro();
        const texto = abrirUno(sellado, cual, privada);
        if (texto === null) ilegibles += 1;
        else {
          pensamientos.push({
            ...alguien(sellado.autorId),
            id: sellado.id,
            texto,
            enviadoEn: sellado.enviadoEn,
          });
        }
      }
    } finally {
      limpiar(privada);
    }
  }
  return {
    hanLeido: marcas.map(({ usuarioId: quien, animo }) => ({ ...alguien(quien), animo })),
    pensamientos,
    ilegibles,
    hanCumplido: cumplieron.map(alguien),
  };
}

const errorAlEscribir = (codigo: string, cual: string): ErrorApp =>
  new ErrorApp({
    codigo,
    categoria: 'validacion',
    claveMensaje: `planes.grupo.errores.${cual}`,
    puedeReintentarse: false,
  });

/** A cuánta gente ha llegado, sin contar a quien lo escribe. */
export interface PensamientoEnviado {
  readonly personas: number;
  /** A quienes no: no han abierto la aplicación desde que existe esto. */
  readonly sinClave: number;
}

/**
 * Lo sella para cada persona y lo envía. Volver a hacerlo cambia lo que decía.
 *
 * Una copia es para quien lo escribe: así lo encuentra en otro teléfono, y no hace falta
 * guardarlo aparte.
 */
export async function enviarPensamiento(
  { grupo }: Pick<FuentesDelGrupo, 'grupo'>,
  parametros: {
    readonly lecturaId: string;
    readonly numero: number;
    readonly texto: string;
    /** Ya se le ha avisado de que ese texto puede herir, y lo envía igual. */
    readonly aSabiendas?: boolean;
    readonly usuarioId: string;
  },
): Promise<PensamientoEnviado> {
  const { lecturaId, numero, usuarioId } = parametros;
  const escrito = esquemaPensamiento.safeParse({ texto: parametros.texto });
  if (!escrito.success) {
    throw parametros.texto.trim() === ''
      ? errorAlEscribir('PENSAMIENTO_VACIO', 'sinEscribir')
      : errorAlEscribir('PENSAMIENTO_LARGO', 'largo');
  }
  avisarSiPuedeHerir(escrito.data.texto, parametros.aSabiendas ?? false);

  const destinatarios = await explicando(grupo.destinatarios(lecturaId));
  const contenido = JSON.stringify(escrito.data);
  const datosAsociados = contextoDePensamiento({ lecturaId, numero, autorId: usuarioId });
  const respiro = crearRespiro();
  const copias: CopiaSellada[] = [];
  for (const { usuarioId: destinatarioId, publicaBase64 } of destinatarios) {
    if (publicaBase64 === null) continue;
    await respiro();
    try {
      const sobre = sellarPara({ publicaDestinoBase64: publicaBase64, contenido, datosAsociados });
      copias.push({
        destinatarioId,
        cargaCifrada: sobre.criptogramaBase64,
        efimeraPublica: sobre.efimeraPublicaBase64,
        nonce: sobre.nonceBase64,
      });
    } catch {
      // Una clave que no vale no puede impedir que llegue a las demás. Cuenta entre a quienes no.
    }
  }
  // Ni siquiera a quien lo escribe: su clave todavía no se ha publicado, y no podría verlo.
  if (copias.length === 0) throw errorAlEscribir('SIN_DESTINATARIOS', 'sinClaves');

  const llegan = await explicando(grupo.enviarPensamiento({ lecturaId, numero, copias }));
  const selladas = new Set(copias.map(({ destinatarioId }) => destinatarioId));
  return {
    personas: Math.max(0, llegan - (selladas.has(usuarioId) ? 1 : 0)),
    sinClave: destinatarios.filter(
      (uno) => uno.usuarioId !== usuarioId && !selladas.has(uno.usuarioId),
    ).length,
  };
}

/** Lo que se hace con lo que se lleva alguien. */
export type AccionSobreUnPensamiento =
  /** El mío, para todos. */
  | { readonly hacer: 'retirar'; readonly numero: number }
  /** El de otra persona, solo para mí. No lo sabe. */
  | { readonly hacer: 'quitar'; readonly pensamientoId: string }
  /** Ni esto ni sus oraciones. Tampoco lo sabe. */
  | { readonly hacer: 'dejarDeRecibir'; readonly personaId: string }
  | {
      readonly hacer: 'avisar';
      /** `null` si es del nombre de la lectura. */
      readonly pensamientoId: string | null;
      readonly motivo: Motivo;
      readonly dejarDeRecibir: boolean;
    };

export async function hacerConUnPensamiento(
  { grupo }: Pick<FuentesDelGrupo, 'grupo'>,
  lecturaId: string,
  accion: AccionSobreUnPensamiento,
): Promise<void> {
  switch (accion.hacer) {
    case 'retirar':
      return explicando(grupo.retirarPensamiento({ lecturaId, numero: accion.numero }));
    case 'quitar':
      return explicando(grupo.quitarPensamientoDeMiLista(accion.pensamientoId));
    case 'dejarDeRecibir':
      return explicando(grupo.dejarDeRecibirDe({ lecturaId, personaId: accion.personaId }));
    case 'avisar': {
      const { pensamientoId, motivo, dejarDeRecibir } = accion;
      return explicando(grupo.avisar({ lecturaId, pensamientoId, motivo, dejarDeRecibir }));
    }
  }
}

// Lo que hace quien es acompañado: contestar, proponer, contar cómo va y pedir hablar.
//
// Se guarda aquí, y la próxima vez que haya red le llega a quien le acompaña. Lo que escribe es
// suyo: al terminar, o si deja de enseñarlo, se queda en su teléfono.
import type { ConMarca } from '@shared/database/tipos';
import { avisarSiPuedeHerir } from '@shared/services/contenido/loQueHiere';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';

import type { ObjetivoVisto } from '../models/hojas';
import type { ContenidoMio, Respuesta } from '../models/registros';
import { cambiarMio, type CualMio, type FuentesEntreDos } from './entreDos';
import { retirarYa, type LoQueYaSeVe } from './retirar';

export type { LoQueYaSeVe } from './retirar';

type Fuentes = Pick<FuentesEntreDos, 'registros'>;

/** Lo que se le enseña a otra persona se repasa antes, y puede mandarlo igual. */
interface ParaOtraPersona {
  readonly aSabiendas: boolean;
}

/**
 * Contesta a un objetivo. Se puede cambiar de idea cuando se quiera: la última es la que vale.
 */
export function responder(
  fuentes: Fuentes,
  cual: CualMio,
  objetivo: Pick<ObjetivoVisto, 'id' | 'texto' | 'vuelta'>,
  lo: {
    readonly respuesta: Respuesta;
    readonly nota: string;
    readonly dia: string;
  } & ParaOtraPersona,
): Promise<ContenidoMio | null> {
  const nota = lo.nota.trim();
  avisarSiPuedeHerir(nota, lo.aSabiendas);
  return cambiarMio(fuentes, cual, (mio) => {
    const { respuesta, dia } = lo;
    const demas = mio.acepte.filter(({ id }) => id !== objetivo.id);
    return {
      ...mio,
      respuestas: [
        ...mio.respuestas.filter(({ objetivoId }) => objetivoId !== objetivo.id),
        // Con otro identificador: es lo que dice que hay una respuesta nueva.
        {
          id: generarUuid(),
          objetivoId: objetivo.id,
          vuelta: objetivo.vuelta,
          respuesta,
          dia,
          nota,
          texto: objetivo.texto,
        },
      ],
      acepte:
        respuesta === 'acepto'
          ? [...demas, { id: objetivo.id, texto: objetivo.texto, dia }]
          : demas,
    };
  });
}

/** Uno que se le ha ocurrido. */
export function proponer(
  fuentes: Fuentes,
  cual: CualMio,
  { texto, dia, aSabiendas }: { readonly texto: string; readonly dia: string } & ParaOtraPersona,
): Promise<ContenidoMio | null> {
  avisarSiPuedeHerir(texto, aSabiendas);
  return cambiarMio(fuentes, cual, (mio) => ({
    ...mio,
    propuestos: [...mio.propuestos, { id: generarUuid(), texto: texto.trim(), dia }],
  }));
}

export const retirarPropuesta = (fuentes: Fuentes, cual: CualMio, id: string) =>
  cambiarMio(fuentes, cual, (mio) => ({
    ...mio,
    propuestos: mio.propuestos.filter((uno) => uno.id !== id),
  }));

export interface AvanceMio extends ParaOtraPersona, ConMarca {
  /** De uno que se corrige. */
  readonly id?: string | undefined;
  readonly texto: string;
  readonly dia: string;
  readonly objetivoId: string;
  readonly compartido: boolean;
}

export function contarAvance(
  fuentes: Fuentes,
  cual: CualMio,
  { aSabiendas, marca, id = generarUuid(), ...avance }: AvanceMio,
): Promise<ContenidoMio | null> {
  // Lo que se queda para sí no le puede sentar mal a nadie.
  if (avance.compartido) avisarSiPuedeHerir(avance.texto, aSabiendas);
  const escrito = { ...avance, id, texto: avance.texto.trim() };
  return cambiarMio(
    fuentes,
    cual,
    (mio) => ({
      ...mio,
      avances: mio.avances.some((uno) => uno.id === id)
        ? mio.avances.map((uno) => (uno.id === id ? escrito : uno))
        : [...mio.avances, escrito],
    }),
    marca,
  );
}

export const quitarAvance = (fuentes: Fuentes, cual: CualMio, id: string) =>
  cambiarMio(fuentes, cual, (mio) => ({
    ...mio,
    avances: mio.avances.filter((uno) => uno.id !== id),
  }));

/** Un compromiso que dice que ya hizo. Quien acompaña lo ve, y no se marca nada solo. */
export const marcarHecho = (fuentes: Fuentes, cual: CualMio, encargoId: string, hecho: boolean) =>
  cambiarMio(fuentes, cual, (mio) => {
    if (mio.hechos.includes(encargoId) === hecho) return mio;
    const demas = mio.hechos.filter((uno) => uno !== encargoId);
    return { ...mio, hechos: hecho ? [...demas, encargoId] : demas };
  });

/** «Me gustaría hablar». Con `null` se quita. No lleva mensaje: es solo una señal. */
export const pedirHablar = (fuentes: Fuentes, cual: CualMio, dia: string | null) =>
  cambiarMio(fuentes, cual, (mio) => ({
    ...mio,
    hablar: dia === null ? null : { id: generarUuid(), dia },
  }));

/**
 * Dejar de enseñar nada sin terminar, o volver a hacerlo. Lo primero se intenta en el momento;
 * lo segundo va por la vuelta de siempre (`entreDos.ts`), con todas sus comprobaciones.
 */
export async function ponerEnPausa(
  fuentes: Pick<FuentesEntreDos, 'registros' | 'servidor' | 'subir'>,
  cual: CualMio,
  enPausa: boolean,
): Promise<LoQueYaSeVe> {
  await cambiarMio(fuentes, cual, (mio) => (mio.enPausa === enPausa ? mio : { ...mio, enPausa }));
  return enPausa ? retirarYa(fuentes, cual.id) : 'pendiente';
}

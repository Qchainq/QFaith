// Las reflexiones que hay en el diario, y con qué se abre la pantalla de escribir una.
import type { LecturaBorrador } from '@modules/borradores/models/borrador';
import type { EntradaDiario } from '@modules/diario/models/entradaDiario';
import type { RepositorioDiario } from '@modules/diario/repositories/repositorioDiario';
import type { MarcaDeVersion } from '@shared/database/tipos';
import { moverDia } from '@shared/i18n/calendario';
import { claveDeReferencia, type Referencia } from '@shared/services/contenido/referencia';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';

import type { QueReflexion } from '../models/clave';
import { DIAS_DE_LA_SEMANA, loEscritoEn, type FormularioReflexion } from '../models/reflexion';

export type EntradaConReflexion = EntradaDiario & { readonly reflexion: QueReflexion };

const esReflexion = (entrada: EntradaDiario): entrada is EntradaConReflexion =>
  entrada.reflexion !== undefined;

/**
 * Las de los últimos `dias`, contando `hoy`, de la más reciente a la más antigua.
 *
 * Solo se abre lo de esos días: los días se saben sin abrir nada. Lo del Arca llega cerrado, y
 * se queda así.
 */
export async function leerReflexiones(
  diario: Pick<RepositorioDiario, 'diasEscritos' | 'listar'>,
  hoy: string,
  dias: number,
): Promise<readonly EntradaConReflexion[]> {
  const desde = moverDia(hoy, 1 - dias);
  const escritos = (await diario.diasEscritos()).filter((dia) => dia >= desde && dia <= hoy);
  const deCadaDia = await Promise.all(
    [...escritos].reverse().map((dia) => diario.listar({ dia, limite: Number.MAX_SAFE_INTEGER })),
  );
  return deCadaDia
    .flatMap(({ entradas }) => [...entradas])
    .flatMap((entrada) => (entrada.cerrada !== true && esReflexion(entrada) ? [entrada] : []));
}

export const esDelPasaje = ({ reflexion }: EntradaConReflexion, pasaje: Referencia): boolean =>
  reflexion.de === 'pasaje' && claveDeReferencia(reflexion.pasaje) === claveDeReferencia(pasaje);

export type ComoSeAbre =
  /** Ya está escrita, y se enseña. */
  | { readonly para: 'leer'; readonly entrada: EntradaDiario }
  /** Se escribe con este identificador: el de la que se corrige, o el que tendrá la nueva. */
  | { readonly para: 'escribir'; readonly id: string };

export interface ParaAbrir {
  readonly que: QueReflexion;
  readonly hoy: string;
  readonly diario: Pick<RepositorioDiario, 'diasEscritos' | 'listar' | 'obtener'>;
  readonly leerLoAMedias: () => Promise<LecturaBorrador<FormularioReflexion>>;
  readonly quitarLoAMedias: () => Promise<void>;
  readonly marcaDe: (id: string) => Promise<MarcaDeVersion>;
}

/**
 * Qué se hace al abrirla.
 *
 * Primero, lo que quedó a medias: nadie puede perderlo por haber escrito ya otra. Después, la que
 * ya hay: la del pasaje de hoy se enseña, y la de estos días se corrige.
 */
export async function comoSeAbre({
  que,
  hoy,
  diario,
  leerLoAMedias,
  quitarLoAMedias,
  marcaDe,
}: ParaAbrir): Promise<ComoSeAbre> {
  const nueva = (): ComoSeAbre => ({ para: 'escribir', id: generarUuid() });
  const { contenido, ilegible } = await leerLoAMedias();

  if (contenido !== null) {
    const { valores } = contenido;
    // Todavía no se ha guardado nunca.
    if ((await marcaDe(valores.id)) === null) return { para: 'escribir', id: valores.id };
    const entrada = await diario.obtener(valores.id);
    // Se borró, o se metió en el Arca: con su identificador se sacaría de allí.
    if (entrada === null || entrada.protegidaConArca) return nueva();
    if (que.de === 'semana') return { para: 'escribir', id: entrada.id };
    // La aplicación se cerró justo después de guardarla. Lo que sobra es la copia.
    if (loEscritoEn(valores).every((escrito) => entrada.cuerpo.includes(escrito))) {
      await quitarLoAMedias();
      return { para: 'leer', entrada };
    }
    return nueva();
  }

  if (que.de === 'semana') {
    const deEstosDias = (await leerReflexiones(diario, hoy, DIAS_DE_LA_SEMANA)).find(
      ({ reflexion }) => reflexion.de === 'semana',
    );
    return deEstosDias === undefined ? nueva() : { para: 'escribir', id: deEstosDias.id };
  }
  // Hay algo a medias que no se abre: se dice al escribir, y allí se puede descartar.
  if (ilegible) return nueva();
  const deHoy = (await leerReflexiones(diario, hoy, 1)).find((una) => esDelPasaje(una, que.pasaje));
  return deHoy === undefined ? nueva() : { para: 'leer', entrada: deHoy };
}

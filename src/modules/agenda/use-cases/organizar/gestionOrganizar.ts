// Guardar de una vez lo que se ha organizado, y poder deshacerlo.
//
// Son muchas cosas en un toque. Cada una lleva un identificador que sale de la vez y de lo que
// es: si el teléfono se apaga a la mitad, volver a pulsar termina lo que faltaba y no repite
// nada.
import type { ConMarca } from '@shared/database/tipos';

import type { Apunte, BorradorApunte } from '../../models/apunte';
import type { RepositorioAgenda } from '../../repositories/repositorioAgenda';
import { guardarApunte } from '../gestionAgenda';
import type { Hueco } from './huecos';

export interface PorGuardar {
  readonly clave: string;
  readonly borrador: BorradorApunte;
}

/** Lo que se acaba de hacer, para volver a como estaba. */
export interface LoGuardado {
  readonly nuevos: readonly string[];
  /** Los que ya estaban, como eran. */
  readonly antes: readonly Apunte[];
}

type Repositorio = Pick<RepositorioAgenda, 'obtener' | 'guardar' | 'eliminar'>;

export async function guardarTodo(
  repositorio: RepositorioAgenda,
  porGuardar: readonly PorGuardar[],
  /** El identificador de cada cosa nueva. */
  idDe: (clave: string) => string,
): Promise<LoGuardado> {
  const nuevos: string[] = [];
  const antes: Apunte[] = [];
  for (const { clave, borrador } of porGuardar) {
    if (borrador.id === undefined) {
      const id = idDe(clave);
      await guardarApunte(repositorio, { ...borrador, id });
      nuevos.push(id);
      continue;
    }
    const estaba = await repositorio.obtener(borrador.id);
    // Se borró mientras se preparaba: no vuelve.
    if (estaba === null) continue;
    await guardarApunte(repositorio, borrador);
    antes.push(estaba);
  }
  return { nuevos, antes };
}

/** Quita lo nuevo y deja lo demás como estaba. Lo que ya se haya borrado, se queda borrado. */
export async function deshacerTodo(
  repositorio: Repositorio,
  { nuevos, antes }: LoGuardado,
): Promise<void> {
  for (const id of nuevos) {
    if ((await repositorio.obtener(id)) !== null) await repositorio.eliminar(id);
  }
  for (const { id, completadaEn, creadoEn: _, actualizadoEn: __, ...contenido } of antes) {
    if ((await repositorio.obtener(id)) === null) continue;
    await repositorio.guardar({ id, contenido, completadaEn });
  }
}

/** Un rato apartado para preparar una predicación, listo para guardarse. */
export const ratoParaPreparar = (
  { dia, hora, horaFin }: Hueco,
  { predicacionId, titulo }: { readonly predicacionId: string; readonly titulo: string },
): BorradorApunte & ConMarca => ({
  clase: 'cita',
  titulo,
  fecha: dia,
  hora,
  fechaFin: null,
  horaFin,
  lugar: '',
  personas: [],
  notas: '',
  aviso: 10,
  repeticion: null,
  acuerdoDe: '',
  encargadaA: '',
  bloque: 'preparacion',
  preparaA: predicacionId,
});

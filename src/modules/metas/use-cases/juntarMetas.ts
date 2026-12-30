// Juntar lo que dos teléfonos sin conexión hicieron con la misma meta.
//
// Apuntar algo en uno y algo en el otro no es un desacuerdo: las marcas se reconocen por su
// identificador y se suman. Lo que se cambia entero —el nombre, cuánto— vale si solo lo cambió
// uno; si lo cambiaron los dos y no dicen lo mismo, decide la persona (invariante 5).
import { juntarCampos, juntarLista, juntarValor } from '@modules/predicaciones/use-cases/juntar';
import { juntarPorDecidir } from '@shared/services/contenido/juntarPorDecidir';
import type { DependenciasDeSesion } from '@shared/services/contenido/repositorioCifrado';

import {
  esquemaContenidoMeta,
  MARCAS_QUE_SE_GUARDAN,
  type ContenidoMeta,
  type Marca,
} from '../models/meta';
import { crearRepositorioMetas, TIPO_META } from '../repositories/repositorioMetas';
import { diaEnQueLlego, enOrden } from './avance';

const porId = juntarLista<Marca>(({ id }) => id);

/** Los dos anotaron lo mismo el día que lo vio cada uno: vale el primero. */
function juntarDia(antes: string | null, aqui: string | null, alli: string | null) {
  const { valor, choca } = juntarValor(antes, aqui, alli);
  if (!choca || aqui === null || alli === null) return { valor, choca };
  return { valor: aqui < alli ? aqui : alli, choca: false };
}

const juntarCadaParte = juntarCampos<ContenidoMeta>({
  marcas: (antes, aqui, alli) => {
    const { valor, choca } = porId(antes, aqui, alli);
    return { valor: enOrden(valor).slice(-MARCAS_QUE_SE_GUARDAN), choca };
  },
  pausada: juntarDia,
  cumplida: juntarDia,
});

/** Las dos juntas, o `null` si tiene que decidir la persona. */
export function juntarMetas({
  antes,
  aqui,
  alli,
}: {
  /** La última que tuvieron en común. */
  readonly antes: ContenidoMeta;
  readonly aqui: ContenidoMeta;
  readonly alli: ContenidoMeta;
}): ContenidoMeta | null {
  const { valor, choca } = juntarCadaParte(antes, aqui, alli);
  if (choca) return null;
  // Entre las dos pueden haber llegado, sin que ninguna lo supiera.
  return { ...valor, cumplida: valor.cumplida ?? diaEnQueLlego(valor) };
}

/**
 * Junta las que se puedan de entre las que esperan una decisión. Devuelve cuántas.
 *
 * Se hace después de cada ronda, que es cuando se sabe que otro teléfono cambió lo mismo.
 */
export function juntarMetasDeOtroTelefono(dependencias: DependenciasDeSesion): Promise<number> {
  const repositorio = crearRepositorioMetas(dependencias);
  return juntarPorDecidir(dependencias, {
    tipo: TIPO_META,
    esquema: esquemaContenidoMeta,
    juntar: juntarMetas,
    porTurno: repositorio.porTurno,
    guardar: (id, contenido, marca) => repositorio.guardar({ id, contenido, marca }),
  });
}

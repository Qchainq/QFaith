// Dos teléfonos sin conexión que cambian la misma predicación, cada uno una parte.
//
// El motor compara lo cifrado sin abrirlo: para él, si cambiaron los dos, choca, y pregunta.
// Pero escribir la idea en uno y marcar un paso en el otro no es un desacuerdo. Aquí se abre
// cada versión, se junta parte por parte sobre la última que tuvieron en común, y solo si
// los dos tocaron lo mismo se deja la pregunta (Documento 7: primero, combinar).
import type { AlmacenLocal, ConflictoLocal } from '@shared/database/tipos';
import { abrirContenido } from '@shared/services/contenido/abrirContenido';
import { esLoMismo, juntarCampos, juntarLista } from '@shared/services/contenido/juntar';
import { claveDeReferencia } from '@shared/services/contenido/referencia';
import type { DependenciasDeSesion } from '@shared/services/contenido/repositorioCifrado';
import type { SobreCifrado } from '@shared/services/crypto/tipos';

import {
  esquemaContenidoIlustracion,
  esquemaContenidoPredicacion,
  type ContenidoIlustracion,
  type ContenidoPredicacion,
} from '../models/predicacion';
import {
  crearRepositorioPredicaciones,
  TIPO_PREDICACION,
  type RepositorioPredicaciones,
} from '../repositories/repositorioPredicaciones';
import { contenidoDe, juntarTaller, tallerDe } from './taller';

type Crudo = Readonly<Record<string, unknown>>;
interface TresVersiones {
  readonly base: Crudo;
  readonly aqui: Crudo;
  readonly alli: Crudo;
}

const CONOCIDOS = new Set([
  ...Object.keys(esquemaContenidoPredicacion.shape),
  ...Object.keys(esquemaContenidoIlustracion.shape),
]);

/** Lo que escribió una versión más nueva y aquí no se entiende. */
const loQueNoSeEntiende = (contenido: Crudo): Crudo =>
  Object.fromEntries(Object.entries(contenido).filter(([campo]) => !CONOCIDOS.has(campo)));

/** Las dos predicaciones juntas, o `null` si tiene que decidir la persona. */
export function juntarPredicaciones({
  base,
  aqui,
  alli,
}: TresVersiones): ContenidoPredicacion | null {
  const [deAntes, deAqui, deAlli] = [base, aqui, alli].map(
    (una) => esquemaContenidoPredicacion.safeParse(una).data,
  );
  if (deAntes === undefined || deAqui === undefined || deAlli === undefined) return null;
  const { valor, choca } = juntarTaller(
    { antes: tallerDe(deAntes), ahora: tallerDe(deAqui) },
    tallerDe(deAlli),
  );
  if (choca) return null;
  // Entre los dos se pueden pasar de lo que cabe: guardarlo así no se podría volver a abrir.
  return esquemaContenidoPredicacion.safeParse(contenidoDe(valor, deAqui, deAlli)).data ?? null;
}

const juntarDosIlustraciones = juntarCampos<ContenidoIlustracion>({
  pasajes: (antes, aqui, alli) => {
    const { valor, choca } = juntarLista(claveDeReferencia)(antes, aqui, alli);
    return { valor: [...valor], choca };
  },
});

export function juntarIlustraciones({
  base,
  aqui,
  alli,
}: TresVersiones): ContenidoIlustracion | null {
  const [deAntes, deAqui, deAlli] = [base, aqui, alli].map(
    (una) => esquemaContenidoIlustracion.safeParse(una).data,
  );
  if (deAntes === undefined || deAqui === undefined || deAlli === undefined) return null;
  const { valor, choca } = juntarDosIlustraciones(deAntes, deAqui, deAlli);
  return choca ? null : (esquemaContenidoIlustracion.safeParse(valor).data ?? null);
}

/**
 * Junta las que se puedan de entre las que esperan una decisión. Devuelve cuántas.
 *
 * Se hace después de cada ronda, que es cuando se sabe que otro teléfono cambió lo mismo.
 */
export async function juntarLoDeOtroTelefono(dependencias: DependenciasDeSesion): Promise<number> {
  const { motor, almacen } = dependencias;
  const deEstas = (await motor.conflictosPendientes()).filter(
    ({ tipoEntidad }) => tipoEntidad === TIPO_PREDICACION,
  );
  if (deEstas.length === 0) return 0;
  const repositorio = crearRepositorioPredicaciones(dependencias);
  let juntadas = 0;
  for (const conflicto of deEstas) {
    // Con dos preguntas sobre la misma, quien elige tiene que ver las tres versiones.
    if (deEstas.some((otro) => otro !== conflicto && otro.entidadId === conflicto.entidadId)) {
      continue;
    }
    const versiones = async () => abrirLasTres(dependencias, almacen, conflicto);
    // En el turno de quien escribe: entre leerla y guardarla nadie puede cambiarla.
    const junta = await repositorio.porTurno(async () => {
      const tres = await versiones();
      return tres !== null && (await guardarJunta(repositorio, conflicto, tres));
    });
    if (!junta) continue;
    const decidido = await motor.resolverConflicto({
      conflictoId: conflicto.id,
      // Si mientras tanto llegó otra, no se decide: se juntará en la ronda siguiente.
      versionRemota: conflicto.versionRemota,
      eleccion: 'conservar_local',
    });
    if (decidido) juntadas += 1;
  }
  return juntadas;
}

async function abrirLasTres(
  dependencias: DependenciasDeSesion,
  almacen: AlmacenLocal,
  conflicto: ConflictoLocal,
): Promise<TresVersiones | null> {
  const { entidadId: id, sobreRemoto, eliminadoRemotoEn, otraDeAqui } = conflicto;
  // Lo de aquí mismo no dice de dónde partían las dos. Y si una se borró, hay que elegir.
  if (otraDeAqui === true || eliminadoRemotoEn !== undefined) return null;
  const registro = await almacen.obtener(TIPO_PREDICACION, id);
  const base = registro?.base;
  if (registro === null || registro.eliminadoEn !== null) return null;
  if (base === undefined || base.eliminadoEn !== null) return null;

  const llave = {
    usuarioId: dependencias.usuarioId,
    claveDeDominio: () => dependencias.clave(),
  };
  const abrir = (sobre: SobreCifrado): Crudo | null => {
    const abierto = abrirContenido(llave, { tipo: TIPO_PREDICACION, id, sobre });
    return abierto.legible && typeof abierto.contenido === 'object'
      ? (abierto.contenido as Crudo | null)
      : null;
  };
  const [deAntes, aqui, alli] = [base.sobre, registro.sobre, sobreRemoto].map(abrir);
  if (!deAntes || !aqui || !alli) return null;
  // Lo que no se entiende no se sabe juntar.
  if (!esLoMismo(loQueNoSeEntiende(aqui), loQueNoSeEntiende(alli))) return null;
  return { base: deAntes, aqui, alli };
}

async function guardarJunta(
  repositorio: RepositorioPredicaciones,
  { entidadId: id }: ConflictoLocal,
  versiones: TresVersiones,
): Promise<boolean> {
  const predicacion = juntarPredicaciones(versiones);
  if (predicacion !== null) {
    const vigente = await repositorio.loVigente(id);
    if (vigente === null) return false;
    await repositorio.guardar({ id, contenido: predicacion, marca: vigente.marca });
    return true;
  }
  const ilustracion = juntarIlustraciones(versiones);
  if (ilustracion === null) return false;
  await repositorio.guardarIlustracion({ id, contenido: ilustracion });
  return true;
}

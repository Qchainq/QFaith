// Los temas que dos teléfonos le pusieron a lo mismo sin verse.
//
// No se pregunta nunca: elegir entre dos listas de temas sin ver el texto no es una decisión, es
// un estorbo. Se junta lo que cada uno puso y se quita lo que alguno quitó, y si uno los eligió
// y el otro pidió que salieran solos, se queda lo elegido. Todo se puede cambiar con un toque.
import type { ConflictoLocal, RegistroLocal } from '@shared/database/tipos';
import { abrirContenido } from '@shared/services/contenido/abrirContenido';
import { cifrarConservando } from '@shared/services/contenido/conservar';
import type { DependenciasDeSesion } from '@shared/services/contenido/repositorioCifrado';
import type { SobreCifrado } from '@shared/services/crypto/tipos';

import {
  esquemaContenidoElemento,
  TEMAS,
  type ContenidoElemento,
  type Tema,
} from '../models/biblioteca';
import { TIPO_ELEMENTO } from '../repositories/repositorioBiblioteca';

/** `antes` son los últimos que tuvieron en común. */
export const juntarTemas = (
  antes: readonly Tema[],
  aqui: readonly Tema[],
  alli: readonly Tema[],
): readonly Tema[] =>
  TEMAS.filter((tema) => {
    const loTieneUno = aqui.includes(tema);
    // Si no están de acuerdo, uno de los dos lo cambió: vale lo que hizo.
    return loTieneUno === alli.includes(tema) ? loTieneUno : !antes.includes(tema);
  });

/** Devuelve cuántas ha juntado. Lo que no se puede abrir se deja como está. */
export async function juntarTemasDeOtroTelefono(
  dependencias: DependenciasDeSesion,
): Promise<number> {
  const { motor, almacen, usuarioId, clave, claveHash } = dependencias;

  const abrir = (id: string, sobre: SobreCifrado): ContenidoElemento | null => {
    const abierto = abrirContenido(
      { usuarioId, claveDeDominio: () => clave() },
      { tipo: TIPO_ELEMENTO, id, sobre },
    );
    return abierto.legible
      ? (esquemaContenidoElemento.safeParse(abierto.contenido).data ?? null)
      : null;
  };

  /** Qué se hace con las dos, o `null` si aquí no se sabe. */
  function comoQuedan(
    { sobreRemoto, eliminadoRemotoEn }: ConflictoLocal,
    { id, sobre, base, eliminadoEn }: RegistroLocal,
  ): Pick<Parameters<typeof motor.resolverConflicto>[0], 'eleccion' | 'sobreFusionado'> | null {
    if (eliminadoRemotoEn !== undefined) return { eleccion: 'conservar_local' };
    if (eliminadoEn !== null) return { eleccion: 'conservar_remoto' };
    const aqui = abrir(id, sobre);
    const alli = abrir(id, sobreRemoto);
    if (aqui === null || alli === null) return null;
    // Las fichas que se hacían solas no traen ninguno puesto a mano.
    const antes = base === undefined ? null : abrir(id, base.sobre);
    return {
      eleccion: 'fusionado',
      sobreFusionado: cifrarConservando({
        esquema: esquemaContenidoElemento,
        contenido: {
          titulo: '',
          resumen: '',
          temas: [],
          temasAMano: [
            ...juntarTemas(antes?.temasAMano ?? [], aqui.temasAMano ?? [], alli.temasAMano ?? []),
          ],
        },
        habia: sobre,
        clave: clave(),
        claveHash: claveHash(),
        vinculo: { usuarioId, tipoEntidad: TIPO_ELEMENTO, entidadId: id },
      }),
    };
  }

  let juntados = 0;
  for (const conflicto of await motor.conflictosPendientes()) {
    if (conflicto.tipoEntidad !== TIPO_ELEMENTO) continue;
    const registro = await almacen.obtener(TIPO_ELEMENTO, conflicto.entidadId);
    const decision = registro && comoQuedan(conflicto, registro);
    if (!decision) continue;
    const { id: conflictoId, versionRemota } = conflicto;
    if (await motor.resolverConflicto({ conflictoId, versionRemota, ...decision })) juntados += 1;
  }
  return juntados;
}

// A dónde van los avisos de una respuesta.
//
// Aparte del otro repositorio, que guarda cifrado en el teléfono: esto sale sin cifrar,
// porque lo tiene que leer quien revisa, y por eso no lleva nada de la conversación.
import type { ClienteRest } from '@shared/services/supabase/rest';

import type { AvisoDeRespuesta } from '../models/avisoDeRespuesta';

export function crearRepositorioAvisos(rest: ClienteRest) {
  return {
    async enviar({ id, motivo, version }: AvisoDeRespuesta): Promise<void> {
      const respuesta = await rest.peticion({
        metodo: 'POST',
        ruta: '/rpc/avisar_de_una_respuesta',
        cuerpo: { p_id: id, p_motivo: motivo, p_version: version },
      });
      if (respuesta.estado >= 400) {
        throw rest.comoError(respuesta, 'llamar:avisar_de_una_respuesta');
      }
    },
  };
}

export type RepositorioAvisos = ReturnType<typeof crearRepositorioAvisos>;

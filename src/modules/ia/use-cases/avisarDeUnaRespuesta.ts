// Avisar de una respuesta del Acompañante que no está bien.
import { ErrorApp, esErrorApp } from '@shared/errores/erroresApp';
import { VERSION_PROMPT } from '@shared/services/ia/promptSistema';

import type { AvisoDeRespuesta } from '../models/avisoDeRespuesta';
import type { RepositorioAvisos } from '../repositories/repositorioAvisos';

/** El tope de la base. Un 429 a secas es de la plataforma, y ese se pasa en un rato. */
const TOPE_DEL_DIA = 'PT429';

/**
 * No se guarda para después si falla: quien avisa sigue delante y puede repetirlo, y un
 * aviso que sale solo horas más tarde no lo ha decidido nadie.
 */
export async function avisarDeUnaRespuesta(
  repositorio: RepositorioAvisos,
  aviso: Pick<AvisoDeRespuesta, 'id' | 'motivo'>,
): Promise<void> {
  try {
    await repositorio.enviar({ ...aviso, version: VERSION_PROMPT });
  } catch (causa) {
    if (esErrorApp(causa) && causa.contexto.codigoPostgrest === TOPE_DEL_DIA) {
      throw new ErrorApp(
        {
          codigo: 'IA_AVISOS_DEL_DIA',
          categoria: 'validacion',
          claveMensaje: 'ia.avisar.errores.tope',
          puedeReintentarse: false,
        },
        causa,
      );
    }
    throw causa;
  }
}

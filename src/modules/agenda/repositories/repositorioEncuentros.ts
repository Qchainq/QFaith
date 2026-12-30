// Dónde se guardan los encuentros.
import { generarUuid, generarUuidConClave } from '@shared/services/crypto/aleatoriedad';
import {
  crearRepositorioCifrado,
  type DependenciasDeSesion,
} from '@shared/services/contenido/repositorioCifrado';

import { esquemaContenidoEncuentro, type CualVez } from '../models/encuentro';

export const TIPO_ENCUENTRO = 'encounters';

export function crearRepositorioEncuentros(dependencias: DependenciasDeSesion) {
  const repositorio = crearRepositorioCifrado({
    ...dependencias,
    tipo: TIPO_ENCUENTRO,
    esquema: esquemaContenidoEncuentro,
  });
  const idDeLaVez = ({ apunteId, dia }: CualVez): string =>
    generarUuidConClave(dependencias.claveHash(), `encuentro/${apunteId}/${dia}`);

  return {
    ...repositorio,
    /**
     * Con qué identificador nace el de una vez.
     *
     * El mismo en todos los teléfonos: si en dos, sin conexión, se apunta algo de la reunión
     * del martes, son dos versiones de lo mismo y no dos reuniones. Con clave, porque el
     * servidor conoce el de la cita y probando días sabría cuál es.
     *
     * Después no cambia, aunque la cita pase a otro día: por eso para encontrarlo se mira
     * lo que lleva dentro, y nunca se calcula.
     */
    idDeLaVez,
    /**
     * El de una vez que todavía no tiene ninguno.
     *
     * Si el suyo ya está puesto es de otra cosa: de lo que pasó a otro día con su cita, de lo
     * que está en la papelera o de lo que no se puede abrir. Escribir encima lo perdería.
     */
    idParaCrear: async (cual: CualVez): Promise<string> => {
      if (cual.apunteId === '') return generarUuid();
      const suyo = idDeLaVez(cual);
      return (await dependencias.almacen.obtener(TIPO_ENCUENTRO, suyo)) === null
        ? suyo
        : generarUuid();
    },
  };
}

export type RepositorioEncuentros = ReturnType<typeof crearRepositorioEncuentros>;

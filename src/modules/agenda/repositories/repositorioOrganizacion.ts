// Dónde se guarda cómo organiza alguien su tiempo.
import { leerMarca } from '@shared/database/lecturaVigente';
import {
  crearRepositorioCifrado,
  type DependenciasDeSesion,
} from '@shared/services/contenido/repositorioCifrado';
import { generarUuidConClave } from '@shared/services/crypto/aleatoriedad';

import {
  esquemaOrganizacion,
  nombreDe,
  type ContenidoOrganizacion,
  type Organizacion,
} from '../models/organizacion';

export const TIPO_ORGANIZACION = 'agenda_plans';

// Leer, cambiar y volver a guardar, de una en una: dos toques seguidos leerían lo mismo, y el
// segundo se llevaría por delante lo del primero.
let cola: Promise<unknown> = Promise.resolve();

export function crearRepositorioOrganizacion(dependencias: DependenciasDeSesion) {
  const cifrado = crearRepositorioCifrado<ContenidoOrganizacion>({
    ...dependencias,
    tipo: TIPO_ORGANIZACION,
    esquema: esquemaOrganizacion,
  });

  /**
   * El mismo en todos los teléfonos. Con la clave: de «el horario» o de una fecha se podría
   * adivinar, y diría qué semanas prepara cada quien.
   */
  const idDe = (cual: ContenidoOrganizacion): string =>
    generarUuidConClave(dependencias.claveHash(), `agenda/${nombreDe(cual)}`);

  function porTurno<T>(tarea: () => Promise<T>): Promise<T> {
    const resultado = cola.then(tarea);
    cola = resultado.catch(() => undefined);
    return resultado;
  }

  return {
    ...cifrado,
    idDe,
    porTurno,

    /**
     * Cambia algo partiendo de lo que haya, o de `siNoHay`. Devuelve lo guardado. Lanza si lo
     * que hay no se puede abrir.
     */
    cambiar<C extends ContenidoOrganizacion>(
      siNoHay: C,
      cambio: (lo: C) => C,
    ): Promise<Organizacion> {
      const id = idDe(siNoHay);
      return porTurno(async () => {
        // La marca antes: si algo cambia entre las dos lecturas, sobra una pregunta.
        const marca = await leerMarca(dependencias.almacen, TIPO_ORGANIZACION, id);
        // El identificador sale de lo que es, así que lo que hay es de la misma clase.
        const habia = (await cifrado.loQueSeCorrige(id, marca)) as C | null;
        return cifrado.guardar({ id, contenido: cambio(habia ?? siNoHay), marca });
      });
    },
  };
}

export type RepositorioOrganizacion = ReturnType<typeof crearRepositorioOrganizacion>;

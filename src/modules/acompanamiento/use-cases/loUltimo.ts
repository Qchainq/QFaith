// Tener aquí lo de todos los teléfonos antes de cambiar lo que ve la otra persona.
//
// Un teléfono que no sabe que en otro se dejó de enseñar algo vería que falta, y lo volvería a
// poner. Por eso se pregunta en el momento, y no vale con que se sincronizara hace un rato.
import type { DependenciasDeSesion } from '@shared/services/contenido/repositorioCifrado';

import { TIPO_ACOMPANAMIENTO } from '../repositories/repositorioRegistros';
import { juntarAcompanamientosDeOtroTelefono } from './juntar';

export interface LoUltimo {
  /** Lo que se había leído es lo último de todos los teléfonos, y el servidor lo tiene. */
  readonly esLoLeido: boolean;
  /** Se ha juntado algo que cambiaron dos teléfonos: hay que volver a leerlo. */
  readonly seHaJuntado: boolean;
}

/** Sube lo que falte y trae lo de los otros. Falla si no se puede. */
export async function traerLoUltimo(dependencias: DependenciasDeSesion): Promise<LoUltimo> {
  const { motor, almacen } = dependencias;
  // Si ya había una ronda en marcha la primera es esa, y pudo mirar antes de que se pidiera.
  const rondas = [await motor.sincronizar(), await motor.sincronizar()];
  const haLlegado = rondas.some(({ recibidos, conflictos }) => recibidos + conflictos > 0);
  const seHaJuntado = (await juntarAcompanamientosDeOtroTelefono(dependencias)) > 0;
  // Lo junto tampoco vale de nada en un solo teléfono.
  if (seHaJuntado) await motor.sincronizar();

  // Con algo por decidir no se sabe cuál de las dos vale: en una puede haberlo apagado.
  const porAclarar = [
    ...(await motor.conflictosPendientes()),
    ...(await almacen.pendientesDeEnvio()),
  ].some(({ tipoEntidad }) => tipoEntidad === TIPO_ACOMPANAMIENTO);
  return { esLoLeido: !haLlegado && !seHaJuntado && !porAclarar, seHaJuntado };
}

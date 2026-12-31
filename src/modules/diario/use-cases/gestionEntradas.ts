// Casos de uso del Diario.
//
// Capa fina a propósito, pero no vacía: aquí vive la validación, que es una
// regla del dominio y no de la pantalla. Si mañana se crea una entrada desde
// una notificación o desde la IA, la regla sigue aplicándose sin duplicarla.
import { ErrorApp } from '@shared/errores/erroresApp';
import { claveDeValidacion } from '@shared/errores/validacion';

import { esquemaBorrador, type BorradorEntrada, type EntradaDiario } from '../models/entradaDiario';
import { claveDeEtiqueta } from '../models/etiquetas';
import type { Lectura, OpcionesLista, RepositorioDiario } from '../repositories/repositorioDiario';

function errorValidacion(claveMensaje: string): ErrorApp {
  return new ErrorApp({
    codigo: 'ENTRADA_INVALIDA',
    categoria: 'validacion',
    claveMensaje,
    puedeReintentarse: false,
  });
}

export async function listarEntradas(
  repositorio: RepositorioDiario,
  opciones?: OpcionesLista,
): Promise<Lectura> {
  return repositorio.listar(opciones);
}

/**
 * Todo el diario menos lo que está en el Arca, para quien lo recorre entero.
 *
 * De una vez y no por páginas: quien lo organiza por temas da por borrado lo que
 * no ve, y con una sola página daba por borrado todo lo anterior.
 */
export async function entradasFueraDelArca(
  repositorio: RepositorioDiario,
): Promise<readonly EntradaDiario[]> {
  const { entradas } = await repositorio.listar({ limite: Number.MAX_SAFE_INTEGER });
  return entradas.filter((entrada) => entrada.cerrada !== true);
}

/**
 * Guarda una entrada, nueva o existente.
 *
 * De una etiqueta escrita dos veces, aunque sea con distinta caja, se queda la
 * primera: como viajan cifradas, no hay forma de limpiarlas desde el servidor.
 */
export async function guardarEntrada(
  repositorio: RepositorioDiario,
  borrador: BorradorEntrada,
): Promise<EntradaDiario> {
  const claves = new Set<string>();
  const etiquetas = borrador.etiquetas
    .map((etiqueta) => etiqueta.trim())
    .filter((etiqueta) => {
      const clave = claveDeEtiqueta(etiqueta);
      if (clave === '' || claves.has(clave)) return false;
      claves.add(clave);
      return true;
    });

  const validado = esquemaBorrador.safeParse({
    titulo: borrador.titulo,
    cuerpo: borrador.cuerpo,
    etiquetas,
    tipo: borrador.tipo,
    fecha: borrador.fecha,
  });

  if (!validado.success) {
    throw errorValidacion(claveDeValidacion(validado.error));
  }

  return repositorio.guardar({
    ...(borrador.id === undefined ? {} : { id: borrador.id }),
    ...validado.data,
    esFavorita: borrador.esFavorita ?? false,
    protegidaConArca: borrador.protegidaConArca ?? false,
    ...(borrador.sermon === undefined ? {} : { sermon: borrador.sermon }),
    ...(borrador.reflexion === undefined ? {} : { reflexion: borrador.reflexion }),
    marca: borrador.marca,
  });
}

/** Envía la entrada a la papelera. No la borra: se puede restaurar 30 días. */
export async function eliminarEntrada(repositorio: RepositorioDiario, id: string): Promise<void> {
  await repositorio.eliminar(id);
}

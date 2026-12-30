// Lo que se guarda de lo que se ha elegido en el formulario.
import { ErrorApp } from '@shared/errores/erroresApp';

import {
  CUANTO_COMO_MUCHO,
  cuantoQueCabe,
  DE_QUE_ES,
  LARGO_DEL_PORQUE,
  LARGO_DEL_TITULO,
  VENTANAS_DE,
  type BorradorMeta,
  type ContenidoMeta,
} from '../models/meta';
import { diaEnQueLlego } from './avance';

export const noVale = (claveMensaje: string): ErrorApp =>
  new ErrorApp({
    codigo: 'META_INVALIDA',
    categoria: 'validacion',
    claveMensaje,
    puedeReintentarse: false,
  });

type LoElegido = Omit<BorradorMeta, 'id' | 'marca'>;

/** Por letras y no por unidades: cortar un emoji por la mitad lo rompe. */
const queQuepa = (titulo: string): string => {
  let cabe = '';
  for (const letra of titulo) {
    if (cabe.length + letra.length > LARGO_DEL_TITULO) break;
    cabe += letra;
  }
  return cabe.trimEnd();
};

/** Cómo se llama: lo escribe la persona, lo trae aquello de lo que es, o no hace falta. */
function tituloDe(clase: ContenidoMeta['clase'], escrito: string): string {
  const titulo = escrito.replace(/\s+/g, ' ').trim();
  if (clase === 'propia') {
    if (titulo === '') throw noVale('metas.errores.sinNombre');
    if (titulo.length > LARGO_DEL_TITULO) throw noVale('metas.errores.nombreLargo');
    return titulo;
  }
  return DE_QUE_ES[clase] === undefined ? '' : queQuepa(titulo);
}

/**
 * Comprueba lo elegido y lo deja como se guarda. Lanza si no vale.
 *
 * `antes` es lo que hay guardado, o `null` si es nueva. Lo apuntado, el día en que se empezó y
 * si está en pausa no son del formulario: se quedan como estén.
 */
export function prepararMeta(
  elegido: LoElegido,
  antes: ContenidoMeta | null,
  hoy: string,
): ContenidoMeta {
  // La clase de una que ya está no se cambia: lo que lleva apuntado es de esa. Para otra cosa
  // se pone otra meta.
  const clase = antes?.clase ?? elegido.clase;
  if (clase === null) throw noVale('metas.errores.sinClase');
  const titulo = tituloDe(clase, elegido.titulo);

  const tipo = DE_QUE_ES[clase];
  if (tipo !== undefined && elegido.de?.tipo !== tipo) throw noVale('metas.errores.sinElegir');

  const ventana = VENTANAS_DE[clase].find((una) => una === elegido.ventana);
  if (ventana === undefined) throw noVale('metas.errores.cuanto');
  // Lo que tiene un plan o una predicación no lo elige nadie: se guarda lo que quepa.
  const loPoneElla = ventana !== 'total' || clase === 'propia';
  const cuanto = loPoneElla ? elegido.cuanto : cuantoQueCabe(elegido.cuanto, ventana);
  if (!Number.isInteger(cuanto) || cuanto < 1 || cuanto > CUANTO_COMO_MUCHO[ventana]) {
    throw noVale(ventana === 'total' ? 'metas.errores.cuanto' : 'metas.errores.masQueDias');
  }

  const hasta = clase === 'propia' && ventana === 'total' ? elegido.hasta : null;
  // El que ya tenía puede haber pasado: por corregir el nombre no se le pide otro.
  if (hasta !== null && hasta < hoy && hasta !== antes?.hasta) {
    throw noVale('metas.errores.diaPasado');
  }
  const porque = elegido.porque.trim();
  if (porque.length > LARGO_DEL_PORQUE) throw noVale('metas.errores.porqueLargo');

  const nueva: ContenidoMeta = {
    clase,
    titulo,
    de: tipo === undefined ? null : elegido.de,
    cuanto,
    ventana,
    hasta,
    porque,
    empezada: antes?.empezada ?? hoy,
    marcas: antes?.marcas ?? [],
    pausada: antes?.pausada ?? null,
    cumplida: antes?.cumplida ?? null,
    cumplidaAMano: antes?.cumplidaAMano ?? false,
    recuerdo: antes?.recuerdo ?? null,
  };
  // Pedirle más a una que ya estaba la pone otra vez en marcha. Pedirle menos puede cumplirla.
  const cambiaCuanto = antes !== null && (antes.cuanto !== cuanto || antes.ventana !== ventana);
  return cambiaCuanto ? { ...nueva, cumplida: diaEnQueLlego(nueva), cumplidaAMano: false } : nueva;
}

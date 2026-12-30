// En qué sitios de una conversación conviene tener a mano la ayuda de una persona.
//
// No es el Modo Crisis: aquí la pregunta se contesta. Pero nadie sabe por qué alguien
// pregunta qué dice la Biblia del suicidio, y ofrecer hablar con una persona no molesta a
// quien solo estudia.
//
// Se decide al enseñar y en el teléfono: no se guarda en ningún sitio, y está aunque la
// respuesta no llegue.
import { preguntaPorElTema, tocaUnTemaDelicado } from '@shared/services/ia/deteccionCrisis';

import type { Mensaje } from '../models/conversacion';

type Dicho = Pick<Mensaje, 'id' | 'rol' | 'texto' | 'categoriaSeguridad'>;

/** Los mensajes que la llevan debajo. Una vez por pregunta, no en cada burbuja. */
export function conAyudaAlLado(mensajes: readonly Dicho[]): ReadonlySet<string> {
  const conAyuda = new Set<string>();
  let yaOfrecida = false;
  for (const { id, rol, texto, categoriaSeguridad } of mensajes) {
    if (rol === 'usuario') {
      yaOfrecida = preguntaPorElTema(texto);
      if (yaOfrecida) conAyuda.add(id);
    } else if (!yaOfrecida && categoriaSeguridad !== 'crisis' && tocaUnTemaDelicado(texto)) {
      conAyuda.add(id);
      yaOfrecida = true;
    }
  }
  return conAyuda;
}

// Qué hay de cada persona en los demás sitios: sus citas, lo que se le encargó, lo que se
// habló con ella y las oraciones que la nombran.
//
// Nada de esto se guarda junto a ella: se busca por el nombre con que se escribió. Se hace
// de una pasada para todas a la vez. Ficha por ficha, con cientos de personas y miles de
// citas, abrir la lista tardaría segundos.
import type { Apunte } from '@modules/agenda/models/apunte';
import type { Encuentro } from '@modules/agenda/models/encuentro';
import type { Peticion } from '@modules/oracion/models/peticion';

import { LARGO_DEL_NOMBRE, type Persona } from '../models/persona';
import { crearReconocer, seguido, type QuienEs, type Reconocido } from './quienEs';

export interface LoQueHay {
  readonly apuntes: readonly Apunte[];
  readonly encuentros: readonly Encuentro[];
  readonly peticiones: readonly Peticion[];
}

export interface LoSuyo {
  readonly citas: readonly Apunte[];
  /** Las tareas que se le encargaron. */
  readonly encargos: readonly Apunte[];
  /** Las que la nombran y son de quien las apuntó: llamarla, escribirle. */
  readonly tareas: readonly Apunte[];
  readonly encuentros: readonly Encuentro[];
  readonly peticiones: readonly Peticion[];
  /** Nombres que podrían ser suyos o de otra. Lo que hay a nombre de ellos no está aquí. */
  readonly dudosos: readonly string[];
  /** Los que tiene igual que otra. Lo que hay a nombre de ellos está en las dos. */
  readonly compartidos: readonly string[];
}

export interface Reparto {
  readonly de: (id: string) => LoSuyo;
  readonly quienEs: QuienEs<Persona>;
  /** Los que se nombran y no tienen ficha. Los más nombrados, primero. */
  readonly sinFicha: readonly string[];
}

const NADA: LoSuyo = {
  citas: [],
  encargos: [],
  tareas: [],
  encuentros: [],
  peticiones: [],
  dudosos: [],
  compartidos: [],
};

interface Montones {
  readonly citas: Apunte[];
  readonly encargos: Apunte[];
  readonly tareas: Apunte[];
  readonly encuentros: Encuentro[];
  readonly peticiones: Peticion[];
  /** Por cómo se comparan: «Marta» y «marta» es el mismo. */
  readonly dudosos: Map<string, string>;
  readonly compartidos: Map<string, string>;
}

export function repartir(personas: readonly Persona[], hay: LoQueHay): Reparto {
  const reconocer = crearReconocer(personas);
  const montones = new Map<string, Montones>(
    personas.map(({ id }) => [
      id,
      {
        citas: [],
        encargos: [],
        tareas: [],
        encuentros: [],
        peticiones: [],
        dudosos: new Map(),
        compartidos: new Map(),
      },
    ]),
  );
  // Los mismos pocos nombres se repiten en miles de citas: cada uno se busca una sola vez.
  const yaVistos = new Map<string, Reconocido<Persona>>();
  const quien = (escrito: string): Reconocido<Persona> => {
    const visto = yaVistos.get(escrito) ?? reconocer(escrito);
    yaVistos.set(escrito, visto);
    return visto;
  };
  const desconocidos = new Map<string, { readonly nombre: string; veces: number }>();
  const contar = (escrito: string): void => {
    const como = seguido(escrito);
    if (como === '' || escrito.length > LARGO_DEL_NOMBRE) return;
    const contado = desconocidos.get(como);
    if (contado === undefined) desconocidos.set(como, { nombre: escrito.trim(), veces: 1 });
    else contado.veces += 1;
  };

  const dar = (nombres: readonly string[], poner: (monton: Montones) => void): void => {
    // Quien está dos veces, con su nombre y con el de antes, lo tiene una.
    const suyas = new Set<string>();
    for (const escrito of nombres) {
      const { suyas: deEse, dudosas } = quien(escrito);
      if (deEse.length + dudosas.length === 0) contar(escrito);
      for (const { id } of deEse) {
        suyas.add(id);
        if (deEse.length > 1) montones.get(id)?.compartidos.set(seguido(escrito), escrito.trim());
      }
      for (const { id } of dudosas) montones.get(id)?.dudosos.set(seguido(escrito), escrito.trim());
    }
    for (const id of suyas) {
      const monton = montones.get(id);
      if (monton !== undefined) poner(monton);
    }
  };

  for (const apunte of hay.apuntes) {
    if (apunte.clase === 'cita') dar(apunte.personas, ({ citas }) => citas.push(apunte));
    else if (apunte.encargadaA !== '') {
      dar([apunte.encargadaA], ({ encargos }) => encargos.push(apunte));
    } else dar(apunte.personas, ({ tareas }) => tareas.push(apunte));
  }
  for (const encuentro of hay.encuentros) {
    dar(encuentro.personas, ({ encuentros }) => encuentros.push(encuentro));
  }
  for (const peticion of hay.peticiones) {
    dar(peticion.personas, ({ peticiones }) => peticiones.push(peticion));
  }

  const deCadaUna = new Map<string, LoSuyo>(
    [...montones].map(([id, monton]) => [
      id,
      {
        ...monton,
        dudosos: [...monton.dudosos.values()],
        compartidos: [...monton.compartidos.values()],
      },
    ]),
  );
  return {
    de: (id) => deCadaUna.get(id) ?? NADA,
    quienEs: (escrito) => quien(escrito).suyas,
    sinFicha: [...desconocidos.values()]
      .sort((a, b) => b.veces - a.veces || a.nombre.localeCompare(b.nombre))
      .map(({ nombre }) => nombre),
  };
}

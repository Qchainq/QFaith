// Lo que cualquier pantalla de las finanzas necesita: lo suyo ya contado, qué día es hoy, y cómo ir
// a otra. Son muchas y van unas dentro de otras: pasarlo de mano en mano no diría nada a nadie.
import { createContext, useContext } from 'react';

import type { Referencia } from '@shared/services/contenido/referencia';
import type { Sitio } from '@shared/components/sitio';

import type { MisFinanzas } from '../hooks/useFinanzas';
import type { Vista } from '../models/vistas';

/** Lo que no es de aquí. Al cerrarlo se vuelve a donde se estaba, que sigue abierto. */
export type Afuera =
  | { readonly a: 'biblia'; readonly pasaje: Referencia }
  /** Las tres preguntas de siempre sobre un pasaje, y al diario. */
  | { readonly a: 'reflexion'; readonly pasaje: Referencia }
  /** Una petición nueva, en blanco. */
  | { readonly a: 'oracion' }
  | { readonly a: 'persona'; readonly id: string }
  | { readonly a: 'agenda' }
  | { readonly a: 'buscar' };

export interface Navegacion {
  /** Encima de lo que se ve. */
  readonly ir: (vista: Vista) => void;
  /** En lugar de lo que se ve: de escribir una cuenta nueva, a ella. */
  readonly cambiarPor: (vista: Vista) => void;
  /** Cierra lo que se ve. */
  readonly volver: () => void;
  /** Cierra lo que haya encima de la portada. */
  readonly alPrincipio: () => void;
  /** Por dónde iba una lista. Se empieza por arriba al abrirla de nuevas. */
  readonly sitioDe: (cual: string) => Sitio;
  /** Si lo que se escribe tiene algo sin guardar. */
  readonly alTocar: (sinGuardar: boolean) => void;
  readonly afuera: (destino: Afuera) => void;
}

export interface LoDeFinanzas extends MisFinanzas, Navegacion {
  /** `AAAA-MM-DD`, en la zona de la persona. */
  readonly hoy: string;
}

const Contexto = createContext<LoDeFinanzas | null>(null);
export const ProveedorFinanzas = Contexto.Provider;

export function useEnFinanzas(): LoDeFinanzas {
  const hay = useContext(Contexto);
  if (hay === null) throw new Error('Fuera de las finanzas.');
  return hay;
}

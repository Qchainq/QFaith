// Lo guardado, puesto en su sitio: lo de cada persona, y lo de quien es acompañado.
import {
  type Avance,
  type ContenidoAtencion,
  type ContenidoVinculo,
  type Mio,
  type Nota,
  type Proceso,
  type RegistroDeAcompanamiento,
  sinVinculo,
} from '../models/registros';

export interface LoDeUnaPersona {
  /** El que está en marcha, si hay. */
  readonly proceso: Proceso | null;
  /** Los que ya terminaron, el último primero. */
  readonly terminados: readonly Proceso[];
  /** El más reciente, primero. */
  readonly avances: readonly Avance[];
  /** Cerradas: de lo que dicen no se sabe nada hasta identificarse. */
  readonly notas: readonly Nota[];
  readonly vinculo: ContenidoVinculo;
  readonly atencion: ContenidoAtencion | null;
}

export interface LosAcompanamientos {
  readonly de: (personaId: string) => LoDeUnaPersona;
  /** Lo que alguien lleva de quien le acompaña a él. El que sigue, delante. */
  readonly mios: readonly Mio[];
}

interface Monton {
  readonly procesos: Proceso[];
  readonly avances: Avance[];
  readonly notas: Nota[];
  vinculo: ContenidoVinculo | null;
  atencion: ContenidoAtencion | null;
}

const porDia = <T extends { readonly dia: string; readonly creadoEn: string }>(
  uno: T,
  otro: T,
): number => otro.dia.localeCompare(uno.dia) || otro.creadoEn.localeCompare(uno.creadoEn);

/**
 * El que está en marcha. Dos teléfonos sin conexión pudieron abrir uno cada uno: vale el más
 * nuevo, y el otro se ve entre los de antes para poder cerrarlo.
 */
const enMarchaDe = (procesos: readonly Proceso[]): Proceso | null =>
  procesos.find(({ cierre }) => cierre === null) ?? null;

export function reunirAcompanamientos(
  todos: readonly RegistroDeAcompanamiento[],
): LosAcompanamientos {
  const montones = new Map<string, Monton>();
  const montonDe = (personaId: string): Monton => {
    const ya = montones.get(personaId);
    if (ya !== undefined) return ya;
    const nuevo = { procesos: [], avances: [], notas: [], vinculo: null, atencion: null };
    montones.set(personaId, nuevo);
    return nuevo;
  };
  const mios: Mio[] = [];
  for (const registro of todos) {
    switch (registro.clase) {
      case 'proceso':
        montonDe(registro.personaId).procesos.push(registro);
        break;
      case 'avance':
        montonDe(registro.personaId).avances.push(registro);
        break;
      case 'nota':
        montonDe(registro.personaId).notas.push(registro);
        break;
      case 'vinculo':
        montonDe(registro.personaId).vinculo = registro;
        break;
      case 'atencion':
        montonDe(registro.personaId).atencion = registro;
        break;
      case 'mio':
        mios.push(registro);
        break;
    }
  }

  const listos = new Map<string, LoDeUnaPersona>();
  for (const [personaId, monton] of montones) {
    const procesos = monton.procesos.sort((uno, otro) => otro.numero - uno.numero);
    const proceso = enMarchaDe(procesos);
    listos.set(personaId, {
      proceso,
      terminados: procesos.filter((uno) => uno !== proceso),
      avances: monton.avances.sort(porDia),
      notas: monton.notas.sort(porDia),
      vinculo: monton.vinculo ?? sinVinculo(personaId),
      atencion: monton.atencion,
    });
  }
  return {
    de: (personaId) =>
      listos.get(personaId) ?? {
        proceso: null,
        terminados: [],
        avances: [],
        notas: [],
        vinculo: sinVinculo(personaId),
        atencion: null,
      },
    mios: mios.sort(
      (uno, otro) =>
        Number(uno.fin !== null) - Number(otro.fin !== null) ||
        otro.desde.localeCompare(uno.desde) ||
        uno.id.localeCompare(otro.id),
    ),
  };
}

/** Si participa desde su aplicación: lo que se le proponga lo ve, y contesta ella. */
export const participa = ({ acompanamientoId }: Pick<ContenidoVinculo, 'acompanamientoId'>) =>
  acompanamientoId !== '';

/** Si ese día pide más cuidado, porque así lo dijo quien acompaña. */
export const pideAtencion = (atencion: ContenidoAtencion | null, hoy: string): boolean =>
  atencion !== null &&
  atencion.desde !== null &&
  atencion.desde <= hoy &&
  (atencion.hasta === null || atencion.hasta >= hoy);

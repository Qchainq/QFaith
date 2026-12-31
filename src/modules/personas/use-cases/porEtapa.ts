// La lista de personas, repartida por dónde está cada una en su proceso.
//
// **No es una nota ni una clasificación.** Van por el orden del camino, sin decir cuántas hay en
// cada etapa: aquí nadie va por delante de nadie.
import { ETAPAS, type Etapa } from '@modules/acompanamiento/models/etapas';
import { etapaDe } from '@modules/acompanamiento/models/registros';
import type { MotivoDeCierre } from '@modules/acompanamiento/models/registros';

import type { SusAcompanamientos } from './acompanar';
import type { EnLaLista } from './loQueViene';

/** Dónde está: en una etapa, con un proceso que no la dice, o sin ninguno empezado. */
export type Lugar = Etapa | 'sinEtapa' | 'sinProceso';

const LUGARES: readonly Lugar[] = [...ETAPAS, 'sinEtapa', 'sinProceso'];

export interface GrupoDeLugar {
  readonly lugar: Lugar;
  readonly personas: readonly EnLaLista[];
}

/** Quien terminó su camino y no tiene otro en marcha. */
export interface CaminoTerminado {
  readonly persona: EnLaLista['persona'];
  readonly motivo: MotivoDeCierre;
}

export interface PorDondeVan {
  /** Hay algún proceso, en marcha o terminado: se puede ver por etapas. */
  readonly hayProcesos: boolean;
  /** Las que siguen, y las que terminaron y tienen algo esta semana. */
  readonly todas: readonly EnLaLista[];
  /** Por el orden del camino. Donde no hay nadie no sale. */
  readonly grupos: readonly GrupoDeLugar[];
  /** Por el nombre. */
  readonly terminados: readonly CaminoTerminado[];
  /** Lo que se dice en su fila. `null` si no está en ninguna. */
  readonly etapaDe: (personaId: string) => Etapa | null;
}

export function porDondeVan(
  personas: readonly EnLaLista[],
  { de }: Pick<SusAcompanamientos, 'de'>,
): PorDondeVan {
  const porLugar = new Map<Lugar, EnLaLista[]>();
  const etapas = new Map<string, Etapa>();
  const terminados: CaminoTerminado[] = [];
  const todas: EnLaLista[] = [];
  for (const una of personas) {
    const { id } = una.persona;
    const { proceso, terminados: antes } = de(id);
    const cierre = proceso === null ? (antes[0]?.cierre ?? null) : null;
    if (cierre !== null) {
      terminados.push({ persona: una.persona, motivo: cierre.motivo });
      if (una.pronto) todas.push(una);
      continue;
    }
    todas.push(una);
    const etapa = proceso === null ? null : etapaDe(proceso);
    if (etapa !== null) etapas.set(id, etapa);
    const lugar = proceso === null ? 'sinProceso' : (etapa ?? 'sinEtapa');
    porLugar.set(lugar, [...(porLugar.get(lugar) ?? []), una]);
  }
  return {
    hayProcesos:
      terminados.length > 0 || [...porLugar.keys()].some((lugar) => lugar !== 'sinProceso'),
    todas,
    grupos: LUGARES.flatMap((lugar) => {
      const suyas = porLugar.get(lugar);
      return suyas === undefined ? [] : [{ lugar, personas: suyas }];
    }),
    terminados: terminados.sort(
      (uno, otro) =>
        uno.persona.nombre.localeCompare(otro.persona.nombre) ||
        uno.persona.id.localeCompare(otro.persona.id),
    ),
    etapaDe: (personaId) => etapas.get(personaId) ?? null,
  };
}

// Lo que se ve de la agenda en cada momento: lo que hay, o solo una parte, y lo que se sabe del
// día que se mira.
//
// Todo se recuerda por lo que lo cambia. La pantalla se pinta cada minuto y con cada toque, y con
// cientos de cosas apuntadas volver a contarlas todas se notaría al pasar de un día a otro.
import { useCallback, useMemo, useState } from 'react';

import { moverDia } from '@shared/i18n/calendario';
import type { Ambito } from '@shared/services/contenido/agenda';

import { DIAS_DE_LA_SEMANA } from '../models/organizacion';
import type { Renglon } from '../models/renglon';
import { lasQueYaPueden } from '../use-cases/organizar/esperas';
import type { Ahora } from '../use-cases/organizar/huecos';
import type { Dias } from '../use-cases/organizar/ocupado';
import type { LoQueHay, Tareas } from '../use-cases/reunirDias';
import { porDecir, type PorDecir } from '../use-cases/ver/deQueEs';
import { loQueMasImporta, verElDia, type ElDia } from '../use-cases/ver/elDia';
import {
  deOtrasPartes,
  entreCualesElegir,
  lasTareasDe,
  losDiasDe,
  sinDecirDeQue,
  type Filtro,
} from '../use-cases/ver/filtro';
import { useDonde, type Organizado } from './useOrganizar';

export interface Vista {
  readonly dias: Dias;
  readonly tareas: Tareas;
  readonly filtro: Filtro;
  /** Vacío si separar no aporta nada. */
  readonly entreCuales: readonly Ambito[];
  readonly alFiltrar: (filtro: Filtro) => void;
  /** Lo que el filtro deja fuera de lo que se está mirando. */
  readonly deOtras: number;
  readonly porDecir: readonly PorDecir[];
  /** Lo del día que se mira, contando con todo aunque se vea una parte. */
  readonly elDia: ElDia;
  /** Lo que se eligió como lo que más importa, hoy o mañana. */
  readonly importantes: readonly Renglon[];
  /** Las que se pueden empezar por la que se acaba de marcar. */
  readonly yaPueden: readonly { readonly id: string; readonly titulo: string }[];
  readonly alHacer: (renglon: Renglon) => void;
  readonly alDejarYaPueden: () => void;
}

interface LoQueSeMira {
  readonly vista: 'dia' | 'semana' | 'mes' | 'tareas';
  readonly dia: string;
  readonly hoy: string;
  readonly dias: Dias;
  readonly tareas: Tareas;
}

const NADA: readonly never[] = [];

/** Lo que se está mirando, sin filtrar: de aquí sale lo que se queda fuera. */
function loQueSeMira({ vista, dia, hoy, dias, tareas }: LoQueSeMira): readonly Renglon[] {
  if (vista === 'tareas') {
    const { deAntes, paraHoy, masAdelante, sinDia, encargadas } = tareas;
    return [deAntes, paraHoy, masAdelante, sinDia, encargadas].flat();
  }
  if (vista !== 'semana') return dias.get(dia) ?? NADA;
  return Array.from({ length: DIAS_DE_LA_SEMANA }, (_, i) => moverDia(dia, i)).flatMap((cual) =>
    (dias.get(cual) ?? NADA).filter(({ deCadaDia }) => cual === hoy || !deCadaDia),
  );
}

export function useVista({
  hay,
  organizado,
  cuando,
  vista,
  dia,
  dias,
  tareas,
}: Omit<LoQueSeMira, 'hoy'> & {
  readonly hay: LoQueHay;
  readonly organizado: Organizado;
  readonly cuando: Ahora;
}): Vista {
  const { hoy } = cuando;
  const [filtro, setFiltro] = useState<Filtro>(null);
  const [recienHecha, setRecienHecha] = useState<string | null>(null);

  const suyos = useMemo(() => losDiasDe(dias, filtro), [dias, filtro]);
  const suyas = useMemo(() => lasTareasDe(tareas, filtro), [tareas, filtro]);
  const fuera = useMemo(() => {
    if (filtro === null) return { deOtras: 0, porDecir: NADA };
    const todo = loQueSeMira({ vista, dia, hoy, dias, tareas });
    return {
      deOtras: deOtrasPartes(todo, filtro),
      porDecir: porDecir(hay.apuntes, sinDecirDeQue(todo)),
    };
  }, [filtro, hay, hoy, vista, dia, dias, tareas]);

  const donde = useDonde(hay, organizado.horario, cuando, { desde: dia, hasta: dia });
  const preparado = organizado.dias.get(dia);
  const elDia = useMemo(() => verElDia(dia, donde, preparado?.aSabiendas), [dia, donde, preparado]);
  const importantes = useMemo(
    () =>
      preparado === undefined || (dia !== hoy && dia !== moverDia(hoy, 1))
        ? NADA
        : loQueMasImporta(suyos, dia, preparado.importantes),
    [suyos, dia, hoy, preparado],
  );
  const yaPueden = useMemo(() => {
    // Si se desmarca, la otra vuelve a esperar.
    const hecha = hay.apuntes.find(({ id }) => id === recienHecha);
    return hecha === undefined || hecha.completadaEn === null
      ? NADA
      : lasQueYaPueden(hecha.id, hay.apuntes);
  }, [hay.apuntes, recienHecha]);

  return {
    dias: suyos,
    tareas: suyas,
    filtro,
    entreCuales: useMemo(() => entreCualesElegir(hay), [hay]),
    alFiltrar: setFiltro,
    ...fuera,
    elDia,
    importantes,
    yaPueden,
    alHacer: useCallback(({ de, id, hecho }) => {
      setRecienHecha(de === 'tarea' && hecho === false ? id : null);
    }, []),
    alDejarYaPueden: useCallback(() => setRecienHecha(null), []),
  };
}

// El tiempo apartado en la agenda para preparar una predicación: cuánto hay, y apartarlo.
//
// Cada rato es una cita más, y se guarda por donde todas. Aquí solo se sabe para cuál es.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import {
  useAgenda,
  useApuntes,
  usePonerDeNuevo,
  useQuitarApunte,
} from '@modules/agenda/hooks/useAgenda';
import { elDiaDe } from '@modules/agenda/hooks/useAhora';
import {
  useDeshacerTodo,
  useDonde,
  useGuardarTodo,
  useOrganizado,
  type Hecho,
} from '@modules/agenda/hooks/useOrganizar';
import type { Apunte } from '@modules/agenda/models/apunte';
import type { Preparacion } from '@modules/agenda/models/organizacion';
import type { Quitado } from '@modules/agenda/use-cases/gestionAgenda';
import type { Ahora, Donde, Hueco } from '@modules/agenda/use-cases/organizar/huecos';
import {
  diasParaPreparar,
  minutosApartados,
  minutosEntre,
  paraApartar,
  tiempoApartado,
  type TiempoApartado,
} from '@modules/agenda/use-cases/organizar/prepararPredicacion';
import type { CargaFallida } from '@shared/errores/fallos';

import type { Predicacion } from '../models/predicacion';
import { yaSeDio } from '../use-cases/gestionPredicaciones';

const NINGUNO: readonly never[] = [];

const momentoDe = (ahora: Date): Ahora => ({
  hoy: elDiaDe(ahora),
  ahora: ahora.getHours() * 60 + ahora.getMinutes(),
});

/** Todavía se puede preparar: tiene un día, no es hoy y no se ha dado ya. */
export const conDiaPorDelante = (
  predicacion: Pick<Predicacion, 'fecha' | 'hora' | 'veces'>,
  ahora: Date,
): boolean =>
  predicacion.fecha !== null && predicacion.fecha > elDiaDe(ahora) && !yaSeDio(predicacion, ahora);

/** Lo que hay apartado para una, o `null` mientras no se sepa. */
export function useTiempoApartado(
  { id, fecha }: Pick<Predicacion, 'id' | 'fecha'>,
  ahora: Date,
): TiempoApartado | null {
  const { data } = useApuntes();
  const { hoy, ahora: minutos } = momentoDe(ahora);
  return useMemo(
    () =>
      data === undefined
        ? null
        : tiempoApartado(data.apuntes, { id, fecha }, { hoy, ahora: minutos }),
    [data, id, fecha, hoy, minutos],
  );
}

/** Cuánto hay apartado para cada una, en minutos. Las que no tienen nada no están. */
export function useMinutosApartados(): ReadonlyMap<string, number> {
  const apuntes = useApuntes().data?.apuntes ?? NINGUNO;
  return useMemo(() => {
    const deCada = new Map<string, Apunte[]>();
    for (const uno of apuntes) {
      if (uno.preparaA === '' || uno.bloque === null) continue;
      const suyos = deCada.get(uno.preparaA);
      if (suyos === undefined) deCada.set(uno.preparaA, [uno]);
      else suyos.push(uno);
    }
    return new Map([...deCada].map(([id, suyos]) => [id, minutosApartados(suyos)]));
  }, [apuntes]);
}

export interface DondePreparar {
  readonly donde: Donde;
  readonly preparacion: Preparacion;
  /** Con media agenda se propondrían horas que ya están cogidas. */
  readonly cargando: boolean;
  readonly sinCargar: CargaFallida | null;
}

/** Dónde se le puede buscar sitio, contando con todo lo que ya hay. */
export function useDondePreparar(fecha: string, ahora: Date): DondePreparar {
  const cuando = momentoDe(ahora);
  const agenda = useAgenda(cuando.hoy);
  const { horario, cargando, sinCargar } = useOrganizado();
  const dias = diasParaPreparar(cuando.hoy, fecha);
  return {
    donde: useDonde(agenda.hay, horario, cuando, {
      desde: dias[0] ?? cuando.hoy,
      hasta: dias.at(-1) ?? cuando.hoy,
    }),
    preparacion: horario.preparacion,
    cargando: agenda.cargando || cargando,
    sinCargar: agenda.sinCargar ?? sinCargar,
  };
}

/** Lo que se acaba de apartar, para decirlo y poder deshacerlo. */
export interface RatosApartados {
  readonly huecos: readonly Hueco[];
  readonly minutos: number;
  /** Los minutos para los que no quedaba sitio. */
  readonly faltan: number;
  /** Se apartaron sin pedirlo, porque así lo tiene puesto en su horario. */
  readonly solos: boolean;
  readonly hecho: Hecho;
}

export interface PorApartar extends Omit<RatosApartados, 'hecho' | 'minutos'> {
  /** Los que ya no servían donde estaban. Se mueven en vez de apartar otros. */
  readonly porMover?: readonly Apunte[];
  /** Una por cada vez que se decide: repetir lo que se cortó no repite ningún rato. */
  readonly vez: string;
}

export interface ApartarTiempo {
  readonly apartar: (que: PorApartar) => Promise<RatosApartados>;
  readonly deshacer: (hecho: Hecho) => Promise<void>;
  readonly quitar: (ratos: readonly Apunte[]) => Promise<readonly Quitado[]>;
  readonly devolver: (quitados: readonly Quitado[]) => Promise<void>;
}

export function useApartarTiempo(
  { id, titulo }: Pick<Predicacion, 'id' | 'titulo'>,
  ahora: Date,
): ApartarTiempo {
  const { t } = useTranslation();
  const guardar = useGuardarTodo().mutateAsync;
  const deshacer = useDeshacerTodo().mutateAsync;
  const quitarUno = useQuitarApunte().mutateAsync;
  const devolverUno = usePonerDeNuevo().mutateAsync;
  const hoy = elDiaDe(ahora);

  return {
    apartar: async ({ porMover, vez, ...que }) => {
      const comoSeLlama = t('predicaciones.preparar.cita', { titulo });
      const hecho = await guardar({
        vez,
        hoy,
        porGuardar: paraApartar(que.huecos, { predicacionId: id, titulo: comoSeLlama }, porMover),
      });
      const minutos = que.huecos.reduce(
        (suma, { hora, horaFin }) => suma + minutosEntre(hora, horaFin),
        0,
      );
      return { ...que, minutos, hecho };
    },
    deshacer,
    quitar: async (ratos) => {
      const quitados: Quitado[] = [];
      for (const { id: cual, fecha } of ratos) {
        const este = { id: cual, dia: fecha ?? hoy, alcance: 'siguientes' } as const;
        const quitado = await quitarUno(este);
        quitados.push(quitado ?? { ...este, hasta: null, entera: true });
      }
      return quitados;
    },
    devolver: async (quitados) => {
      for (const uno of quitados) await devolverUno(uno);
    },
  };
}

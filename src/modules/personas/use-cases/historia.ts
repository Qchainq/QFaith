// Lo que se ha vivido con alguien, en una sola línea de tiempo.
//
// Sale de lo que ya está en cada sitio: el proceso, la agenda, la oración y lo que se fue
// apuntando. Aquí solo se pone junto y en orden. Lo que ella cuenta va dicho como suyo, y de una
// nota protegida se sabe el día y nada más.
//
// **No se echa nada en falta.** Entre un encuentro y el siguiente puede haber un año, y no se dice
// (invariante 12).
import type { Etapa } from '@modules/acompanamiento/models/etapas';
import type { HojaDeQuienEsAcompanado } from '@modules/acompanamiento/models/hojas';
import type { Avance, Proceso } from '@modules/acompanamiento/models/registros';
import type { LoDeUnaPersona } from '@modules/acompanamiento/use-cases/reunir';
import type { Apunte, Ocasion } from '@modules/agenda/models/apunte';
import { claveDeFormulario } from '@modules/agenda/models/clave';
import type { Encuentro } from '@modules/agenda/models/encuentro';
import { juntar, type LoDeLaVez } from '@modules/agenda/use-cases/encuentros';
import type { Peticion } from '@modules/oracion/models/peticion';
import { diaDe } from '@shared/i18n/fechas';

import { fueConElla } from './compromisosCon';
import { charlasDe, citasDe, type Momento } from './loQueViene';
import type { LoSuyo } from './repartir';

/** De qué se puede ver solo eso. */
export const PARTES_DE_LA_HISTORIA = [
  'camino',
  'objetivos',
  'encuentros',
  'avances',
  'oraciones',
] as const;
export type ParteDeLaHistoria = (typeof PARTES_DE_LA_HISTORIA)[number];

/** Algo a lo que se comprometió uno de los dos en lo que hablaron. */
export interface AcuerdoDeEntonces {
  readonly id: string;
  readonly texto: string;
  readonly suyo: boolean;
}

/** Un objetivo se abre en su proceso: si ya terminó, solo se lee. */
interface DeUnProceso {
  readonly procesoId: string;
  readonly enMarcha: boolean;
}

export type LoQuePaso =
  | ({
      readonly que: 'inicio';
      /** Ya había habido otro. */
      readonly otraVez: boolean;
      readonly etapa: Etapa | null;
      readonly puntoDePartida: string;
    } & DeUnProceso)
  | ({ readonly que: 'etapa'; readonly etapa: Etapa } & DeUnProceso)
  | ({ readonly que: 'temas' | 'temasHablados'; readonly temas: readonly string[] } & DeUnProceso)
  | ({
      readonly que: 'acordado' | 'logrado';
      readonly objetivoId: string;
      readonly texto: string;
      readonly deElla: boolean;
    } & DeUnProceso)
  | {
      readonly que: 'encuentro';
      readonly lo: LoDeLaVez;
      readonly tratados: readonly string[];
      readonly acuerdos: readonly AcuerdoDeEntonces[];
    }
  /** Una cita que pasó, o el primer día de una que se repite. */
  | { readonly que: 'cita'; readonly ocasion: Ocasion }
  | { readonly que: 'avance'; readonly avance: Avance }
  | { readonly que: 'loCuenta'; readonly texto: string }
  | { readonly que: 'oracion'; readonly peticion: Peticion }
  | { readonly que: 'nota'; readonly notaId: string }
  | { readonly que: 'cierre'; readonly proceso: Proceso };

export type Suceso = LoQuePaso & {
  readonly id: string;
  readonly dia: string;
  /** `null`: solo sale al verlo todo. */
  readonly parte: ParteDeLaHistoria | null;
};

export interface DeDondeSale {
  readonly suyo: Pick<LoSuyo, 'citas' | 'encuentros' | 'encargos' | 'peticiones'>;
  readonly lo: Pick<LoDeUnaPersona, 'proceso' | 'terminados' | 'avances' | 'notas'>;
  /** Lo que ella enseña, si participa y se puede abrir. */
  readonly hoja: Pick<HojaDeQuienEsAcompanado, 'avances'> | null;
  readonly apuntes: readonly Apunte[];
  readonly momento: Momento;
}

/** Del mismo día, qué fue antes: se empieza, se ven, se acuerda, y al final se cierra. */
const TURNO: Readonly<Record<LoQuePaso['que'], number>> = {
  inicio: 0,
  etapa: 1,
  temas: 2,
  cita: 3,
  encuentro: 4,
  nota: 5,
  acordado: 6,
  avance: 7,
  loCuenta: 8,
  temasHablados: 9,
  oracion: 10,
  logrado: 11,
  cierre: 12,
};

/** Los textos que tienen el mismo día, cada uno con el suyo. */
function porDia(
  cosas: readonly { readonly texto: string; readonly dia: string | null }[],
): ReadonlyMap<string, readonly string[]> {
  const dias = new Map<string, string[]>();
  for (const { texto, dia } of cosas) {
    if (dia !== null) dias.set(dia, [...(dias.get(dia) ?? []), texto]);
  }
  return dias;
}

function delProceso(proceso: Proceso): readonly Suceso[] {
  const { id, numero, inicio, puntoDePartida, pasos, objetivos, temas, cierre } = proceso;
  const de = { procesoId: id, enMarcha: cierre === null };
  // Con la que se empezó va dicha en el comienzo.
  const [primero, ...siguientes] = pasos;
  const deEntrada = primero !== undefined && primero.dia <= inicio ? primero : null;
  const cambios = deEntrada === null ? pasos : siguientes;
  return [
    {
      ...de,
      id: `${id}/inicio`,
      dia: inicio,
      parte: 'camino',
      que: 'inicio',
      otraVez: numero > 1,
      etapa: deEntrada?.etapa ?? null,
      puntoDePartida: puntoDePartida.trim(),
    },
    ...cambios.flatMap(({ etapa, dia }, cual): Suceso[] =>
      // Dejar de decir ninguna no es algo que pasara.
      etapa === null
        ? []
        : [{ ...de, id: `${id}/etapa/${cual}`, dia, parte: 'camino', que: 'etapa', etapa }],
    ),
    ...(['temas', 'temasHablados'] as const).flatMap((que) =>
      [
        ...porDia(
          temas.map(({ texto, desde, hasta }) => ({ texto, dia: que === 'temas' ? desde : hasta })),
        ),
      ].map(([dia, textos]): Suceso => ({
        ...de,
        id: `${id}/${que}/${dia}`,
        dia,
        parte: 'objetivos',
        que,
        temas: textos,
      })),
    ),
    ...objetivos.flatMap(({ id: objetivoId, texto, deElla, acordadoEl, logradoEl }) =>
      (
        [
          ['acordado', acordadoEl],
          ['logrado', logradoEl],
        ] as const
      ).flatMap(([que, dia]): Suceso[] =>
        dia === null
          ? []
          : [
              {
                ...de,
                id: `${id}/${que}/${objetivoId}`,
                dia,
                parte: 'objetivos',
                que,
                objetivoId,
                texto,
                deElla,
              },
            ],
      ),
    ),
    ...(cierre === null
      ? []
      : [
          {
            id: `${id}/cierre`,
            dia: cierre.dia,
            parte: 'camino' as const,
            que: 'cierre' as const,
            proceso,
          },
        ]),
  ];
}

/** Los de la misma vez, que en dos teléfonos pudieron ser dos, juntos. */
function lasVeces(encuentros: readonly Encuentro[]): readonly LoDeLaVez[] {
  const deCadaVez = new Map<string, Encuentro[]>();
  for (const encuentro of encuentros) {
    const { id, apunteId, dia } = encuentro;
    const clave = apunteId === '' ? id : claveDeFormulario({ id: apunteId, dia });
    deCadaVez.set(clave, [...(deCadaVez.get(clave) ?? []), encuentro]);
  }
  return [...deCadaVez.values()].flatMap((suyos) => juntar(suyos) ?? []);
}

function deLaAgenda({ suyo, apuntes, momento }: DeDondeSale): readonly Suceso[] {
  const veces = lasVeces(charlasDe(suyo, momento.hoy));
  const deElla = new Set(suyo.encargos.map(({ id }) => id));
  const acuerdos = new Map<string, Apunte[]>();
  for (const apunte of apuntes) {
    const { acuerdoDe } = apunte;
    if (acuerdoDe !== '') acuerdos.set(acuerdoDe, [...(acuerdos.get(acuerdoDe) ?? []), apunte]);
  }
  const seHablo = new Set(
    veces.map(({ apunteId, dia }) => claveDeFormulario({ id: apunteId, dia })),
  );
  const { pasadas } = citasDe(suyo, momento);
  const citas = [
    ...pasadas.filter(({ apunte: { repeticion } }) => repeticion === null),
    // La de todos los martes no llena la historia de martes: se dice el día en que empezó.
    ...suyo.citas.flatMap((apunte): Ocasion[] =>
      apunte.repeticion === null || apunte.fecha === null || apunte.fecha >= momento.hoy
        ? []
        : [{ apunte, dia: apunte.fecha }],
    ),
  ];
  return [
    ...veces.map((lo): Suceso => ({
      id: `encuentro/${lo.ids[0]}`,
      dia: lo.dia,
      parte: 'encuentros',
      que: 'encuentro',
      lo,
      tratados: lo.puntos.filter(({ hecho }) => hecho).map(({ texto }) => texto),
      acuerdos: lo.ids
        .flatMap((id) => acuerdos.get(id) ?? [])
        // Lo que se encargó a otra persona de aquella reunión no es de esta historia.
        .filter(({ id, encargadaA }) => deElla.has(id) || (encargadaA === '' && fueConElla(lo)))
        .sort((uno, otro) => uno.creadoEn.localeCompare(otro.creadoEn))
        .map(({ id, titulo }) => ({ id, texto: titulo, suyo: deElla.has(id) })),
    })),
    ...citas
      .filter(
        ({ apunte, dia }) =>
          apunte.bloque === null &&
          (apunte.repeticion !== null || !seHablo.has(claveDeFormulario({ id: apunte.id, dia }))),
      )
      .map((ocasion): Suceso => ({
        id: `cita/${ocasion.apunte.id}`,
        dia: ocasion.dia,
        parte: 'encuentros',
        que: 'cita',
        ocasion,
      })),
  ];
}

/** Todo lo que ha pasado, de lo más reciente a lo más antiguo. */
export function historiaDe(sale: DeDondeSale): readonly Suceso[] {
  const { suyo, lo, hoja, momento } = sale;
  const procesos = [...(lo.proceso === null ? [] : [lo.proceso]), ...lo.terminados];
  const sucesos: readonly Suceso[] = [
    ...procesos.flatMap(delProceso),
    ...deLaAgenda(sale),
    ...lo.avances.map((avance): Suceso => ({
      id: `avance/${avance.id}`,
      dia: avance.dia,
      parte: 'avances',
      que: 'avance',
      avance,
    })),
    ...(hoja?.avances ?? []).map(({ id, dia, texto }): Suceso => ({
      id: `loCuenta/${id}`,
      dia,
      parte: 'avances',
      que: 'loCuenta',
      texto,
    })),
    ...suyo.peticiones.flatMap((peticion): Suceso[] =>
      peticion.respondidaEn === null || peticion.estado === 'active'
        ? []
        : [
            {
              id: `oracion/${peticion.id}`,
              dia: diaDe(peticion.respondidaEn),
              parte: 'oraciones',
              que: 'oracion',
              peticion,
            },
          ],
    ),
    ...lo.notas.map(({ id, dia }): Suceso => ({
      id: `nota/${id}`,
      dia,
      parte: null,
      que: 'nota',
      notaId: id,
    })),
  ];
  return sucesos
    .filter(({ dia }) => dia <= momento.hoy)
    .sort(
      (uno, otro) =>
        otro.dia.localeCompare(uno.dia) ||
        TURNO[otro.que] - TURNO[uno.que] ||
        uno.id.localeCompare(otro.id),
    );
}

/** De qué hay algo, para no ofrecer ver solo lo que está vacío. */
export const partesConAlgo = (historia: readonly Suceso[]): readonly ParteDeLaHistoria[] =>
  PARTES_DE_LA_HISTORIA.filter((una) => historia.some(({ parte }) => parte === una));

export interface TramoDeLaHistoria {
  /** `2026-05`, o `2026` si va por años. */
  readonly cuando: string;
  readonly sucesos: readonly Suceso[];
}

/** Con menos que esto en cada mes, un título por mes sería más título que historia. */
const POR_MES = 2;
const MESES_SEGUIDOS = 4;

/** Por meses, o por años si pasó poco en cada mes. Se decide con toda, y no con lo que se ve. */
export function porTramos(
  historia: readonly Suceso[],
  /** Las primeras, que son las más recientes. */
  cuantas: number,
): readonly TramoDeLaHistoria[] {
  const meses = new Set(historia.map(({ dia }) => dia.slice(0, 7)));
  const porAnos = meses.size > MESES_SEGUIDOS && historia.length < meses.size * POR_MES;
  const tramos = new Map<string, Suceso[]>();
  for (const suceso of historia.slice(0, cuantas)) {
    const cuando = suceso.dia.slice(0, porAnos ? 4 : 7);
    tramos.set(cuando, [...(tramos.get(cuando) ?? []), suceso]);
  }
  return [...tramos].map(([cuando, sucesos]) => ({ cuando, sucesos }));
}

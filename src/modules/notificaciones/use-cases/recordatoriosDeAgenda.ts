// De lo apuntado en la agenda, a sus avisos.
//
// Una cita que se repite no se programa como algo que se repite: puede saltarse un día,
// acabarse en una fecha o ser «el último domingo», y el teléfono no sabe nada de eso. Se
// programan sueltas las próximas veces, y se vuelve a hacer cada vez que se abre la
// aplicación.
//
// Con ellas van los cumpleaños, las predicaciones y los eventos de la iglesia, que también
// son de la agenda y tienen que caber entre todos.
//
// Como con los hábitos, lo que se manda es el identificador y nunca de qué trata. De un
// cumpleaños, tampoco de quién es.
import { estaHecha, serieDe, type Apunte } from '@modules/agenda/models/apunte';
import { diasEnQueCae, proximasVeces, serieDelCumple } from '@modules/agenda/models/repeticion';
import type { Persona } from '@modules/personas/models/persona';
import type { Predicacion } from '@modules/predicaciones/models/predicacion';
import { moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import { AVISO_MAXIMO } from '@shared/services/contenido/agenda';
import {
  aMinutoDelDia,
  DIAS_POR_DELANTE,
  instanteDe,
  MINUTOS_POR_DIA,
} from '@shared/services/notificaciones/programacion';
import type { RecordatorioPedido } from '@shared/services/notificaciones/servicioNotificaciones';

/** Lo que no tiene hora se cuenta desde las nueve de la mañana. */
const SIN_HORA = 9 * 60;

/** Un iPhone solo guarda 64 de cada aplicación, y han de caber los hábitos y lo demás. */
export const MAXIMO_PROGRAMADOS = 40;

const ANTELACION_MAXIMA_EN_DIAS = AVISO_MAXIMO / MINUTOS_POR_DIA;

/** Lo único de un apunte que hace falta para avisar. Ni título, ni lugar, ni con quién. */
export type ApunteConAviso = Pick<
  Apunte,
  'id' | 'clase' | 'fecha' | 'hora' | 'aviso' | 'repeticion' | 'completadaEn'
> & {
  readonly saltadas: readonly string[];
  readonly hechas: readonly string[];
};

const empiezaA = ({ hora }: ApunteConAviso, dia: string): Date =>
  instanteDe(dia, (hora === null ? null : aMinutoDelDia(hora)) ?? SIN_HORA);

/**
 * Cuándo suena el de esa vez.
 *
 * Los días se cuentan en el calendario y el resto en el reloj. «Un día antes» de las
 * cinco es a las cinco, también la noche en que cambia la hora.
 */
function suenaA(apunte: ApunteConAviso, aviso: number, dia: string): Date {
  const deEseDia = empiezaA(apunte, moverDia(dia, -Math.floor(aviso / MINUTOS_POR_DIA)));
  return new Date(deEseDia.getTime() - (aviso % MINUTOS_POR_DIA) * 60_000);
}

/** Lo que avisa, y dónde se abre al tocar el aviso. */
interface ConAviso {
  readonly apunte: ApunteConAviso;
  readonly ruta: RecordatorioPedido['ruta'];
}

const pedidoDe = ({ apunte, ruta }: ConAviso, dia: string): RecordatorioPedido => {
  const cuando = suenaA(apunte, apunte.aviso ?? 0, dia);
  return {
    entidadId: apunte.id,
    // Quien apaga los avisos de su dinero no apaga los de sus citas.
    ...(ruta === 'Finanzas' ? { categoria: 'finanzas' } : { categoria: 'agenda' }),
    ruta,
    dia,
    recordatorio: {
      minutoDelDia: cuando.getHours() * 60 + cuando.getMinutes(),
      repeticion: { tipo: 'unica', fecha: diaDe(cuando.toISOString()) },
    },
  };
};

const COMO_UNA_CITA = {
  clase: 'cita',
  repeticion: null,
  saltadas: [],
  hechas: [],
  completadaEn: null,
} as const;

export type PersonaConAviso = Pick<Persona, 'id' | 'cumple' | 'avisoDeCumple'>;
export type PredicacionConAviso = Pick<Predicacion, 'id' | 'fecha' | 'hora' | 'aviso'>;

/** Un cumpleaños avisa el día antes: el mismo día, a las nueve, quizá ya sea tarde. */
export const avisoDeCumple = ({
  id,
  cumple,
  avisoDeCumple: avisar,
}: PersonaConAviso): ConAviso | null =>
  cumple === null || !avisar
    ? null
    : {
        ruta: 'Personas',
        apunte: {
          ...COMO_UNA_CITA,
          ...serieDelCumple(cumple),
          id,
          hora: null,
          aviso: MINUTOS_POR_DIA,
        },
      };

export const avisoDePredicacion = ({ id, fecha, hora, aviso }: PredicacionConAviso): ConAviso => ({
  ruta: 'Predicaciones',
  apunte: { ...COMO_UNA_CITA, id, fecha, hora, aviso },
});

/** De una cita que todavía no se ha guardado, y que no se repite. */
export const avisoDeUnaCita = (
  cuando: Pick<ApunteConAviso, 'fecha' | 'hora' | 'aviso'>,
  ahora: Date,
): RecordatorioPedido | undefined =>
  proximoAvisoDe({ ...COMO_UNA_CITA, id: 'esta', ...cuando }, ahora);

export interface LoQueAvisa {
  readonly apuntes: readonly ApunteConAviso[];
  readonly personas?: readonly PersonaConAviso[];
  readonly predicaciones?: readonly PredicacionConAviso[];
  /** Los de la iglesia a los que se va a ir, ya como citas. */
  readonly eventos?: readonly ApunteConAviso[];
  /** Los pagos, las cuotas y lo que se aparta, sin las veces que ya se pagaron. */
  readonly pagos?: readonly ApunteConAviso[];
}

/** Los próximos, por orden. De una tarea hecha ya no se avisa. */
export function recordatoriosDeAgenda(
  { apuntes, personas = [], predicaciones = [], eventos = [], pagos = [] }: LoQueAvisa,
  ahora: Date,
): readonly RecordatorioPedido[] {
  const hoy = diaDe(ahora.toISOString());
  const ultimo = moverDia(hoy, DIAS_POR_DELANTE);
  const todos: readonly ConAviso[] = [
    ...apuntes.map((apunte) => ({ apunte, ruta: 'Agenda' as const })),
    ...personas.map(avisoDeCumple).filter((uno) => uno !== null),
    ...predicaciones.map(avisoDePredicacion),
    ...eventos.map((apunte) => ({ apunte, ruta: 'Iglesia' as const })),
    ...pagos.map((apunte) => ({ apunte, ruta: 'Finanzas' as const })),
  ];
  return todos
    .flatMap((este) => {
      const { apunte } = este;
      const { aviso } = apunte;
      if (aviso === null) return [];
      // El de algo que cae más tarde puede sonar antes del último día.
      return diasEnQueCae(serieDe(apunte), hoy, moverDia(ultimo, ANTELACION_MAXIMA_EN_DIAS))
        .filter((dia) => !estaHecha({ apunte, dia }))
        .map((dia) => ({ este, dia, cuando: suenaA(apunte, aviso, dia) }));
    })
    .filter(({ cuando }) => cuando > ahora && diaDe(cuando.toISOString()) <= ultimo)
    .sort((uno, otro) => uno.cuando.getTime() - otro.cuando.getTime())
    .slice(0, MAXIMO_PROGRAMADOS)
    .map(({ este, dia }) => pedidoDe(este, dia));
}

/**
 * El próximo de uno solo, para decir antes de guardar si va a sonar.
 *
 * Si ya es tarde para el aviso pero no para la cita se devuelve igual, y quien lo mira
 * sabrá que ha pasado. De lo que ya ocurrió no hay nada que decir.
 */
export function proximoAvisoDe(
  apunte: ApunteConAviso,
  ahora: Date,
  ruta: RecordatorioPedido['ruta'] = 'Agenda',
): RecordatorioPedido | undefined {
  const { aviso, hora } = apunte;
  if (aviso === null) return undefined;
  const hoy = diaDe(ahora.toISOString());
  // De lo que cae cada día y avisa cuatro semanas antes, el que falta es el de dentro de
  // cuatro semanas.
  const veces = proximasVeces(serieDe(apunte), hoy, ANTELACION_MAXIMA_EN_DIAS + 2).filter(
    (dia) => !estaHecha({ apunte, dia }),
  );
  const cual =
    veces.find((dia) => suenaA(apunte, aviso, dia) > ahora) ??
    veces.find((dia) => hora === null || empiezaA(apunte, dia) > ahora);
  return cual === undefined ? undefined : pedidoDe({ apunte, ruta }, cual);
}

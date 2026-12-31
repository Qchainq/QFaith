// «Café con Marta mañana a las 5»: qué es, cuándo y con quién.
//
// Se entiende aquí, en el teléfono, con reglas escritas. Ni sale de él ni pasa por la IA:
// apuntar una cita no puede depender de tener conexión ni enseñarle a nadie con quién se
// queda. A cambio no lo entiende todo, y por eso lo entendido siempre se enseña antes de
// guardarlo y se puede cambiar.
import { mesDe, moverDia, moverMes } from '@shared/i18n/calendario';
import type { ClaseDeBloque, Prioridad, Repeticion } from '@shared/services/contenido/agenda';
import { aHora } from '@shared/services/notificaciones/programacion';

import type { Clase } from '../models/apunte';
import { diasEntre, porOrden, proximaVez } from '../models/repeticion';
import { taparCitas } from './frases/citas';
import {
  HUECO,
  type Franja,
  type Hallazgo,
  type HoraDicha,
  type Lengua,
  type Repite,
  type Temas,
} from './frases/comun';
import { EN } from './frases/en';
import { ES } from './frases/es';

const LENGUAS: Readonly<Record<string, Lengua>> = { es: ES, en: EN };

export interface CuandoSeEscribe {
  readonly idioma: string;
  readonly hoy: string;
  /** Los minutos que han pasado de hoy. */
  readonly ahora: number;
  /** El día que se está mirando, que es el que vale si no se dice otro. */
  readonly dia: string;
  /** Lo que se ha dicho a mano que es: manda sobre lo que parezca. */
  readonly elegida?: Clase | undefined;
  /** Y para qué se aparta el rato. */
  readonly bloque?: ClaseDeBloque | null | undefined;
  /** Lo que es si la frase no lo deja claro. */
  readonly siNoSeSabe?: Clase | undefined;
}

/** Lo que se ha entendido. Lo que no se ha dicho es `null`. */
export interface Entendido {
  readonly titulo: string;
  readonly clase: Clase | null;
  readonly fecha: string | null;
  readonly fechaFin: string | null;
  readonly hora: string | null;
  readonly horaFin: string | null;
  readonly personas: readonly string[];
  readonly repeticion: Repeticion | null;
  readonly aviso: number | null;
  readonly bloque: ClaseDeBloque | null;
  readonly prioridad: Prioridad | null;
  /** En minutos, los dos. */
  readonly traslado: number | null;
  readonly lleva: number | null;
  /** Todo lo escrito dice cuándo es, y nada qué: el título es la frase entera. */
  readonly sinTitulo: boolean;
}

const UN_DIA = 1440;
const MEDIO_DIA = 720;
const DIAS_DE_LA_SEMANA = 7;
/** Las horas del reloj, que da dos vueltas al día. */
const MEDIA_VUELTA = 12;
const AL_EMPEZAR_EL_DIA = 5;

/** Sin tildes ni mayúsculas, y del mismo largo. */
const aplanar = (frase: string): string =>
  [...frase]
    .map((letra) => {
      const [plana = letra] = letra.normalize('NFD').toLowerCase();
      return plana.length === letra.length ? plana : letra;
    })
    .join('');

export function entenderFrase(escrita: string, cuando: CuandoSeEscribe): Entendido {
  const frase = escrita.normalize('NFC');
  const lengua = LENGUAS[cuando.idioma.slice(0, 2)] ?? ES;
  const plana = aplanar(frase);
  const { clase, hallado, resto } = conLoSuyo(
    reconocer(taparCitas(plana), lengua, cuando.hoy),
    lengua,
    cuando,
  );

  const titulo = loQueQueda(frase, resto, lengua, hallado.esTarea === true);
  const personas = personasEn(frase, resto, lengua);
  const pistas = resto.replace(/\n+/g, ' ');

  // «En dos horas» ya es un día y una hora.
  const pronto =
    hallado.dentroDe === undefined ? null : cuando.ahora + Math.round(hallado.dentroDe);
  // «Sunday school every Wednesday» es los miércoles, y «every week», los domingos.
  const { cada, dias, orden } = hallado.repite ?? {};
  const diceOtroDia = dias !== undefined || orden !== undefined || cada === 'dia';
  const suDia = hallado.supuesta === true && diceOtroDia ? undefined : hallado.fecha;
  const dicha = pronto === null ? suDia : moverDia(cuando.hoy, Math.floor(pronto / UN_DIA));

  const repite =
    hallado.repite ??
    (hallado.conMes === true && lengua.anual.test(pistas.trimStart())
      ? { cada: 'ano' as const }
      : null);
  const seguido = seRepiteDentro(repite, hallado) ? undefined : hallado.fechaFin;
  const hasta = hallado.hasta ?? (seguido === undefined ? hallado.fechaFin : undefined) ?? null;
  let repeticion = repite === null ? null : aRepeticion(repite, hasta);

  const desde = primeraVez(dicha ?? cuando.dia, repite, repeticion);
  // Lo que se repite no es solo hoy: que ya hayan pasado las nueve no lo hace nocturno.
  const soloHoy = desde === cuando.hoy && repite === null;
  const horas =
    pronto === null
      ? lasHoras(
          { ...hallado, bloque: hallado.bloque ?? cuando.bloque ?? undefined },
          lengua,
          pistas,
          soloHoy ? cuando.ahora : null,
        )
      : { empieza: pronto % UN_DIA, acaba: null };

  // Sin nada que repetir, «hasta el 30» es cuándo acaba.
  let fechaFin = seguido ?? (repite === null ? hallado.hasta : undefined) ?? null;
  // «Durante 21 días», contando el primero.
  const seguidos = Math.round((hallado.dura ?? 0) / UN_DIA);
  const sinDia = dicha === undefined && repite === null && fechaFin === null && seguidos < 2;
  let fecha = sinDia ? null : desde;
  if (horas !== null && dicha === undefined && desde === cuando.hoy) {
    // «A las cinco», dicho a las seis, es mañana.
    if (horas.empieza % UN_DIA <= cuando.ahora && horas.empieza < UN_DIA) {
      fecha = primeraVez(moverDia(desde, 1), repite, repeticion);
    }
  }
  if (horas !== null && horas.empieza >= UN_DIA) {
    fecha = moverDia(fecha ?? desde, 1);
    repeticion = repeticion === null ? null : unDiaDespues(repeticion);
  }
  if (fecha !== null && seguidos >= 2) {
    const ultimo = moverDia(fecha, seguidos - 1);
    if (repeticion === null) fechaFin ??= ultimo;
    else repeticion = { ...repeticion, hasta: repeticion.hasta ?? ultimo };
  }

  return {
    titulo: titulo === '' ? frase.trim() : titulo,
    clase,
    fecha,
    fechaFin,
    hora: horas === null ? null : aHora(horas.empieza % UN_DIA),
    horaFin: horas === null || horas.acaba === null ? null : aHora(horas.acaba % UN_DIA),
    personas,
    repeticion,
    aviso: hallado.aviso ?? null,
    bloque: hallado.bloque ?? null,
    prioridad: hallado.prioridad ?? null,
    traslado: hallado.traslado ?? null,
    lleva: hallado.lleva ?? null,
    sinTitulo: titulo === '',
  };
}

/** Cuándo es ya se sabe. Ahora qué es, y lo que solo se dice de eso. */
function conLoSuyo(
  leido: Leido,
  lengua: Lengua,
  { hoy, elegida, siNoSeSabe = 'cita' }: CuandoSeEscribe,
): Leido & { readonly clase: Clase | null } {
  const clase = queEs(leido.hallado, leido.resto, lengua);
  if ((elegida ?? clase) !== 'tarea') {
    const deCita = pasar(leido, lengua.deCitas, hoy);
    if (deCita.hallado.bloque !== undefined) return { ...deCita, clase: 'cita' };
    if ((elegida ?? clase ?? siNoSeSabe) === 'cita') return { ...deCita, clase };
  }
  return { ...pasar(leido, lengua.deTareas, hoy), clase };
}

/** «Los martes del 5 al 30 de abril» son varios martes, y no uno que dura todo el mes. */
function seRepiteDentro(repite: Repite | null, { fecha, fechaFin }: Hallazgo): boolean {
  if (repite === null || fecha === undefined || fechaFin === undefined) return false;
  if (repite.cada === 'semana')
    return repite.dias !== undefined || diasEntre(fecha, fechaFin) >= DIAS_DE_LA_SEMANA;
  return repite.cada === 'dia';
}

/** «Los viernes a las 12 de la noche» es a las 00:00 de los sábados, y no solo la primera. */
const unDiaDespues = (repeticion: Repeticion): Repeticion => ({
  ...repeticion,
  dias: repeticion.dias.map((dia) => (dia % 7) + 1).sort(),
  hasta: repeticion.hasta === null ? null : moverDia(repeticion.hasta, 1),
});

/** ¿Es la medianoche con que acaba el día del que se habla? */
const esLaMedianoche = ({ empieza, franja }: Hallazgo): boolean =>
  empieza !== undefined &&
  (empieza.hora === 24 || (empieza.hora === 12 && (empieza.franja ?? franja) === 'noche'));

/** Lo que se sabe, y lo que queda de la frase por entender. */
interface Leido {
  readonly hallado: Hallazgo;
  readonly resto: string;
}

/** Pasa los temas uno a uno. Lo que uno reconoce ya no lo ve el siguiente. */
function pasar(
  leido: Leido,
  temas: Temas,
  hoy: string,
  alHallar?: (nuevo: readonly string[], desde: number, hasta: number) => void,
): Leido {
  let { hallado, resto } = leido;
  for (const tema of temas) {
    buscar: for (const { patron, leer } of tema) {
      for (const encontrado of resto.matchAll(patron)) {
        const [entero, ...grupos] = encontrado;
        const fin = encontrado.index + entero.length;
        const dicho = leer({
          grupos: grupos.map((grupo: string | undefined) => grupo ?? ''),
          entero,
          antes: resto.slice(0, encontrado.index),
          despues: resto.slice(fin),
          hoy,
          hallado,
        });
        if (dicho === null) continue;
        const { seQueda = false, ...loDicho } = dicho;
        // Lo que ya se sabía no se cambia, y lo que no aporta nada se queda en el título.
        const nuevo = Object.keys(loDicho).filter((clave) => !(clave in hallado));
        if (nuevo.length === 0 && Object.keys(loDicho).length > 0) continue;
        alHallar?.(nuevo, encontrado.index, fin);
        hallado = { ...loDicho, ...hallado };
        if (!seQueda)
          resto = resto.slice(0, encontrado.index) + HUECO.repeat(entero.length) + resto.slice(fin);
        break buscar;
      }
    }
  }
  return { hallado, resto };
}

function reconocer(plana: string, lengua: Lengua, hoy: string): Leido {
  let laHora: readonly [desde: number, hasta: number] = [0, 0];
  const { hallado, resto } = pasar(
    { hallado: {}, resto: plana },
    lengua.temas,
    hoy,
    (nuevo, desde, hasta) => {
      if (nuevo.includes('empieza')) laHora = [desde, hasta];
    },
  );
  if (hallado.repite?.orden === undefined || !esLaMedianoche(hallado)) return { hallado, resto };

  // La noche del primer viernes acaba en un sábado que no siempre es el primero: eso no se
  // puede guardar. La hora se queda escrita, que es mejor que ponerla en otro día.
  const { empieza: _, acaba: __, franja: ___, ...sinHora } = hallado;
  const [desde, hasta] = laHora;
  return {
    hallado: sinHora,
    resto: resto.slice(0, desde) + plana.slice(desde, hasta) + resto.slice(hasta),
  };
}

/** La frase sin lo entendido, y sin lo que se quedaría colgando a su lado. */
function loQueQueda(
  frase: string,
  resto: string,
  { colgante, alEmpezar }: Lengua,
  esEncargo: boolean,
): string {
  const trozos: string[] = [];
  let trozo = '';
  for (let i = 0; i < frase.length; i += 1) {
    if (resto[i] !== HUECO) trozo += frase[i];
    else if (resto[i - 1] !== HUECO) {
      trozos.push(trozo);
      trozo = '';
    }
  }
  const limpios = trozos.map((uno) => {
    // Solo los que tienen un hueco detrás: «¿Quién va a?» se escribe así.
    let limpio = sinBordes(uno);
    while (colgante.test(limpio)) limpio = sinBordes(limpio.replace(colgante, ''));
    return limpio;
  });
  const titulo = [...limpios, sinBordes(trozo)]
    .filter((uno) => uno !== '')
    .join(' ')
    .replace(/\s+/g, ' ')
    .replace(esEncargo ? alEmpezar : /^ /, '');
  return titulo.charAt(0).toLocaleUpperCase() + titulo.slice(1);
}

const sinBordes = (texto: string): string => texto.replace(/^[\s,;:.–—-]+|[\s,;:–—-]+$/g, '');

function personasEn(frase: string, resto: string, lengua: Lengua): readonly string[] {
  const aLaVista = frase
    .split('')
    .map((letra, i) => (resto[i] === HUECO ? HUECO : letra))
    .join('');
  const nombres = lengua.conQuien.exec(aLaVista)?.[1];
  return nombres === undefined ? [] : [...new Set(nombres.split(lengua.entreNombres))];
}

function queEs(hallado: Hallazgo, resto: string, lengua: Lengua): Clase | null {
  if (hallado.esTarea === true) return 'tarea';
  // Lo que acaba, dura: se está en ello.
  if (hallado.acaba !== undefined || hallado.dura !== undefined) return 'cita';
  const loQueSeDice = resto.replace(/\n+/g, ' ').replace(lengua.deEntrada, '');
  const primera = /[a-z]+/.exec(loQueSeDice)?.[0] ?? '';
  if (lengua.seHace(primera)) return 'tarea';
  return hallado.empieza === undefined && hallado.dentroDe === undefined ? null : 'cita';
}

const aRepeticion = (
  { cada, intervalo = 1, dias = [], orden }: Repite,
  hasta: string | null,
): Repeticion => ({ cada, intervalo, dias: [...dias], orden: orden?.cual ?? null, hasta });

/** El primer día en que cae, de uno en adelante. */
function primeraVez(desde: string, repite: Repite | null, repeticion: Repeticion | null): string {
  if (repite === null || repeticion === null) return desde;
  if (repite.orden !== undefined) {
    const { dia, cual } = repite.orden;
    const deEste = porOrden(mesDe(desde), dia, cual);
    return deEste >= desde ? deEste : porOrden(moverMes(mesDe(desde), 1), dia, cual);
  }
  const seguida = { ...repeticion, intervalo: 1, hasta: null };
  return proximaVez({ fecha: desde, repeticion: seguida, saltadas: [] }, desde) ?? desde;
}

/** A qué hora se supone que es, si solo se ha dicho qué parte del día. */
const POR_FRANJA: Readonly<Partial<Record<Franja, number>>> = {
  madrugada: 5 * 60,
  manana: 9 * 60,
  tarde: 16 * 60,
  noche: 20 * 60,
};

/** De las dos horas que puede ser, la que dice la parte del día. Más de un día es medianoche. */
function conFranja(hora: number, franja: Franja): number {
  switch (franja) {
    case 'am':
    case 'madrugada':
      return hora % 12;
    case 'pm':
      return (hora % 12) + 12;
    case 'manana':
      return hora;
    case 'mediodia':
    case 'tarde':
      return hora === 12 ? 12 : (hora % 12) + 12;
    case 'noche':
      if (hora === 12) return 24;
      return hora <= 4 ? hora : (hora % 12) + 12;
  }
}

/** En minutos desde que empieza el día. `ahora` solo si es para hoy. */
function lasHoras(
  {
    empieza,
    acaba,
    dura,
    franja,
    bloque,
  }: Omit<Hallazgo, 'bloque'> & { readonly bloque: ClaseDeBloque | undefined },
  { deManana, deTarde, deNoche, esAlEmpezarElDia }: Lengua,
  pistas: string,
  ahora: number | null,
): { readonly empieza: number; readonly acaba: number | null } | null {
  if (empieza === undefined) {
    const supuesta = franja === undefined ? undefined : POR_FRANJA[franja];
    return supuesta === undefined ? null : { empieza: supuesta, acaba: null };
  }
  const enMinutos = (dicha: HoraDicha, hora: number): number => hora * 60 + dicha.minuto;

  const fin =
    acaba === undefined
      ? null
      : acaba.exacta || acaba.franja === null
        ? null
        : enMinutos(acaba, conFranja(acaba.hora, acaba.franja));

  const inicio = ((): number => {
    if (empieza.exacta) return enMinutos(empieza, empieza.hora);
    const suya = empieza.franja ?? franja;
    if (suya !== undefined && suya !== null)
      return enMinutos(empieza, conFranja(empieza.hora, suya));
    if (acaba !== undefined && acaba.franja !== null && fin !== null) {
      // «De 5 a 7 de la tarde»: la tarde es de las dos. «De 11 a 1 de la tarde», no.
      const comoElFin = enMinutos(empieza, conFranja(empieza.hora, acaba.franja));
      if (comoElFin < fin) return comoElFin;
      // «De 7 a 4 de la madrugada» son nueve horas, y no veintiuna.
      const deDia = enMinutos(empieza, empieza.hora);
      return empieza.hora < 12 && deDia >= fin ? deDia + MEDIO_DIA : deDia;
    }
    if (empieza.hora === 12) return enMinutos(empieza, 12);
    const temprano = enMinutos(empieza, empieza.hora);
    // «De 7 a 15 h» es por la mañana: por la tarde acabaría antes de empezar.
    if (acaba?.exacta === true) {
      const sale = enMinutos(acaba, acaba.hora % 24);
      if (temprano < sale && sale <= temprano + MEDIO_DIA) return temprano;
    }
    const esDeTarde = deTarde.test(pistas);
    // «Trabajo de 7 a 4»: por la tarde se pasaría de la medianoche, y nadie ha dicho que sea de
    // noche.
    const sePasaria =
      acaba?.exacta === false && enMinutos(acaba, acaba.hora % MEDIA_VUELTA) <= temprano;
    if (sePasaria && !esDeTarde && !deNoche.test(pistas)) return temprano;
    // Un desayuno a las ocho, escrito a las diez, es el de mañana y no a las ocho de la tarde.
    if (!esDeTarde && esAlEmpezarElDia(pistas, empieza.hora)) return temprano;
    // Quien se aparta un rato para orar a las seis y media lo hace antes de empezar el día.
    const antesDeTodo = bloque === 'oracion' && empieza.hora >= AL_EMPEZAR_EL_DIA;
    const [una, otra] =
      !esDeTarde && (antesDeTodo || deManana.test(pistas) || empieza.hora >= 8)
        ? [temprano, temprano + MEDIO_DIA]
        : [temprano + MEDIO_DIA, temprano];
    return ahora !== null && una <= ahora && otra > ahora ? otra : una;
  })();

  if (acaba === undefined) {
    return {
      empieza: inicio,
      acaba: dura === undefined || dura >= UN_DIA ? null : inicio + Math.round(dura),
    };
  }
  if (fin !== null) return { empieza: inicio, acaba: fin };
  // Sin decir de cuál se habla, la primera que venga después.
  const saltos = acaba.exacta ? [0, UN_DIA] : [0, MEDIO_DIA, UN_DIA, UN_DIA + MEDIO_DIA];
  const cruda = enMinutos(acaba, acaba.hora % 24);
  return {
    empieza: inicio,
    acaba: saltos.map((salto) => cruda + salto).find((uno) => uno > inicio) ?? null,
  };
}

/** Los minutos que han pasado del día. */
export const minutosDe = (fecha: Date): number => fecha.getHours() * 60 + fecha.getMinutes();

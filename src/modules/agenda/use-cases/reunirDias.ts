// Qué hay cada día, de todos los sitios donde se apuntan cosas con fecha.
//
// Nada se copia a la agenda: un hábito sigue siendo un hábito y se cambia en Hábitos. Aquí
// solo se mira qué día cae cada cosa y se pone junto.
//
// **Lo que ya pasó no señala a nadie.** De los días anteriores se enseña lo que hubo y lo
// que se hizo; no los hábitos que no se marcaron, ni lo que tocaba leer, ni las oraciones que
// tocaban (invariante 12). Una tarea sin hacer sí sigue en su día, porque ahí la puso alguien y ahí
// la buscará.
import type { Finanzas } from '@modules/finanzas/models/finanzas';
import type { Libro } from '@modules/finanzas/use-cases/libro';
import { vecesEntre, type Vez } from '@modules/finanzas/use-cases/pagos';
import type { Habito } from '@modules/habitos/models/habito';
import { habitosDeHoy } from '@modules/habitos/use-cases/habitosDeHoy';
import type { Evento } from '@modules/iglesia/models/iglesia';
import { repeticionDeHabito } from '@modules/notificaciones/use-cases/recordatoriosDeHabitos';
import type { Peticion } from '@modules/oracion/models/peticion';
import { claveDeDia, diaDeClave } from '@modules/planes/models/plan';
import {
  lecturasParaElDia,
  type LecturaParaElDia,
  type PlanConRecorrido,
} from '@modules/planes/use-cases/recorrido';
import type { Persona } from '@modules/personas/models/persona';
import { claveDePaso } from '@modules/predicaciones/models/clave';
import type { Predicacion } from '@modules/predicaciones/models/predicacion';
import { pasosConDia } from '@modules/predicaciones/use-cases/taller';
import type { AccionSermon } from '@modules/sermones/models/sermon';
import { diaDeLaSemanaDe, moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import { horaDe } from '@shared/i18n/horas';

import { acabaEl, diasDeMas, estaHecha, seRepite, serieDe, type Apunte } from '../models/apunte';
import { claveDeFormulario } from '../models/clave';
import type { Encuentro } from '../models/encuentro';
import { claveDe, type Origen, type Renglon } from '../models/renglon';
import { diasEnQueCae, diasEntre, proximaVez, serieDelCumple } from '../models/repeticion';
import { crearDondeEsta, enSuSitio, porTratarDeCadaVez } from './encuentros';
import { crearLoQueEspera, type LoQueEspera } from './organizar/esperas';

export interface LoQueHay {
  readonly apuntes: readonly Apunte[];
  readonly habitos?: readonly Habito[];
  /** De cada hábito, los días que se ha hecho. Del que falte no se sabe todavía. */
  readonly cumplidos?: ReadonlyMap<string, readonly string[]>;
  /** Los planes de lectura, con lo que se leyó y lo que toca. */
  readonly planes?: readonly PlanConRecorrido[];
  readonly peticiones?: readonly Peticion[];
  readonly acciones?: readonly AccionSermon[];
  readonly eventos?: readonly Evento[];
  readonly personas?: readonly Pick<Persona, 'id' | 'nombre' | 'cumple'>[];
  readonly predicaciones?: readonly Predicacion[];
  /** Lo que se quiere hablar en las citas. */
  readonly encuentros?: readonly Encuentro[];
  readonly pagos?: LoQueSePaga;
}

export interface LoQueSePaga {
  readonly finanzas: Finanzas;
  readonly libro: Libro;
  /** Quien le puso llave a sus finanzas no quiere leer aquí a quién le debe. */
  readonly comoSeLlama: (vez: Vez) => string;
}

export interface Entre {
  readonly desde: string;
  readonly hasta: string;
  readonly hoy: string;
}

/** Lo que cae cada día, en orden. Un día sin nada no está. */
export function reunirDias(hay: LoQueHay, entre: Entre): ReadonlyMap<string, readonly Renglon[]> {
  const dias = new Map<string, Renglon[]>();
  const poner = (dia: string, renglon: Renglon): void => {
    if (dia < entre.desde || dia > entre.hasta) return;
    const suyos = dias.get(dia);
    if (suyos === undefined) dias.set(dia, [renglon]);
    else suyos.push(renglon);
  };

  const porTratar = porTratarDeCadaVez(
    enSuSitio(hay.encuentros ?? [], crearDondeEsta(hay.apuntes)),
  );
  const loQueEspera = crearLoQueEspera(hay.apuntes);
  for (const apunte of hay.apuntes) {
    // Lo que tiene otra persona no es del día de quien lo encargó: está aparte, en las tareas.
    if (apunte.encargadaA === '') ponerApunte(apunte, entre, { porTratar, loQueEspera }, poner);
  }
  for (const evento of hay.eventos ?? []) ponerEvento(evento, poner);
  for (const accion of hay.acciones ?? []) {
    if (accion.fechaLimite !== null) poner(accion.fechaLimite, deAccion(accion));
  }
  for (const predicacion of hay.predicaciones ?? []) {
    if (predicacion.fecha !== null) poner(predicacion.fecha, dePredicacion(predicacion));
    for (const renglon of dePasos(predicacion, entre.hoy)) poner(renglon.dia, renglon);
  }
  for (const persona of hay.personas ?? []) {
    if (persona.cumple === null) continue;
    for (const dia of diasEnQueCae(serieDelCumple(persona.cumple), entre.desde, entre.hasta)) {
      poner(dia, deCumple(persona, dia));
    }
  }
  if (hay.pagos !== undefined) {
    const { finanzas, libro, comoSeLlama } = hay.pagos;
    for (const vez of vecesEntre(finanzas, libro, entre)) {
      // Lo que entra no se paga, y la vez que se saltó no hay que pagarla.
      if (vez.compromiso.de === 'ingreso' || vez.estado === 'saltada') continue;
      poner(vez.dia, dePago(vez, comoSeLlama(vez)));
    }
  }
  const planes = hay.planes ?? [];
  if (planes.length > 0) {
    const deCadaDia = new Set(
      planes.flatMap(({ inscripcion: { id, dias: suyos } }) =>
        suyos.length === DIAS_DE_LA_SEMANA ? [id] : [],
      ),
    );
    for (let dia = entre.desde; dia <= entre.hasta; dia = moverDia(dia, 1)) {
      for (const lectura of lecturasParaElDia(planes, dia)) {
        poner(dia, {
          ...deLectura(lectura, dia, entre.hoy),
          deCadaDia: deCadaDia.has(lectura.inscripcionId),
        });
      }
    }
  }
  const habitos = hay.habitos ?? [];
  const peticiones = hay.peticiones ?? [];
  // Uno en pausa no toca hoy ni después, pero los días que se hizo siguen siendo suyos.
  const comoFueron = habitos.map((habito) => ({ ...habito, activo: true }));
  if (habitos.length > 0 || peticiones.length > 0) {
    for (let dia = entre.desde; dia <= entre.hasta; dia = moverDia(dia, 1)) {
      for (const habito of habitosDeHoy(dia < entre.hoy ? comoFueron : habitos, dia)) {
        const hechos = hay.cumplidos?.get(habito.id);
        // Hasta saber si ya está hecho no se enseña: marcarlo entonces lo desmarcaría.
        if (hechos === undefined) continue;
        const hecho = hechos.includes(dia);
        if (dia < entre.hoy && !hecho) continue;
        // Lo de mañana todavía no se puede marcar.
        poner(dia, deHabito(habito, dia, dia > entre.hoy ? null : hecho));
      }
      for (const peticion of peticiones) {
        if (dia >= entre.hoy && avisaEse(peticion, dia)) poner(dia, dePeticion(peticion, dia));
      }
    }
  }

  for (const suyos of dias.values()) suyos.sort(porHora);
  return dias;
}

export interface Tareas {
  /** Las que se quedaron sin hacer su día. Siguen estando, sin más. */
  readonly deAntes: readonly Renglon[];
  readonly paraHoy: readonly Renglon[];
  readonly masAdelante: readonly Renglon[];
  readonly sinDia: readonly Renglon[];
  /** Las que tiene otra persona. Aparte: no son cosas que hacer, son cosas que esperar. */
  readonly encargadas: readonly Renglon[];
  /** Con la última primero. */
  readonly hechas: readonly Renglon[];
}

/** Todo lo que hay por hacer. De lo que se repite, solo la próxima vez. */
export function reunirTareas(
  { apuntes, acciones = [], predicaciones = [] }: LoQueHay,
  hoy: string,
): Tareas {
  const hechas: { readonly cuando: string; readonly renglon: Renglon }[] = [];
  const porHacer: Renglon[] = [];
  const loQueEspera = crearLoQueEspera(apuntes);

  for (const apunte of apuntes) {
    if (apunte.clase !== 'tarea') continue;
    if (!seRepite(apunte)) {
      const renglon = deApunte(apunte, apunte.fecha ?? '', loQueEspera);
      if (apunte.completadaEn === null) porHacer.push(renglon);
      else hechas.push({ cuando: apunte.completadaEn, renglon });
      continue;
    }
    const saltadas = [...apunte.saltadas, ...apunte.hechas];
    const dia = proximaVez({ ...serieDe(apunte), saltadas }, hoy);
    if (dia !== null) porHacer.push(deApunte(apunte, dia, loQueEspera));
  }
  for (const accion of acciones) {
    if (accion.completadaEn === null) porHacer.push(deAccion(accion));
    else hechas.push({ cuando: accion.completadaEn, renglon: deAccion(accion) });
  }

  for (const predicacion of predicaciones) {
    for (const renglon of dePasos(predicacion, hoy)) {
      if (renglon.hecho !== true) porHacer.push(renglon);
      // Los de hoy se quedan a la vista para poder corregirlos. Cuándo se marcó no se guarda.
      else if (renglon.dia === hoy) hechas.push({ cuando: predicacion.actualizadoEn, renglon });
    }
  }

  const todas = porHacer.sort((a, b) => a.dia.localeCompare(b.dia) || porHora(a, b));
  const enOrden = todas.filter(({ encargadaA }) => encargadaA === '');
  return {
    deAntes: enOrden.filter(({ dia }) => dia !== '' && dia < hoy),
    paraHoy: enOrden.filter(({ dia }) => dia === hoy),
    masAdelante: enOrden.filter(({ dia }) => dia > hoy),
    sinDia: enOrden.filter(({ dia }) => dia === ''),
    encargadas: todas.filter(({ encargadaA }) => encargadaA !== ''),
    hechas: hechas.sort((a, b) => b.cuando.localeCompare(a.cuando)).map(({ renglon }) => renglon),
  };
}

/** Lo próximo que tiene hora de aquí a que acabe el día. A lo cancelado ya no se va. */
export function loSiguiente(deHoy: readonly Renglon[], ahora: string): Renglon | null {
  const conHora = deHoy.filter(
    ({ hora, hecho, cancelado }) => hora !== null && hecho !== true && cancelado !== true,
  );
  return conHora.find(({ hora }) => (hora ?? '') >= ahora) ?? null;
}

const HORAS_DEL_DIA = 24;
const DIAS_DE_LA_SEMANA = 7;

/** Lo que sin hora es de todo el día. Lo demás, sin hora, es que da igual cuándo. */
const TODO_EL_DIA: ReadonlySet<Origen> = new Set([
  'cita',
  'iglesia',
  'cumple',
  'predicacion',
  'ensenanza',
  'pago',
]);

/** Lo que es todo el día, antes. Lo que está por hacer sin hora, después. */
const turno = ({ hora, de }: Renglon): string =>
  hora ?? (TODO_EL_DIA.has(de) ? '' : `${HORAS_DEL_DIA}`);

const porHora = (uno: Renglon, otro: Renglon): number =>
  turno(uno).localeCompare(turno(otro)) ||
  comoSeLlama(uno).localeCompare(comoSeLlama(otro)) ||
  (uno.de === 'lectura' && otro.de === 'lectura' ? porLectura(uno.id, otro.id) : 0) ||
  claveDe(uno).localeCompare(claveDe(otro));

/**
 * Quien lee varias seguidas de un plan las ve juntas y como vienen en él: por su nombre, Judas
 * iría antes que Rut.
 */
const comoSeLlama = ({ de, titulo, deQue }: Renglon): string =>
  de === 'lectura' && deQue !== undefined ? deQue : titulo;

const porLectura = (una: string, otra: string): number => {
  const [esta, aquella] = [diaDeClave(una), diaDeClave(otra)];
  return esta.inscripcionId.localeCompare(aquella.inscripcionId) || esta.numero - aquella.numero;
};

type Poner = (dia: string, renglon: Renglon) => void;

/** Pone algo en cada uno de sus días. A media mañana no se vuelve a empezar. */
function ponerSeguidos(renglon: Renglon, mas: number, poner: Poner): void {
  if (mas === 0) {
    poner(renglon.dia, renglon);
    return;
  }
  for (let cual = 0; cual <= mas; cual += 1) {
    poner(moverDia(renglon.dia, cual), {
      ...renglon,
      hora: cual === 0 ? renglon.hora : null,
      horaFin: cual === mas ? renglon.horaFin : null,
      tramo: { cual: cual + 1, de: mas + 1 },
    });
  }
}

/** De diez de la noche a dos de la mañana es una noche, y no cosa de dos días. */
const esUnaNoche = (mas: number, hora: string | null, horaFin: string | null): boolean =>
  mas === 1 && hora !== null && horaFin !== null && horaFin < hora;

function ponerApunte(
  apunte: Apunte,
  { desde, hasta, hoy }: Entre,
  {
    porTratar,
    loQueEspera,
  }: { readonly porTratar: ReadonlyMap<string, number>; readonly loQueEspera: LoQueEspera },
  poner: Poner,
): void {
  const mas = diasDeMas(apunte);
  const seguidos = esUnaNoche(mas, apunte.hora, apunte.horaFin) ? 0 : mas;
  // Lo que empezó antes puede seguir hoy.
  for (const dia of diasEnQueCae(serieDe(apunte), moverDia(desde, -seguidos), hasta)) {
    // De la que ya pasó no se dice lo que faltó.
    const quedan =
      acabaEl({ apunte, dia }) < hoy
        ? 0
        : (porTratar.get(claveDeFormulario({ id: apunte.id, dia })) ?? 0);
    ponerSeguidos(
      { ...deApunte(apunte, dia, loQueEspera), ...(quedan === 0 ? {} : { porTratar: quedan }) },
      seguidos,
      poner,
    );
  }
}

/** Lo que casi nadie tiene: cada cosa dice solo lo suyo. */
const SIN_MAS = {
  hora: null,
  horaFin: null,
  lugar: '',
  encargadaA: '',
  hecho: null,
  tramo: null,
  deCadaDia: false,
} as const satisfies Partial<Renglon>;

const deApunte = (apunte: Apunte, dia: string, loQueEspera: LoQueEspera): Renglon => ({
  ...SIN_MAS,
  de: apunte.clase,
  id: apunte.id,
  dia,
  titulo: apunte.titulo,
  hora: apunte.hora,
  horaFin: apunte.horaFin,
  lugar: apunte.lugar,
  encargadaA: apunte.encargadaA,
  hecho: apunte.clase === 'tarea' ? estaHecha({ apunte, dia }) : null,
  deCadaDia: apunte.repeticion?.cada === 'dia' && apunte.repeticion.intervalo === 1,
  ...loOrganizado(apunte, loQueEspera),
});

/** Solo lo que se haya dicho: lo demás no está. */
function loOrganizado(
  apunte: Apunte,
  loQueEspera: LoQueEspera,
): Pick<Renglon, 'ambito' | 'prioridad' | 'bloque' | 'traslado' | 'lleva' | 'espera'> {
  const { ambito, prioridad, bloque, traslado, lleva } = apunte;
  const espera = loQueEspera(apunte)[0]?.titulo;
  return {
    ...(ambito === null ? {} : { ambito }),
    ...(prioridad === null ? {} : { prioridad }),
    ...(bloque === null ? {} : { bloque }),
    ...(traslado === null ? {} : { traslado }),
    ...(lleva === null ? {} : { lleva }),
    ...(espera === undefined ? {} : { espera }),
  };
}

const deHabito = (habito: Habito, dia: string, hecho: boolean | null): Renglon => ({
  ...SIN_MAS,
  de: 'habito',
  id: habito.id,
  dia,
  titulo: habito.titulo,
  hora: habito.recordatorioActivo ? habito.horaRecordatorio : null,
  hecho,
  deCadaDia: repeticionDeHabito(habito).tipo === 'diaria',
});

/** Como en los hábitos, lo de mañana todavía no se marca: para adelantarse está el plan. */
const deLectura = (
  { inscripcionId, numero, plan, lectura, leida, hora }: LecturaParaElDia,
  dia: string,
  hoy: string,
): Renglon => ({
  ...SIN_MAS,
  de: 'lectura',
  id: claveDeDia(inscripcionId, numero),
  dia,
  titulo: lectura.titulo,
  hora,
  hecho: dia > hoy ? null : leida,
  deQue: plan.titulo,
  ...(plan.guia === undefined ? {} : { guiada: plan.guia.minutos }),
});

/** ¿Pidió que se le recordara ese día? */
function avisaEse({ aviso, estado, creadaEn }: Peticion, dia: string): boolean {
  if (aviso === null || estado !== 'active' || dia < diaDe(creadaEn)) return false;
  if (aviso.fecha !== null) return aviso.fecha === dia;
  return aviso.dias.length === 0 || aviso.dias.includes(diaDeLaSemanaDe(dia));
}

const esDeCadaDia = (aviso: Peticion['aviso']): boolean =>
  aviso !== null &&
  aviso.fecha === null &&
  (aviso.dias.length === 0 || aviso.dias.length === DIAS_DE_LA_SEMANA);

const dePeticion = (peticion: Peticion, dia: string): Renglon => ({
  ...SIN_MAS,
  de: 'oracion',
  id: peticion.id,
  dia,
  titulo: peticion.titulo,
  hora: peticion.aviso?.hora ?? null,
  deCadaDia: esDeCadaDia(peticion.aviso),
});

const deAccion = (accion: AccionSermon): Renglon => ({
  ...SIN_MAS,
  de: 'sermon',
  id: accion.id,
  dia: accion.fechaLimite ?? '',
  titulo: accion.texto,
  hecho: accion.completadaEn !== null,
});

export const dePredicacion = (predicacion: Predicacion): Renglon => ({
  ...SIN_MAS,
  de: predicacion.clase,
  id: predicacion.id,
  dia: predicacion.fecha ?? '',
  titulo: predicacion.titulo,
  hora: predicacion.hora,
  lugar: predicacion.lugar,
});

/**
 * Los pasos que tienen día. De los que se quedaron sin hacer no se dice nada, ni tampoco
 * cuando ya se dio: la predicación se preparó como se preparó.
 */
const dePasos = (predicacion: Predicacion, hoy: string): readonly Renglon[] =>
  pasosConDia(predicacion).flatMap(({ id, texto, hecho, dia }) =>
    dia === null ||
    (!hecho && (dia < hoy || (predicacion.fecha !== null && predicacion.fecha < hoy)))
      ? []
      : [
          {
            ...SIN_MAS,
            de: 'paso',
            id: claveDePaso(predicacion.id, id),
            dia,
            titulo: texto,
            hecho,
            deQue: predicacion.titulo,
          },
        ],
  );

const deCumple = ({ id, nombre }: Pick<Persona, 'id' | 'nombre'>, dia: string): Renglon => ({
  ...SIN_MAS,
  de: 'cumple',
  id,
  dia,
  titulo: nombre,
});

const dePago = ({ compromiso, dia, estado }: Vez, titulo: string): Renglon => ({
  ...SIN_MAS,
  de: 'pago',
  id: compromiso.id,
  dia,
  titulo,
  pagado: estado === 'pagada',
});

function ponerEvento(evento: Evento, poner: Poner): void {
  const dia = diaDe(evento.comienzaEn);
  const hora = horaDe(evento.comienzaEn);
  const horaFin = evento.terminaEn === null ? null : horaDe(evento.terminaEn);
  const cruza =
    evento.terminaEn === null ? 0 : Math.max(0, diasEntre(dia, diaDe(evento.terminaEn)));
  // Lo que acaba a las doce de la noche no llega a estar en el día que empieza entonces.
  const mas = cruza > 0 && horaFin === '00:00' ? cruza - 1 : cruza;
  ponerSeguidos(
    {
      ...SIN_MAS,
      de: 'iglesia',
      id: evento.id,
      dia,
      titulo: evento.titulo,
      hora,
      horaFin: horaFin === hora && mas === 0 ? null : horaFin,
      lugar: evento.lugar ?? '',
      ...(evento.estado === 'cancelled' ? { cancelado: true as const } : {}),
    },
    esUnaNoche(cruza, hora, horaFin) ? 0 : mas,
    poner,
  );
}

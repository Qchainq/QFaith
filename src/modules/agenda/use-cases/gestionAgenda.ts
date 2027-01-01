// Apuntar, cambiar, marcar y quitar.
//
// Cambiar algo que se repite pregunta a cuántas veces afecta, y hay dos respuestas: a esta,
// o a esta y las que vienen. **Nunca a las que ya pasaron:** la reunión de octubre fue a
// las siete aunque desde enero sea a las ocho. Desde un día pasado, las que vienen son las
// de hoy en adelante: las que hubo en medio se quedan como fueron.
//
// Lo nuevo se guarda antes de recortar lo de antes. Si algo falla en medio queda repetido,
// que se ve y se quita; al revés, se habría perdido.
import { moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import { ErrorApp } from '@shared/errores/erroresApp';

import {
  diasDeMas,
  loDeOrganizar,
  LARGO_DE_LAS_NOTAS,
  LARGO_DEL_LUGAR,
  LARGO_DE_UN_NOMBRE,
  LARGO_DEL_TITULO,
  MAXIMO_DE_PERSONAS,
  seRepite,
  serieDe,
  type Apunte,
  type BorradorApunte,
  type ContenidoApunte,
  type LoDeOrganizar,
} from '../models/apunte';
import { caeEn, diasEnQueCae, diasEntre, proximaVez, type Serie } from '../models/repeticion';
import type { RepositorioAgenda } from '../repositories/repositorioAgenda';
import { deDondeViene, type VezCambiada } from './mudanzas';

export const ALCANCES = ['soloEste', 'siguientes'] as const;
export type Alcance = (typeof ALCANCES)[number];

/** Cuál, y de los que se repiten, qué vez. */
export interface CualApunte {
  readonly id: string;
  readonly dia: string;
}

/** ¿Es de «este y los siguientes»? Lo que pasó entre ese día y hoy, no. */
export const esDeLosSiguientes = (uno: string, dia: string, hoy: string): boolean =>
  uno === dia || (uno > dia && uno >= hoy);

/** Los días en que cayó entre uno y hoy, sin contar ninguno de los dos. */
const entreEseYHoy = (serie: Serie, dia: string, hoy: string): readonly string[] =>
  diasEnQueCae(serie, moverDia(dia, 1), moverDia(hoy, -1));

function noVale(falta: string): never {
  throw new ErrorApp({
    codigo: 'APUNTE_INVALIDO',
    categoria: 'validacion',
    claveMensaje: `agenda.errores.${falta}`,
    puedeReintentarse: false,
  });
}

/** Lo de organizarse que le toca a cada clase: a una cita se va, y una tarea se hace. */
function loDeOrganizarDe(borrador: BorradorApunte): LoDeOrganizar {
  const { ambito, prioridad, bloque, traslado, lleva, esperaA, preparaA } = loDeOrganizar(borrador);
  const esTarea = borrador.clase === 'tarea';
  const conHora = borrador.fecha !== null && borrador.hora !== null;
  return {
    ambito,
    // Lo normal es no decir nada.
    prioridad: esTarea && prioridad !== 'normal' ? prioridad : null,
    lleva: esTarea ? lleva : null,
    esperaA: esTarea ? [...new Set(esperaA)].filter((id) => id !== borrador.id) : [],
    bloque: esTarea ? null : bloque,
    // Sin hora a la que llegar no hay de qué salir antes.
    traslado: esTarea || !conHora ? null : traslado,
    preparaA: esTarea || bloque === null ? '' : preparaA,
  };
}

/** Lo escrito, comprobado y con lo que se sobrentiende ya puesto. Lanza si no vale. */
export function prepararApunte(
  borrador: BorradorApunte,
): Omit<ContenidoApunte, 'saltadas' | 'hechas'> {
  const { clase, hora } = borrador;
  const titulo = borrador.titulo.trim();
  if (titulo === '') noVale('sinTitulo');
  if (titulo.length > LARGO_DEL_TITULO) noVale('tituloLargo');
  const lugar = borrador.lugar.trim();
  if (lugar.length > LARGO_DEL_LUGAR) noVale('lugarLargo');
  const notas = borrador.notas.trim();
  if (notas.length > LARGO_DE_LAS_NOTAS) noVale('notasLargas');
  // A una cita se va: no se encarga.
  const encargadaA = clase === 'tarea' ? borrador.encargadaA.trim() : '';
  const personas = [
    ...new Set(borrador.personas.map((persona) => persona.trim()).filter((uno) => uno !== '')),
  ];
  // Al leerlo, un nombre de más o uno demasiado largo dejaría la lista vacía.
  if (personas.length > MAXIMO_DE_PERSONAS) noVale('muchasPersonas');
  if ([...personas, encargadaA].some((uno) => uno.length > LARGO_DE_UN_NOMBRE)) {
    noVale('nombreLargo');
  }
  const escrito = {
    clase,
    titulo,
    lugar,
    notas,
    acuerdoDe: borrador.acuerdoDe,
    ...(clase === 'tarea' && borrador.accionDe !== undefined
      ? { accionDe: borrador.accionDe }
      : {}),
    encargadaA,
    personas,
    ...loDeOrganizarDe(borrador),
  };

  if (borrador.fecha === null) {
    if (clase === 'cita') noVale('sinDia');
    // Sin día no hay nada de lo demás: ni a qué hora, ni de qué avisar.
    return {
      ...escrito,
      fecha: null,
      hora: null,
      fechaFin: null,
      horaFin: null,
      aviso: null,
      repeticion: null,
    };
  }

  const repeticion = borrador.repeticion;
  if (repeticion !== null && repeticion.hasta !== null && repeticion.hasta < borrador.fecha) {
    noVale('repiteAntes');
  }
  // «Cada martes», apuntado un lunes, empieza el martes. Y si es uno sí y otro no, también
  // este: por eso se busca como si fuera cada semana.
  const seguida = repeticion === null ? null : { ...repeticion, intervalo: 1 };
  const fecha =
    proximaVez({ fecha: borrador.fecha, repeticion: seguida, saltadas: [] }, borrador.fecha) ??
    noVale('repiteAntes');

  // Una tarea se hace; no se está en ella desde una hora hasta otra.
  const acaba = clase === 'cita';
  if (acaba && borrador.fechaFin !== null && borrador.fechaFin < borrador.fecha) {
    noVale('acabaAntes');
  }
  let diasMas = acaba ? diasDeMas(borrador) : 0;
  const horaFin = acaba && hora !== null && borrador.horaFin !== hora ? borrador.horaFin : null;
  // De diez de la noche a dos de la mañana: acaba al día siguiente, y nadie lo escribe.
  if (diasMas === 0 && hora !== null && horaFin !== null && horaFin < hora) diasMas = 1;

  return {
    ...escrito,
    fecha,
    hora,
    fechaFin: diasMas === 0 ? null : moverDia(fecha, diasMas),
    horaFin,
    // Lo que hace otra persona no tiene por qué sonar en este teléfono.
    aviso: encargadaA === '' ? borrador.aviso : null,
    repeticion,
  };
}

const contenidoDe = ({
  id: _,
  completadaEn: __,
  creadoEn: ___,
  actualizadoEn: ____,
  ...contenido
}: Apunte): ContenidoApunte => contenido;

/** Lo que ya estaba hecho sigue hecho, se repita antes, después o nunca. */
function loHecho(
  antes: Apunte | null,
  { clase, fecha, repeticion }: Pick<ContenidoApunte, 'clase' | 'fecha' | 'repeticion'>,
  ahora: string,
): { readonly hechas: readonly string[]; readonly completadaEn: string | null } {
  if (antes === null || clase === 'cita') return { hechas: [], completadaEn: null };
  if (seRepite(antes) === (repeticion !== null)) return antes;
  if (repeticion !== null) {
    return {
      hechas: antes.completadaEn === null || fecha === null ? [] : [fecha],
      completadaEn: null,
    };
  }
  return {
    hechas: [],
    completadaEn: fecha !== null && antes.hechas.includes(fecha) ? ahora : null,
  };
}

const ahoraMismo = (): string => new Date().toISOString();

/**
 * Los días quitados, o ya hechos, en la serie nueva: el mismo, o corrido lo que se corrió la vez
 * que se cambia. El que ahí no tiene sitio se suelta: ponerlo en el siguiente que haya sería
 * quitar una reunión que nadie ha quitado, y lo mismo si ese día ya la había.
 */
function enLaNueva(
  dias: readonly string[],
  antes: Apunte,
  { fecha, repeticion }: Pick<ContenidoApunte, 'fecha' | 'repeticion'>,
  vez: VezCambiada | null,
): string[] {
  const nueva = { fecha, repeticion, saltadas: [] };
  const vieja = { ...serieDe(antes), saltadas: [] };
  const corre = vez === null ? 0 : diasEntre(vez.dia, vez.elegido);
  const suyos = dias.flatMap((uno) => {
    if (caeEn(nueva, uno)) return [uno];
    const corrido = moverDia(uno, corre);
    return caeEn(nueva, corrido) && !caeEn(vieja, corrido) ? [corrido] : [];
  });
  return [...new Set(suyos)].sort();
}

/**
 * Lo cambia entero. Los días que se habían quitado, y los hechos, van con la serie. `sinContar`
 * son los que caen en la regla nueva y no hubo.
 */
async function guardarEntero(
  repositorio: RepositorioAgenda,
  antes: Apunte | null,
  { id, marca }: Pick<BorradorApunte, 'id' | 'marca'>,
  contenido: Omit<ContenidoApunte, 'saltadas' | 'hechas'>,
  vez: VezCambiada | null,
  ahora: string,
  sinContar: readonly string[] = [],
): Promise<Apunte> {
  const susDias = (dias: readonly string[] = []): string[] =>
    antes === null ? [] : enLaNueva(dias, antes, contenido, vez);
  const { hechas, completadaEn } = loHecho(
    antes && { ...antes, hechas: susDias(antes.hechas) },
    contenido,
    ahora,
  );
  const saltadas =
    contenido.repeticion === null
      ? []
      : [
          ...new Set([
            ...susDias(antes?.saltadas).filter((uno) => uno !== vez?.elegido),
            ...sinContar,
          ]),
        ].sort();
  return repositorio.guardar({
    ...(id === undefined ? {} : { id }),
    contenido: {
      ...contenido,
      ...(antes?.sigueA === undefined ? {} : { sigueA: antes.sigueA }),
      ...(antes === null ? {} : deDondeViene(antes, id, { ...contenido, saltadas }, vez)),
      saltadas,
      hechas: [...hechas],
    },
    completadaEn,
    marca,
  });
}

/** Guarda lo nuevo, o cambia entero algo que ya estaba. */
export async function guardarApunte(
  repositorio: RepositorioAgenda,
  borrador: BorradorApunte,
  ahora: string = ahoraMismo(),
): Promise<Apunte> {
  const antes = borrador.id === undefined ? null : await repositorio.obtener(borrador.id);
  const contenido = prepararApunte({ ...borrador, ...loDeOrganizar(borrador, antes) });
  const dia = antes?.fecha ?? null;
  const elegido = contenido.fecha;
  const vez = dia === null || elegido === null || dia === elegido ? null : { dia, elegido };
  return guardarEntero(repositorio, antes, borrador, contenido, vez, ahora);
}

/**
 * Deja la serie sin una vez, o sin ella y las que vienen. Si no le queda ninguna, la quita, y
 * es lo que devuelve.
 */
async function recortar(
  repositorio: RepositorioAgenda,
  serie: Apunte,
  dia: string,
  alcance: Alcance,
  hoy: string,
): Promise<boolean> {
  const contenido = contenidoDe(serie);
  const sinEse = [...new Set([...contenido.saltadas, dia])].sort();
  // Si ya acababa antes, sigue acabando ese día.
  const acabaEl = (ultimo: string): Pick<ContenidoApunte, 'repeticion'> => {
    const regla = contenido.repeticion;
    const hasta = regla?.hasta && regla.hasta < ultimo ? regla.hasta : ultimo;
    return { repeticion: regla && { ...regla, hasta } };
  };
  const quedaria: ContenidoApunte = {
    ...contenido,
    ...(alcance === 'soloEste'
      ? { saltadas: sinEse }
      : entreEseYHoy(serieDe(serie), dia, hoy).length === 0
        ? acabaEl(moverDia(dia, -1))
        : { saltadas: sinEse, ...acabaEl(moverDia(hoy, -1)) }),
  };
  if (serie.fecha === null || proximaVez(quedaria, serie.fecha) === null) {
    await repositorio.eliminar(serie.id);
    return true;
  }
  await repositorio.guardar({ id: serie.id, contenido: quedaria, completadaEn: null });
  return false;
}

/**
 * Desde dónde sigue lo de cada mes o cada año al cambiarlo en una vez en que su número no lo
 * había: «el 31» en febrero, o el 29 de febrero en un año corriente.
 *
 * Una serie es la primera vez y la regla. Empezada el 28 sería del 28 para siempre, y nadie lo
 * ha pedido: empieza en la última que cayó con su número, y esa y las que haya hasta la que se
 * cambia quedan saltadas. `null` si no hace falta, o si se ha elegido otro día u otra regla.
 */
function conSuNumero(
  antes: Apunte,
  dia: string,
  { fecha, fechaFin, repeticion }: Pick<ContenidoApunte, 'fecha' | 'fechaFin' | 'repeticion'>,
): Pick<ContenidoApunte, 'fecha' | 'fechaFin' | 'saltadas'> | null {
  const primera = antes.fecha;
  const regla = antes.repeticion;
  if (primera === null || regla === null || fecha !== dia || repeticion === null) return null;
  const conNumero = (regla.cada === 'mes' || regla.cada === 'ano') && regla.orden === null;
  const esLaMisma =
    repeticion.cada === regla.cada &&
    repeticion.intervalo === regla.intervalo &&
    repeticion.orden === null;
  const tieneSuNumero = (uno: string): boolean => uno.slice(8) === primera.slice(8);
  if (!conNumero || !esLaMisma || tieneSuNumero(dia) || !caeEn(serieDe(antes), dia)) return null;

  const deAntes = diasEnQueCae({ ...antes, saltadas: [] }, primera, moverDia(dia, -1));
  const desde = deAntes.filter(tieneSuNumero).pop() ?? primera;
  const mas = diasDeMas({ fecha, fechaFin });
  return {
    fecha: desde,
    fechaFin: mas === 0 ? null : moverDia(desde, mas),
    saltadas: deAntes.filter((uno) => uno >= desde),
  };
}

/** Desde la primera, si no ha pasado otra después, «esta y las que vienen» son todas: es la misma. */
export const sonTodas = (serie: Apunte, dia: string, alcance: Alcance, hoy: string): boolean =>
  alcance === 'siguientes' &&
  serie.fecha !== null &&
  proximaVez(serieDe(serie), serie.fecha) === dia &&
  entreEseYHoy(serieDe(serie), dia, hoy).length === 0;

/**
 * Cambia algo que se repite, desde una de sus veces.
 *
 * La que se guarda es otra: suelta si es solo esta, o una serie nueva si son también las
 * que vienen. La de antes conserva las que ya pasaron, y en la nueva esos días se saltan.
 */
export async function cambiarDesde(
  repositorio: RepositorioAgenda,
  { id, dia }: CualApunte,
  borrador: BorradorApunte,
  alcance: Alcance,
  ahora: string = ahoraMismo(),
): Promise<Apunte> {
  const antes = await repositorio.obtener(id);
  if (antes === null || !seRepite(antes) || antes.fecha === null) {
    return guardarApunte(repositorio, { ...borrador, id }, ahora);
  }
  const contenido = prepararApunte({
    ...borrador,
    ...loDeOrganizar(borrador, antes),
    ...(alcance === 'soloEste' ? { repeticion: null } : {}),
  });
  const hoy = diaDe(ahora);
  const elegido = contenido.fecha;
  const vez = elegido === null ? null : { dia, elegido };
  const { saltadas: sinContar = [], ...suyo } = conSuNumero(antes, dia, contenido) ?? {};
  const queda = { ...contenido, ...suyo };
  const pasadas = elegido === null ? [] : entreEseYHoy({ ...queda, saltadas: [] }, elegido, hoy);
  if (sonTodas(antes, dia, alcance, hoy)) {
    const suya = { id, marca: borrador.marca };
    return guardarEntero(repositorio, antes, suya, queda, vez, ahora, pasadas);
  }

  const hecha = contenido.clase === 'tarea' && antes.hechas.includes(dia);
  const sigue = contenido.repeticion !== null;
  const desdeElla = (dias: readonly string[]): string[] =>
    sigue
      ? enLaNueva(
          dias.filter((uno) => esDeLosSiguientes(uno, dia, hoy)),
          antes,
          queda,
          vez,
        )
      : [];
  // El día que se acaba de elegir es que la hay, aunque antes se hubiera quitado.
  const quitadas = desdeElla(antes.saltadas).filter((uno) => uno !== elegido);
  const saltadas = sigue ? [...new Set([...sinContar, ...pasadas, ...quitadas])].sort() : [];
  const nuevo = await repositorio.guardar({
    contenido: {
      ...queda,
      sigueA: antes.id,
      ...deDondeViene(antes, undefined, { ...queda, saltadas }, vez),
      saltadas,
      hechas: desdeElla(antes.hechas),
    },
    completadaEn: hecha && !sigue ? ahora : null,
  });
  await recortar(repositorio, antes, dia, alcance, hoy);
  return nuevo;
}

/** Los acuerdos de unos encuentros pasan a serlo de otro: los dos eran de la misma vez. */
export async function pasarAcuerdos(
  repositorio: Pick<RepositorioAgenda, 'leer' | 'guardar'>,
  de: readonly string[],
  a: string,
): Promise<void> {
  for (const apunte of (await repositorio.leer()).apuntes) {
    if (!de.includes(apunte.acuerdoDe)) continue;
    await repositorio.guardar({
      id: apunte.id,
      contenido: { ...contenidoDe(apunte), acuerdoDe: a },
      completadaEn: apunte.completadaEn,
    });
  }
}

/** Marca o desmarca una vez de una tarea. */
export async function alternarHecha(
  repositorio: RepositorioAgenda,
  { id, dia }: CualApunte,
  ahora: string = ahoraMismo(),
): Promise<Apunte | null> {
  const apunte = await repositorio.obtener(id);
  if (apunte === null || apunte.clase !== 'tarea') return null;
  if (!seRepite(apunte)) {
    return repositorio.marcar(id, apunte.completadaEn === null ? ahora : null);
  }
  const { hechas } = apunte;
  return repositorio.guardar({
    id,
    contenido: {
      ...contenidoDe(apunte),
      hechas: hechas.includes(dia) ? hechas.filter((uno) => uno !== dia) : [...hechas, dia].sort(),
    },
    completadaEn: null,
  });
}

/**
 * La acción de un día de un plan, apuntada como tarea: si en el plan se dice que se hizo, aquí
 * queda hecha; si allí se desdice, vuelve a estar por hacer. Lo normal es que no haya ninguna.
 */
export async function marcarLaAccion(
  repositorio: RepositorioAgenda,
  apuntes: readonly Apunte[],
  { accionDe, hecha }: { readonly accionDe: string; readonly hecha: boolean },
  ahora: string = ahoraMismo(),
): Promise<boolean> {
  const suyas = apuntes.filter(
    (uno) =>
      // De una tarea hecha cita se guarda de qué día era, por si vuelve a serlo.
      uno.accionDe === accionDe &&
      uno.clase === 'tarea' &&
      !seRepite(uno) &&
      (uno.completadaEn !== null) !== hecha,
  );
  for (const { id } of suyas) await repositorio.marcar(id, hecha ? ahora : null);
  return suyas.length > 0;
}

/** La pasa a otro día, con todo lo demás igual. De una que se repite, solo esta vez. */
export async function pasarA(
  repositorio: RepositorioAgenda,
  cual: CualApunte,
  dia: string,
): Promise<Apunte | null> {
  const apunte = await repositorio.obtener(cual.id);
  if (apunte === null) return null;
  const mas = diasDeMas(apunte);
  return cambiarDesde(
    repositorio,
    cual,
    { ...apunte, fecha: dia, fechaFin: mas === 0 ? null : moverDia(dia, mas) },
    'soloEste',
  );
}

/** Lo que se ha quitado de algo que se repite, y lo que hace falta para ponerlo de nuevo. */
export interface Quitado extends CualApunte {
  readonly alcance: Alcance;
  /** Hasta cuándo se repetía. */
  readonly hasta: string | null;
  /** No le quedaba ninguna vez, y está en la papelera. */
  readonly entera: boolean;
}

/**
 * A la papelera, si es entera. Los días sueltos de una serie solo se saltan, y no van a ningún
 * sitio de donde sacarlos: se devuelve lo que hace falta para deshacerlo.
 */
export async function quitarApunte(
  repositorio: RepositorioAgenda,
  { id, dia }: CualApunte,
  alcance: Alcance,
  ahora: string = ahoraMismo(),
): Promise<Quitado | null> {
  const apunte = await repositorio.obtener(id);
  if (apunte === null || !seRepite(apunte)) {
    await repositorio.eliminar(id);
    return null;
  }
  const entera = await recortar(repositorio, apunte, dia, alcance, diaDe(ahora));
  return { id, dia, alcance, hasta: apunte.repeticion?.hasta ?? null, entera };
}

/** Deshace lo quitado, y nada más: lo que haya cambiado mientras tanto se queda. */
export async function ponerDeNuevo(
  repositorio: RepositorioAgenda,
  { id, dia, alcance, hasta, entera }: Quitado,
): Promise<void> {
  if (entera) return repositorio.restaurar(id);
  const apunte = await repositorio.obtener(id);
  if (apunte === null) {
    throw new ErrorApp({
      codigo: 'APUNTE_NO_ESTA',
      categoria: 'validacion',
      claveMensaje: 'agenda.detalle.noExiste',
      puedeReintentarse: false,
    });
  }
  const { repeticion, ...contenido } = contenidoDe(apunte);
  await repositorio.guardar({
    id,
    contenido: {
      ...contenido,
      saltadas: contenido.saltadas.filter((uno) => uno !== dia),
      repeticion:
        alcance === 'siguientes' && repeticion !== null ? { ...repeticion, hasta } : repeticion,
    },
    completadaEn: apunte.completadaEn,
  });
}

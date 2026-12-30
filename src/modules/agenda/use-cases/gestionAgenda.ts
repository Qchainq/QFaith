// Apuntar, cambiar, marcar y quitar.
//
// Cambiar algo que se repite pregunta a cuántas veces afecta, y hay dos respuestas: a esta,
// o a esta y las que vienen. **Nunca a las que ya pasaron:** la reunión de octubre fue a
// las siete aunque desde enero sea a las ocho.
//
// Lo nuevo se guarda antes de recortar lo de antes. Si algo falla en medio queda repetido,
// que se ve y se quita; al revés, se habría perdido.
import { moverDia } from '@shared/i18n/calendario';
import { ErrorApp } from '@shared/errores/erroresApp';

import {
  diasDeMas,
  LARGO_DE_LAS_NOTAS,
  LARGO_DEL_LUGAR,
  LARGO_DE_UN_NOMBRE,
  LARGO_DEL_TITULO,
  MAXIMO_DE_PERSONAS,
  MUDANZAS_QUE_SE_RECUERDAN,
  mudanzasDe,
  seRepite,
  serieDe,
  type Apunte,
  type BorradorApunte,
  type ContenidoApunte,
} from '../models/apunte';
import { caeEn, diasEnQueCae, diasEntre, proximaVez } from '../models/repeticion';
import type { RepositorioAgenda } from '../repositories/repositorioAgenda';

export const ALCANCES = ['soloEste', 'siguientes'] as const;
export type Alcance = (typeof ALCANCES)[number];

/** Cuál, y de los que se repiten, qué vez. */
export interface CualApunte {
  readonly id: string;
  readonly dia: string;
}

function noVale(falta: string): never {
  throw new ErrorApp({
    codigo: 'APUNTE_INVALIDO',
    categoria: 'validacion',
    claveMensaje: `agenda.errores.${falta}`,
    puedeReintentarse: false,
  });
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
    encargadaA,
    personas,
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

/** Desde qué vez se cambia una serie, y a qué día se ha llevado esa. */
interface VezCambiada {
  readonly dia: string;
  readonly elegido: string;
}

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
 * De dónde vienen las veces de lo nuevo, con la que ahora se mueve. Sin `id`, lo nuevo es otra
 * cita, y de las mudanzas de antes solo le tocan las de esa vez.
 *
 * Cuando no queda ninguna se dice con `null`, también en la que deja de repetirse: así se sabe
 * que lo de sus otros días no es de esta.
 */
function deDondeViene(
  antes: Apunte,
  id: string | undefined,
  nueva: Pick<ContenidoApunte, 'fecha' | 'repeticion' | 'saltadas'>,
  vez: VezCambiada | null,
): Pick<ContenidoApunte, 'vieneDe'> {
  const deAntes = mudanzasDe(antes).flatMap((una) => {
    if (una.a === vez?.dia) return [{ ...una, a: vez.elegido }];
    const sigue = id !== undefined && una.a !== vez?.elegido && caeEn(serieDe(nueva), una.a);
    return sigue ? [una] : [];
  });
  const esta = vez === null ? [] : [{ de: antes.id, dia: vez.dia, a: vez.elegido }];
  // El día que la cita sigue teniendo no lo ha dejado libre: es de otra de sus veces, o ha vuelto
  // a él. Anotado, lo de ese día se iría con esta en cuanto dejara de tenerlo.
  const serie = serieDe(nueva);
  const todas = [...deAntes, ...esta].filter(({ de, dia }) => de !== id || !caeEn(serie, dia));
  if (todas.length > 0) return { vieneDe: todas.slice(-MUDANZAS_QUE_SE_RECUERDAN) };
  const dejaDeRepetirse = seRepite(antes) && nueva.repeticion === null;
  return antes.vieneDe !== undefined || dejaDeRepetirse ? { vieneDe: null } : {};
}

/** Lo cambia entero. Los días que se habían quitado, y los hechos, van con la serie. */
async function guardarEntero(
  repositorio: RepositorioAgenda,
  antes: Apunte | null,
  { id, marca }: Pick<BorradorApunte, 'id' | 'marca'>,
  contenido: Omit<ContenidoApunte, 'saltadas' | 'hechas'>,
  vez: VezCambiada | null,
  ahora: string,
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
      : susDias(antes?.saltadas).filter((uno) => uno !== vez?.elegido);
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
  const contenido = prepararApunte(borrador);
  const antes = borrador.id === undefined ? null : await repositorio.obtener(borrador.id);
  const dia = antes?.fecha ?? null;
  const elegido = contenido.fecha;
  const vez = dia === null || elegido === null || dia === elegido ? null : { dia, elegido };
  return guardarEntero(repositorio, antes, borrador, contenido, vez, ahora);
}

/** Deja la serie sin una vez, o sin ninguna desde ella. Si no le queda ninguna, la quita. */
async function recortar(
  repositorio: RepositorioAgenda,
  serie: Apunte,
  dia: string,
  alcance: Alcance,
): Promise<void> {
  const contenido = contenidoDe(serie);
  const quedaria: ContenidoApunte =
    alcance === 'soloEste'
      ? { ...contenido, saltadas: [...new Set([...contenido.saltadas, dia])].sort() }
      : {
          ...contenido,
          repeticion: contenido.repeticion && {
            ...contenido.repeticion,
            hasta: moverDia(dia, -1),
          },
        };
  if (serie.fecha === null || proximaVez(quedaria, serie.fecha) === null) {
    await repositorio.eliminar(serie.id);
    return;
  }
  await repositorio.guardar({ id: serie.id, contenido: quedaria, completadaEn: null });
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

/** Desde la primera, «esta y las que vienen» son todas: es la misma. */
export const sonTodas = (serie: Apunte, dia: string, alcance: Alcance): boolean =>
  alcance === 'siguientes' &&
  serie.fecha !== null &&
  proximaVez(serieDe(serie), serie.fecha) === dia;

/**
 * Cambia algo que se repite, desde una de sus veces.
 *
 * La que se guarda es otra: suelta si es solo esta, o una serie nueva si son también las
 * que vienen. La de antes conserva las que ya pasaron.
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
  const contenido = prepararApunte(
    alcance === 'soloEste' ? { ...borrador, repeticion: null } : borrador,
  );
  const elegido = contenido.fecha;
  const vez = elegido === null ? null : { dia, elegido };
  const { saltadas: sinContar = [], ...suyo } = conSuNumero(antes, dia, contenido) ?? {};
  const queda = { ...contenido, ...suyo };
  if (sonTodas(antes, dia, alcance)) {
    return guardarEntero(repositorio, antes, { id, marca: borrador.marca }, queda, vez, ahora);
  }

  const hecha = contenido.clase === 'tarea' && antes.hechas.includes(dia);
  const sigue = contenido.repeticion !== null;
  const desdeElla = (dias: readonly string[]): string[] =>
    sigue
      ? enLaNueva(
          dias.filter((uno) => uno >= dia),
          antes,
          queda,
          vez,
        )
      : [];
  // El día que se acaba de elegir es que la hay, aunque antes se hubiera quitado.
  const quitadas = desdeElla(antes.saltadas).filter((uno) => uno !== elegido);
  const saltadas = [...sinContar, ...quitadas];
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
  await recortar(repositorio, antes, dia, alcance);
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

/** A la papelera, si es entera. Una vez suelta de una serie solo se salta. */
export async function quitarApunte(
  repositorio: RepositorioAgenda,
  { id, dia }: CualApunte,
  alcance: Alcance,
): Promise<void> {
  const apunte = await repositorio.obtener(id);
  if (apunte === null || !seRepite(apunte)) return repositorio.eliminar(id);
  return recortar(repositorio, apunte, dia, alcance);
}

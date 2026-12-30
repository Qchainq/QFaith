// Escribir lo de una vez, llevarlo con su cita y quitarlo.
//
// Un encuentro existe solo cuando se escribe algo. Antes de guardar se vuelve a mirar qué
// hay: lo que se ve en pantalla puede ser de hace un rato. Y se cambia solo lo que se ha
// tocado, porque los puntos, las notas y los acuerdos se escriben cada uno por su lado.
import type { ConMarca, MarcaDeVersion } from '@shared/database/tipos';
import { ErrorApp } from '@shared/errores/erroresApp';
import { moverDia } from '@shared/i18n/calendario';
import { MAXIMO_DE_PASOS, type Paso } from '@shared/services/contenido/lider';

import {
  LARGO_DE_LAS_NOTAS,
  LARGO_DE_UN_NOMBRE,
  MAXIMO_DE_PERSONAS,
  seRepite,
  serieDe,
  type Apunte,
  type BorradorApunte,
} from '../models/apunte';
import type { ContenidoEncuentro, Encuentro } from '../models/encuentro';
import { caeEn, diasEntre, proximaVez } from '../models/repeticion';
import type { RepositorioAgenda } from '../repositories/repositorioAgenda';
import type { RepositorioEncuentros } from '../repositories/repositorioEncuentros';
import {
  conLoCambiado,
  conSuId,
  crearDondeEsta,
  deLaVez,
  enSuSitio,
  juntarNotas,
  porTraer,
  salioDe,
  tieneEsaVez,
  type DeQue,
  type LoDeLaVez,
} from './encuentros';
import { guardarApunte, pasarAcuerdos, prepararApunte, type Alcance } from './gestionAgenda';

export interface DondeSeGuardan {
  readonly encuentros: Pick<RepositorioEncuentros, 'leer' | 'eliminar' | 'idParaCrear'> & {
    readonly guardar: (
      encuentro: ConMarca & { readonly id: string; readonly contenido: ContenidoEncuentro },
    ) => Promise<unknown>;
  };
  readonly agenda: RepositorioAgenda;
}

function noVale(falta: string): never {
  throw new ErrorApp({
    codigo: 'ENCUENTRO_INVALIDO',
    categoria: 'validacion',
    claveMensaje: `agenda.errores.${falta}`,
    puedeReintentarse: false,
  });
}

/** Al escribir no cabe más. Al juntar dos, sí: se dice, y no se corta nada. */
function comprobar({ personas, puntos, notas }: ContenidoEncuentro): void {
  if (personas.length > MAXIMO_DE_PERSONAS) noVale('muchasPersonas');
  if (puntos.length > MAXIMO_DE_PASOS) noVale('muchosPuntos');
  if (notas.length > LARGO_DE_LAS_NOTAS) noVale('notasLargas');
}

const buscar = (todos: readonly Encuentro[], de: DeQue): LoDeLaVez | null =>
  de.id === undefined ? deLaVez(todos, de) : conSuId(todos, de.id);

/**
 * Lo que hay escrito, y en qué vez está ahora. Desde que se abrió ha podido moverse la cita, y lo
 * que se escriba va con ella.
 */
async function mirar(
  donde: DondeSeGuardan,
  de: DeQue,
): Promise<{ readonly de: DeQue; readonly hay: LoDeLaVez | null }> {
  const { apuntes } = await donde.agenda.leer();
  const dondeEsta = crearDondeEsta(apuntes);
  const vez = dondeEsta(de);
  const cita = vez === de ? undefined : apuntes.find(({ id }) => id === vez.apunteId);
  const deAhora =
    cita === undefined ? de : { ...vez, titulo: cita.titulo, personas: cita.personas };
  const { todos } = await donde.encuentros.leer();
  return { de: deAhora, hay: buscar(enSuSitio(todos, dondeEsta), deAhora) };
}

const contenidoDe = ({
  apunteId,
  dia,
  titulo,
  personas,
  puntos,
  notas,
}: ContenidoEncuentro): ContenidoEncuentro => ({
  apunteId,
  dia,
  titulo,
  personas,
  puntos,
  notas,
});

const iguales = (uno: ContenidoEncuentro, otro: ContenidoEncuentro): boolean =>
  JSON.stringify(contenidoDe(uno)) === JSON.stringify(contenidoDe(otro));

/** Lo escribe en uno solo. Los demás de su vez van a la papelera, ya con sus acuerdos fuera. */
async function guardarEnUno(
  donde: DondeSeGuardan,
  hay: LoDeLaVez | null,
  contenido: ContenidoEncuentro,
  marca?: MarcaDeVersion,
): Promise<string> {
  comprobar(contenido);
  const [id, ...sobran] = hay?.ids ?? [await donde.encuentros.idParaCrear(contenido)];
  if (hay !== null && sobran.length === 0 && iguales(hay, contenido)) return id;
  await donde.encuentros.guardar({ id, contenido, marca });
  if (sobran.length > 0) {
    await pasarAcuerdos(donde.agenda, sobran, id);
    for (const sobra of sobran) await donde.encuentros.eliminar(sobra);
  }
  return id;
}

const conAcuerdos = async ({ agenda }: DondeSeGuardan, hay: LoDeLaVez): Promise<boolean> =>
  (await agenda.leer()).apuntes.some((apunte) => salioDe(hay, apunte));

async function cambiar(
  donde: DondeSeGuardan,
  nombrada: DeQue,
  cambio: (hay: LoDeLaVez | null) => Partial<Pick<ContenidoEncuentro, 'puntos' | 'notas'>>,
): Promise<void> {
  const { de, hay } = await mirar(donde, nombrada);
  const contenido: ContenidoEncuentro = {
    apunteId: de.apunteId,
    dia: de.dia,
    titulo: de.titulo,
    personas: [...de.personas],
    puntos: hay?.puntos ?? [],
    notas: hay?.notas ?? '',
    ...cambio(hay),
  };
  // Una charla se queda aunque no diga más que con quién fue.
  const sinNada =
    contenido.apunteId !== '' && contenido.puntos.length === 0 && contenido.notas === '';
  if (sinNada && hay === null) return;
  if (sinNada && hay !== null && !(await conAcuerdos(donde, hay))) {
    for (const id of hay.ids) await donde.encuentros.eliminar(id);
    return;
  }
  await guardarEnUno(donde, hay, contenido);
}

/** Lo que se ha escrito, marcado o quitado en la lista de puntos. */
export const cambiarPuntos = (
  donde: DondeSeGuardan,
  de: DeQue,
  cambio: { readonly antes: readonly Paso[]; readonly ahora: readonly Paso[] },
): Promise<void> =>
  cambiar(donde, de, (hay) => ({ puntos: conLoCambiado(hay?.puntos ?? [], cambio) }));

/**
 * Copia aquí lo que quedó por tratar otra vez. Allí sigue estando.
 *
 * Con su mismo identificador: traído dos veces, o en dos teléfonos, sigue siendo uno.
 */
export const traerPuntos = (
  donde: DondeSeGuardan,
  de: DeQue,
  puntos: readonly Paso[],
): Promise<void> =>
  cambiar(donde, de, (hay) => ({
    puntos: [...(hay?.puntos ?? []), ...porTraer({ puntos }, hay)],
  }));

/** Lo que decían las notas al abrirlas, y lo que dicen ahora. */
export interface CambioDeNotas {
  readonly antes: string;
  readonly ahora: string;
}

/** Si mientras se escribían han llegado otras de otro teléfono, quedan las dos (invariante 5). */
const sinPisar = (guardadas: string, { antes, ahora }: CambioDeNotas): string =>
  guardadas === antes ? ahora.trim() : juntarNotas([guardadas, ahora]);

export const escribirNotas = (
  donde: DondeSeGuardan,
  de: DeQue,
  cambio: CambioDeNotas,
): Promise<void> => cambiar(donde, de, (hay) => ({ notas: sinPisar(hay?.notas ?? '', cambio) }));

/** Lo que se acuerda: qué, quién —vacío es uno mismo— y, si se dice, para cuándo. */
export interface Acuerdo {
  readonly que: string;
  readonly quien: string;
  readonly paraCuando: string | null;
}

/**
 * Lo apunta como una tarea, que se ve y se marca también con las demás. Sin `de`, lo que se
 * habló ya no está: es una tarea y nada más.
 */
export async function acordar(
  donde: DondeSeGuardan,
  nombrada: DeQue | null,
  { que, quien, paraCuando }: Acuerdo,
): Promise<Apunte> {
  const tarea: BorradorApunte = {
    clase: 'tarea',
    titulo: que,
    fecha: paraCuando,
    hora: null,
    fechaFin: null,
    horaFin: null,
    lugar: '',
    personas: [],
    notas: '',
    aviso: null,
    repeticion: null,
    acuerdoDe: '',
    encargadaA: quien,
  };
  // Antes de nada: si no vale, no queda un encuentro sin nada escrito.
  prepararApunte(tarea);
  if (nombrada === null) return guardarApunte(donde.agenda, tarea);
  const { de, hay } = await mirar(donde, nombrada);
  const acuerdoDe =
    hay?.ids[0] ??
    (await guardarEnUno(
      donde,
      null,
      contenidoDe({ ...de, personas: [...de.personas], puntos: [], notas: '' }),
    ));
  return guardarApunte(donde.agenda, { ...tarea, acuerdoDe });
}

interface CuandoYConQuien {
  readonly dia: string;
  readonly personas: readonly string[];
}

/** Lo que se escribe de una charla que no estaba apuntada. */
export interface Charla extends CuandoYConQuien, ConMarca {
  /** La que se corrige, como estaba al abrirla. Sin ella, es nueva. */
  readonly era?: CuandoYConQuien & { readonly id: string };
  readonly notas: CambioDeNotas;
}

/**
 * Lo que aquí no se ha tocado se queda como esté ahora: ha podido llegar de otro teléfono.
 * Con quién fue se junta, como las notas.
 */
function sobreLoQueHay(
  { dia, personas }: CuandoYConQuien,
  era: CuandoYConQuien,
  hay: CuandoYConQuien,
): { readonly dia: string; readonly personas: string[] } {
  const juntas = [
    ...personas.filter((una) => !era.personas.includes(una) || hay.personas.includes(una)),
    ...hay.personas.filter((una) => !era.personas.includes(una) && !personas.includes(una)),
  ];
  return {
    dia: dia === era.dia ? hay.dia : dia,
    personas: juntas.length === 0 ? [...personas] : juntas,
  };
}

export async function guardarCharla(
  donde: DondeSeGuardan,
  { era, dia, personas, notas, marca }: Charla,
  hoy: string,
): Promise<string> {
  const quienes = [
    ...new Set(personas.map((persona) => persona.trim()).filter((uno) => uno !== '')),
  ];
  if (quienes.length === 0) noVale('sinPersonas');
  if (quienes.some((uno) => uno.length > LARGO_DE_UN_NOMBRE)) noVale('nombreLargo');
  if (dia > hoy) noVale('charlaFutura');
  const hay = era === undefined ? null : conSuId((await donde.encuentros.leer()).todos, era.id);
  const deAqui = { dia, personas: quienes };
  const corregida = hay !== null && era !== undefined;
  const queda = corregida ? sobreLoQueHay(deAqui, era, hay) : deAqui;
  // Con dos días distintos no hay cómo juntarlos: el motor lo pregunta.
  const chocan = corregida && ![era.dia, queda.dia].includes(hay.dia);
  return guardarEnUno(
    donde,
    hay,
    {
      apunteId: '',
      ...queda,
      titulo: '',
      puntos: hay?.puntos ?? [],
      notas: sinPisar(hay?.notas ?? notas.antes, notas),
    },
    chocan ? marca : undefined,
  );
}

/** A la papelera, todo lo de esa vez. Los acuerdos siguen: ya son tareas. */
export async function quitarEncuentro(donde: DondeSeGuardan, id: string): Promise<void> {
  const dondeEsta = crearDondeEsta((await donde.agenda.leer()).apuntes);
  const hay = conSuId(enSuSitio((await donde.encuentros.leer()).todos, dondeEsta), id);
  for (const suyo of hay?.ids ?? []) await donde.encuentros.eliminar(suyo);
}

export interface CambioDeCita {
  /** Cómo era. */
  readonly antes: Apunte;
  /** Desde qué vez se ha cambiado, y a cuántas. */
  readonly dia: string;
  readonly alcance: Alcance;
  /** Lo que ha quedado: el mismo, u otro si las de antes se quedan como estaban. */
  readonly ahora: Apunte;
  readonly hoy: string;
}

/** En qué día de lo nuevo cae lo que era de otro. `null` si no hay ninguno, y se queda. */
function dondeCae(dia: string, { antes, dia: desde, ahora, hoy }: CambioDeCita): string | null {
  if (ahora.fecha === null) return null;
  const serie = serieDe(ahora);
  // Lo de cada 31, cambiado en febrero, cuenta desde enero: ese día está, pero saltado.
  const primera = proximaVez(serie, ahora.fecha) ?? ahora.fecha;
  if (dia === desde) return primera;
  if (!seRepite(ahora)) return null;
  if (caeEn(serie, dia)) return dia;
  // La de cada martes que pasa a los lunes se adelanta un día, y no se va a la otra semana.
  const corrido = moverDia(dia, diasEntre(desde, primera));
  const encaja = caeEn(serie, corrido);
  if (dia >= hoy) return encaja ? corrido : proximaVez(serie, dia);
  // Lo que ya se habló no es de una reunión que no ha llegado, ni de otra que también hubo.
  return encaja && corrido < hoy && !tieneEsaVez(antes, corrido) ? corrido : null;
}

/**
 * Lo que se habló, o se quiere hablar, va con la cita que se queda con su día.
 *
 * - «Solo este día» guarda una cita aparte: va con ella lo de ese día, y nada más.
 * - «Este y los siguientes» guarda otra serie: va con ella lo de ese día en adelante.
 * - Si la cita sigue siendo la misma, todo sigue en ella.
 *
 * Lo de una vez que ya no existe se queda como está, igual que al borrar la cita.
 */
export async function seguirALaCita(donde: DondeSeGuardan, cambio: CambioDeCita): Promise<void> {
  const { antes, dia, alcance, ahora } = cambio;
  const leSigue = (encuentro: Encuentro): boolean => {
    if (encuentro.apunteId !== antes.id) return false;
    if (encuentro.dia === dia) return true;
    // Lo de un día que ya se había quitado no era de ninguna de sus veces.
    if (!tieneEsaVez(antes, encuentro.dia)) return false;
    return ahora.id === antes.id || (alcance === 'siguientes' && encuentro.dia > dia);
  };
  // Lo que otro teléfono dejó donde estaba antes también se mueve con ella.
  const { apuntes } = await donde.agenda.leer();
  const eran = [antes, ...apuntes.filter(({ id }) => id !== antes.id && id !== ahora.id)];
  const escritos = enSuSitio((await donde.encuentros.leer()).todos, crearDondeEsta(eran));
  for (const encuentro of escritos.filter(leSigue)) {
    const suDia = dondeCae(encuentro.dia, cambio);
    if (suDia === null) continue;
    const contenido: ContenidoEncuentro = {
      ...contenidoDe(encuentro),
      apunteId: ahora.id,
      dia: suDia,
      titulo: ahora.titulo,
      personas: ahora.personas,
    };
    if (!iguales(encuentro, contenido)) {
      await donde.encuentros.guardar({ id: encuentro.id, contenido });
    }
  }
}

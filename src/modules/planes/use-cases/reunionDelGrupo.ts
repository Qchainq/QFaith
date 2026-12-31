// Preparar la reunión del grupo: una cita en la agenda de quien la prepara, con lo que se ha
// leído esa semana y tres preguntas para conversar como puntos por tratar.
//
// Es de esa persona y va cifrada, como toda su agenda. A los demás no les llega nada.
import { guardarApunte } from '@modules/agenda/use-cases/gestionAgenda';
import { cambiarPuntos, type DondeSeGuardan } from '@modules/agenda/use-cases/gestionEncuentros';
import { LARGO_DEL_TITULO } from '@modules/agenda/models/apunte';
import { moverDia } from '@shared/i18n/calendario';
import { LARGO_DE_UN_PASO, type Paso } from '@shared/services/contenido/lider';
import type { TFunction } from 'i18next';

import { lecturasDelGrupoEntre, type CalendarioDelGrupo } from '../models/grupo';
import { capituloDeClave, capitulosDe, escribirLectura, textoDeLectura } from '../models/lectura';

/** Lo que se ha leído hasta la reunión, junto y en el orden de cada libro. */
export function loDeLaSemana(calendario: CalendarioDelGrupo, dia: string): string | null {
  const lecturas = lecturasDelGrupoEntre(calendario, moverDia(dia, -6), dia).flatMap(
    ({ numero }) => calendario.lecturas[numero - 1] ?? [],
  );
  if (lecturas.length === 0) return null;
  // Leyendo los dos testamentos a la vez se alternan: «Génesis 1–3 · Mateo 1 · Génesis 4–6…» no
  // hay quien lo lea. Se junta lo de cada libro.
  const porLibro = new Map<string, string[]>();
  for (const capitulo of lecturas.flatMap(capitulosDe)) {
    const { libro } = capituloDeClave(capitulo);
    porLibro.set(libro, [...(porLibro.get(libro) ?? []), capitulo]);
  }
  return escribirLectura([...porLibro.values()].flat());
}

export interface ReunionDelGrupo {
  /** Lo pone el teléfono al abrir el formulario: volver a guardarla no la repite. */
  readonly id: string;
  readonly titulo: string;
  readonly dia: string;
  /** `HH:MM`, o `null` si no se sabe todavía. */
  readonly hora: string | null;
  /** Con el identificador que les puso la pantalla: guardarla dos veces no los duplica. */
  readonly puntos: readonly Paso[];
}

/** Los puntos que se proponen: qué se ha leído, y de qué hablar. */
export function puntosDeLaReunion(
  t: TFunction,
  calendario: CalendarioDelGrupo,
  dia: string,
): readonly string[] {
  const leido = loDeLaSemana(calendario, dia);
  return [
    ...(leido === null
      ? []
      : [t('planes.grupo.reunion.leido', { lectura: textoDeLectura(t, leido) })]),
    t('planes.grupo.reunion.pregunta1'),
    t('planes.grupo.reunion.pregunta2'),
    t('planes.grupo.reunion.pregunta3'),
  ].map((punto) => punto.slice(0, LARGO_DE_UN_PASO));
}

/** La apunta en la agenda, con sus puntos. Devuelve cuál es. */
export async function apuntarReunion(
  donde: DondeSeGuardan,
  { id, titulo, dia, hora, puntos }: ReunionDelGrupo,
): Promise<string> {
  const cita = await guardarApunte(donde.agenda, {
    id,
    clase: 'cita',
    titulo: titulo.trim().slice(0, LARGO_DEL_TITULO),
    fecha: dia,
    hora,
    fechaFin: null,
    horaFin: null,
    lugar: '',
    personas: [],
    notas: '',
    aviso: null,
    repeticion: null,
    acuerdoDe: '',
    encargadaA: '',
  });
  await cambiarPuntos(
    donde,
    { apunteId: cita.id, dia, titulo: cita.titulo, personas: [] },
    { antes: [], ahora: puntos },
  );
  return cita.id;
}

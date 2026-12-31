// Preparar la reunión del grupo: una cita en la agenda de quien la prepara, con lo que se ha
// leído esa semana y tres preguntas para conversar como puntos por tratar.
//
// Es de esa persona y va cifrada, como toda su agenda. A los demás no les llega nada.
import { guardarApunte } from '@modules/agenda/use-cases/gestionAgenda';
import { cambiarPuntos, type DondeSeGuardan } from '@modules/agenda/use-cases/gestionEncuentros';
import { LARGO_DEL_TITULO } from '@modules/agenda/models/apunte';
import { diaDeLaSemanaDe, moverDia } from '@shared/i18n/calendario';
import { LARGO_DE_UN_PASO, type Paso } from '@shared/services/contenido/lider';
import type { HorarioDeReunion } from '@shared/services/supabase/repositorioOrganizarIglesia';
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

/**
 * La próxima vez que se reúne el grupo, si ha dicho cuándo. `null` si no se sabe: se propone hoy,
 * sin hora.
 *
 * La de hoy cuenta mientras no haya empezado.
 */
export function proximaReunion(
  horario: HorarioDeReunion | null,
  /** Por el reloj de este teléfono: `AAAA-MM-DD` y `HH:MM`. */
  ahora: { readonly dia: string; readonly hora: string },
): { readonly dia: string; readonly hora: string } | null {
  if (horario === null || horario.dias.length === 0) return null;
  const { dias, hora } = horario;
  const yaFue = hora !== null && hora <= ahora.hora;
  for (let dentroDe = yaFue ? 1 : 0; dentroDe <= 7; dentroDe += 1) {
    const dia = moverDia(ahora.dia, dentroDe);
    if (dias.includes(diaDeLaSemanaDe(dia))) return { dia, hora: hora ?? '' };
  }
  return null;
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

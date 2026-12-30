// Los grupos, para quien los lleva: lo que se escribe de ellos y cómo se manda.
import { leerHora } from '@shared/services/notificaciones/programacion';
import type {
  GrupoDeIglesia,
  GrupoNuevo,
  HorarioDeReunion,
} from '@shared/services/supabase/repositorioOrganizarIglesia';

import type { FormularioGrupo } from '../models/organizar';
import { exigirTexto, noVale, oNada } from './loQueSeEscribe';

export const formularioDeGrupo = (
  id: string,
  grupo: GrupoDeIglesia | undefined,
): FormularioGrupo => ({
  id,
  nombre: grupo?.nombre ?? '',
  clase: grupo?.clase ?? 'grupo',
  quienLoLleva: grupo?.quienLoLleva ?? null,
  dias: [...(grupo?.horario?.dias ?? [])],
  hora: grupo?.horario?.hora ?? '',
  lugar: grupo?.horario?.lugar ?? '',
  descripcion: grupo?.descripcion ?? '',
});

function horarioDe({ dias, hora: escrita, lugar }: FormularioGrupo): HorarioDeReunion {
  const hora = escrita.trim() === '' ? null : leerHora(escrita);
  if (hora === null && escrita.trim() !== '') {
    throw noVale('iglesia.organizar.errores.horaMal');
  }
  return { dias, hora, lugar: oNada(lugar) };
}

export const grupoQueSeGuarda = (escrito: FormularioGrupo, iglesiaId: string): GrupoNuevo => ({
  id: escrito.id,
  iglesiaId,
  nombre: exigirTexto(escrito.nombre, 'iglesia.organizar.errores.faltaNombre'),
  clase: escrito.clase,
  quienLoLleva: escrito.quienLoLleva,
  descripcion: oNada(escrito.descripcion),
  horario: horarioDe(escrito),
});

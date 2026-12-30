// Lo que se habló en una cita, cuando hay que elegir entre dos versiones de ella.
//
// Lo escrito se guarda con el día que tenía la cita. Si cada teléfono la llevó a uno, la que se
// queda no sabe del otro, y lo que se escribió allí dejaría de verse sin que nadie lo borrara.
import {
  esquemaContenidoApunte,
  seRepite,
  type ContenidoApunte,
} from '@modules/agenda/models/apunte';
import {
  crearRepositorioAgenda,
  TIPO_AGENDA,
} from '@modules/agenda/repositories/repositorioAgenda';
import { conLosDiasDeOtra } from '@modules/agenda/use-cases/mudanzas';
import { abrirContenido } from '@shared/services/contenido/abrirContenido';
import type { SobreCifrado } from '@shared/services/crypto/tipos';

import type { Decision, DependenciasPorDecidir } from './porDecidir';

type QuedarseCon = Extract<Decision, { readonly clase: 'dosVersiones' }>['quedarseCon'];

interface DosCitas {
  readonly id: string;
  readonly local: ContenidoApunte;
  readonly remota: ContenidoApunte;
}

/**
 * Se llama antes de decidir, que después una de las dos ya no está. Lo que devuelve, cuando ya
 * se ha decidido, apunta en la que se queda los días de la otra.
 */
export async function leerCitaPorDecidir(
  dependencias: DependenciasPorDecidir,
  conflictoId: string,
): Promise<(quedarseCon: QuedarseCon, idDeLaCopia?: string) => Promise<void>> {
  const dos = await lasDos(dependencias, conflictoId);
  return async (quedarseCon, idDeLaCopia) => {
    const id = quedarseCon === 'ambas' ? idDeLaCopia : dos?.id;
    if (dos === null || id === undefined) return;
    const { claveDeDominio, ...lasDemas } = dependencias;
    const agenda = crearRepositorioAgenda({
      ...lasDemas,
      claveAgenda: () => claveDeDominio('agenda'),
    });
    const queda = await agenda.obtener(id);
    if (queda === null) return;
    // Con las dos, en su sitio se queda la de allí, y lo del día de esta va con la copia.
    const otra = quedarseCon === 'local' ? dos.remota : dos.local;
    const vieneDe = conLosDiasDeOtra(queda, { ...otra, id: dos.id });
    if (vieneDe === null) return;
    const { completadaEn } = queda;
    await agenda.guardar({ id, contenido: { ...queda, vieneDe }, completadaEn });
  };
}

async function lasDos(
  dependencias: DependenciasPorDecidir,
  conflictoId: string,
): Promise<DosCitas | null> {
  const { motor, almacen } = dependencias;
  const conflicto = (await motor.conflictosPendientes()).find(({ id }) => id === conflictoId);
  if (conflicto?.tipoEntidad !== TIPO_AGENDA) return null;
  const id = conflicto.entidadId;
  const registro = await almacen.obtener(TIPO_AGENDA, id);

  const abrir = (sobre: SobreCifrado | undefined): ContenidoApunte | null => {
    if (sobre === undefined) return null;
    const abierto = abrirContenido(dependencias, { tipo: TIPO_AGENDA, id, sobre });
    const leido = esquemaContenidoApunte.safeParse(abierto.legible ? abierto.contenido : null);
    return leido.success ? leido.data : null;
  };
  const base = abrir(registro?.base?.sobre);
  const local = abrir(registro?.sobre);
  const remota = abrir(conflicto.sobreRemoto);
  // Si era una serie, el día de cada una puede ser de una vez distinta, y no se juntan.
  if (base === null || seRepite(base) || local === null || remota === null) return null;
  return { id, local, remota };
}

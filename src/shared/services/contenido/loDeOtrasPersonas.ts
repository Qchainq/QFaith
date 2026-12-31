// Lo que este teléfono recuerda de lo que han escrito otras personas: lo que se llevan de una
// lectura en grupo, y lo que enseñan de un acompañamiento. Va cifrado y solo sirve para volver a
// verlo sin red.
//
// Está aquí porque de una persona se puede dejar de recibir desde varios sitios —una oración, una
// lectura, un acompañamiento—, y en todos hay que olvidarlo.
import type { AlmacenLocal } from '@shared/database/tipos';

/** Lo de una de las lecturas de un plan de grupo: quién la ha leído y qué se lleva. */
export const TIPO_LECTURA_VISTA = 'group_reading_seen';

/** Lo que enseña quien acompaña, o quien es acompañado. */
export const TIPO_ACOMPANAMIENTO_VISTO = 'accompaniment_seen';

/**
 * Al dejar de recibir de alguien se olvida todo, y no solo lo suyo: de quién es cada cosa va
 * dentro del sobre, y puede haber escrito en cualquiera. Lo de las demás personas se vuelve a
 * traer al abrir cada lectura.
 */
export const olvidarLoDeOtrasPersonas = (
  almacen: Pick<AlmacenLocal, 'quitarDescargas'>,
): Promise<void> =>
  almacen.quitarDescargas([{ tipo: TIPO_LECTURA_VISTA }, { tipo: TIPO_ACOMPANAMIENTO_VISTO }]);

// Lo que este teléfono recuerda de lo que han escrito otras personas: hoy, lo que se llevan de
// una lectura en grupo. Va cifrado y solo sirve para volver a verlo sin red.
//
// Está aquí porque de una persona se puede dejar de recibir desde dos sitios, una oración o una
// lectura, y en los dos hay que olvidarlo.
import type { AlmacenLocal } from '@shared/database/tipos';

/** Lo de una de las lecturas de un plan de grupo: quién la ha leído y qué se lleva. */
export const TIPO_LECTURA_VISTA = 'group_reading_seen';

/**
 * Al dejar de recibir de alguien se olvida todo, y no solo lo suyo: de quién es cada cosa va
 * dentro del sobre, y puede haber escrito en cualquiera. Lo de las demás personas se vuelve a
 * traer al abrir cada lectura.
 */
export const olvidarLoDeOtrasPersonas = (
  almacen: Pick<AlmacenLocal, 'quitarDescargas'>,
): Promise<void> => almacen.quitarDescargas([{ tipo: TIPO_LECTURA_VISTA }]);

// Dejar de enseñar algo a la otra persona, en el momento.
//
// Quien lo pide cuenta con que sea ya, y quitar nunca enseña de más: no se espera a que lo demás
// esté al día. Lo que no se pueda hacer ahora lo hace la próxima vuelta (`entreDos.ts`).
import { conLimite } from '@shared/services/red/conLimite';

import type { FuentesEntreDos } from './entreDos';

/** Lo que se espera a la red en cada paso. Pasado, se sigue: hay alguien esperando. */
const ESPERA_MS = 3000;

/** `pendiente`: consta aquí, y lo que ve la otra persona cambiará en la próxima vuelta. */
export type LoQueYaSeVe = 'hecho' | 'pendiente';

/** Con lo que lo provoca ya guardado aquí. No falla nunca. */
export async function retirarYa(
  { servidor, subir }: Pick<FuentesEntreDos, 'servidor' | 'subir'>,
  acompanamientoId: string,
): Promise<LoQueYaSeVe> {
  const quitar = (): Promise<void> => servidor.retirarHoja(acompanamientoId);
  const aTiempo = (tarea: () => Promise<void>): Promise<boolean> =>
    conLimite(ESPERA_MS, tarea, () => new Error('Sin respuesta')).then(
      () => true,
      () => false,
    );
  if (!(await aTiempo(quitar))) return 'pendiente';
  // Otro teléfono suyo que no lo supiera ha podido volver a ponerla. Desde que esto está subido
  // ya no puede, y lo que pusiera antes se quita ahora.
  await aTiempo(async () => {
    await subir();
    await quitar();
  });
  return 'hecho';
}

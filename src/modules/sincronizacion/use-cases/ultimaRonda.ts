// Lo último que se hace con una sesión: intentar que lo escrito llegue a la nube.
//
// Quien cierra la sesión porque estrena teléfono espera encontrarlo todo en el otro. Lo de
// los últimos minutos podía no haber subido, y después de salir ya no sube nada.
//
// Se intenta y ya está. Sin red, o si no da tiempo, sigue guardado aquí y subirá cuando la
// misma persona vuelva a entrar.
import { configuracion } from '@shared/constants/configuracion';
import { conLimite } from '@shared/services/red/conLimite';
import type { MotorSincronizacion } from '@shared/services/sync/motorSincronizacion';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';

/** Nunca lanza. Al acabar, el motor queda parado. */
export async function hacerUltimaRonda(
  motor: MotorSincronizacion,
  subirArchivos: () => Promise<unknown>,
): Promise<void> {
  // Los archivos no los cuenta el motor.
  const { porSubir } = useEstadoSincronizacion.getState();
  try {
    await conLimite(
      configuracion.sincronizacion.ultimaRondaMs,
      async () => {
        if (!porSubir && !(await motor.quedaPorSubir())) return;
        await motor.sincronizar();
        await subirArchivos();
        // Lo que se guardó con la ronda ya empezada, y que esos archivos ya están arriba.
        if (await motor.quedaPorSubir()) await motor.sincronizar();
      },
      () => new Error('No ha dado tiempo a subirlo todo'),
    );
  } catch {
    // Salir no puede depender de esto.
  } finally {
    motor.parar();
  }
}

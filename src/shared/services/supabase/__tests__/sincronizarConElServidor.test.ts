// El motor, SQLite y el puerto juntos, contra un PostgREST en memoria.
//
// Cada pieza tiene sus pruebas. Lo de aquí solo se ve con las tres a la vez: qué se pierde
// o se queda atascado cuando la red o el otro teléfono no acompañan.
import { crearEjecutorNodeSqlite } from '@shared/testing/ejecutorNodeSqlite';

import { TIPOS_SINCRONIZADOS } from '../puertoRemotoSupabase';
import { crearAparato, crearPostgrestEnMemoria, filaDe, idDe } from './postgrestEnMemoria';

describe('lo que escribe otro teléfono', () => {
  it('de un tipo que la versión anterior no conocía baja al actualizar', async () => {
    const servidor = crearPostgrestEnMemoria();
    servidor.escribir('agenda_items', filaDe(1, 'cita de la tableta'));
    servidor.escribir('journal_entries', filaDe(2, 'entrada'));
    const ejecutor = crearEjecutorNodeSqlite();
    const tipos = TIPOS_SINCRONIZADOS.filter((tipo) => tipo !== 'agenda_items');
    const anterior = await crearAparato({
      // La de antes ni sabía que existiera esa tabla.
      transporte: ((direccion: string, peticion: RequestInit) =>
        direccion.includes('/agenda_items?')
          ? Promise.resolve({ status: 200, text: async () => '[]' })
          : servidor.transporte(direccion, peticion)) as unknown as typeof fetch,
      tipos,
      ejecutor,
    });
    await anterior.motor.sincronizar();
    expect(await anterior.almacen.obtener('journal_entries', idDe(2))).not.toBeNull();

    const { almacen, motor } = await crearAparato({ transporte: servidor.transporte, ejecutor });
    const { recibidos } = await motor.sincronizar();

    expect(await almacen.obtener('agenda_items', idDe(1))).not.toBeNull();
    // Lo que ya se tenía no cuenta como nuevo.
    expect(recibidos).toBe(1);
  });
});

// El motor, SQLite y el puerto juntos, contra un PostgREST en memoria.
//
// Cada pieza tiene sus pruebas. Lo de aquí solo se ve con las tres a la vez: qué se pierde
// o se queda atascado cuando la red o el otro teléfono no acompañan.
import { crearEjecutorNodeSqlite } from '@shared/testing/ejecutorNodeSqlite';

import { TIPOS_SINCRONIZADOS } from '../puertoRemotoSupabase';
import { crearAparato, crearPostgrestEnMemoria, filaDe, idDe } from './postgrestEnMemoria';

describe('lo que escribe otro teléfono', () => {
  it('mientras este baja lo demás, acaba llegando', async () => {
    let yaEscribio = false;
    let diarioLeido = false;
    const servidor = crearPostgrestEnMemoria((tabla) => {
      if (tabla === 'journal_entries') diarioLeido = true;
      // Sube una entrada y una oración cuando aquí ya se ha leído el diario y todavía no
      // se han leído las oraciones.
      if (tabla !== 'prayers' || !diarioLeido || yaEscribio) return;
      yaEscribio = true;
      servidor.escribir('journal_entries', filaDe(1, 'entrada de la tableta'));
      servidor.escribir('prayers', filaDe(2, 'oración de la tableta', { status: 'active' }));
    });
    servidor.escribir('habits', filaDe(3, 'hay algo que bajar'));
    const { almacen, motor } = await crearAparato({ transporte: servidor.transporte });

    await motor.sincronizar();
    expect(yaEscribio).toBe(true);
    await motor.sincronizar();

    expect(await almacen.obtener('prayers', idDe(2))).not.toBeNull();
    expect(await almacen.obtener('journal_entries', idDe(1))).not.toBeNull();
  });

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

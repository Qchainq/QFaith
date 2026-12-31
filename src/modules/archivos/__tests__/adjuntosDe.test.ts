// Borrar algo que lleva fotos: se van con ello, y solo las suyas.
import { crearRepositorioDiario } from '@modules/diario/repositories/repositorioDiario';
import { crearRepositorioFinanzas } from '@modules/finanzas/repositories/repositorioFinanzas';
import { movimientoEnBlanco } from '@modules/finanzas/use-cases/apuntar';
import { crearRepositorioMemorial } from '@modules/memorial/repositories/repositorioMemorial';
import { crearRepositorioOracion } from '@modules/oracion/repositories/repositorioOracion';
import { crearRepositorioSermones } from '@modules/sermones/repositories/repositorioNotasSermon';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { llaveDePrueba } from '@shared/testing/llave';

import type { OrigenArchivo } from '../models/archivo';
import { crearRepositorioArchivos } from '../repositories/repositorioArchivos';

const usuarioId = 'usuario-1';
const ID = '11111111-1111-4111-8111-111111111111';
const OTRO = '22222222-2222-4222-8222-222222222222';

function montar() {
  const { motor, almacen, almacenamientoLocal, almacenamientoRemoto } = crearSincronizacionDePrueba(
    { usuarioId, remoto: crearServidorEnMemoria() },
  );
  const comun = { motor, almacen, usuarioId, claveHash: () => clavesDerivadas().claveHash };
  const oracion = crearRepositorioOracion({
    ...comun,
    claveOracion: () => claveDeDominio('oracion'),
  });
  const memorial = crearRepositorioMemorial({
    ...comun,
    claveMemorial: () => claveDeDominio('memorial'),
  });
  const sermones = crearRepositorioSermones({
    ...comun,
    claveSermon: () => claveDeDominio('notaSermon'),
  });
  const diario = crearRepositorioDiario({ ...comun, claveDiario: () => claveDeDominio('diario') });
  const finanzas = crearRepositorioFinanzas({
    ...comun,
    clave: () => claveDeDominio('finanzas'),
  });
  return {
    archivos: crearRepositorioArchivos({
      ...comun,
      local: almacenamientoLocal,
      remoto: almacenamientoRemoto,
      claveMedios: () => claveDeDominio('medios'),
      claveEnvoltorio: () => clavesDerivadas().claveEnvoltorio,
    }),
    journal: {
      guardar: (id: string) =>
        diario.guardar({
          id,
          titulo: 'a',
          cuerpo: 'b',
          etiquetas: [],
          tipo: 'general',
          fecha: '2026-08-01',
        }),
      eliminar: diario.eliminar,
    },
    prayer: {
      guardar: (id: string) => oracion.guardar({ id, titulo: 'a', detalle: '', personas: [] }),
      eliminar: oracion.eliminar,
    },
    memorial: {
      guardar: (id: string) => memorial.guardar({ id, titulo: 'a', relato: '', personas: [] }),
      eliminar: memorial.eliminar,
    },
    sermon_note: {
      guardar: (id: string) =>
        sermones.guardarNota({ id, titulo: '', texto: 'a', destacados: [], pasajes: [] }),
      eliminar: sermones.eliminarNota,
    },
    finance: {
      guardar: (id: string) =>
        finanzas.guardar({ id, contenido: movimientoEnBlanco('COP', '2026-08-01') }),
      eliminar: finanzas.eliminar,
    },
  };
}

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo(usuarioId);
  await inicializarCuenta({ usuarioId, llave: llaveDePrueba() });
});

it.each<[OrigenArchivo]>([['journal'], ['prayer'], ['memorial'], ['sermon_note'], ['finance']])(
  '%s se lleva los suyos al borrarse, y deja los de otro',
  async (origen) => {
    const { archivos, [origen]: modulo } = montar();
    for (const origenId of [ID, OTRO]) {
      await modulo.guardar(origenId);
      await archivos.adjuntar({
        origen,
        origenId,
        tipo: 'application/pdf',
        nombre: '',
        contenido: new TextEncoder().encode('algo'),
      });
    }

    await modulo.eliminar(ID);

    expect(await archivos.deOrigen(origen, ID)).toHaveLength(0);
    expect(await archivos.deOrigen(origen, OTRO)).toHaveLength(1);
  },
);

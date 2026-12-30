// Los avisos de los eventos de la iglesia: qué queda en pie cuando ella cambia algo, y que lo
// guardado no le cuente nada a nadie.
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import {
  crearClaveContenido,
  derivarClaves,
  generarClaveMaestra,
} from '@shared/services/crypto/servicioCriptografia';

import { avisoPara, type AvisoDeEvento } from '../models/avisoDeEvento';
import {
  crearRepositorioAvisosDeEventos,
  TIPO_AVISOS_DE_EVENTOS,
} from '../repositories/repositorioAvisosDeEventos';
import {
  antelacionesATiempo,
  avisosAlDia,
  comoCita,
  conAvisoDe,
  pedidoDeEvento,
  type LoAnunciado,
} from '../use-cases/avisosDeEventos';
import { recordatoriosDeAgenda } from '../use-cases/recordatoriosDeAgenda';

const AHORA = new Date('2026-08-30T17:00:00.000Z');
/** Las dos de la tarde del martes en Bogotá. */
const EVENTO = {
  id: 'vigilia',
  iglesiaId: 'iglesia-1',
  comienzaEn: '2026-09-01T19:00:00.000Z',
  estado: 'scheduled',
  inscrito: true,
} as const satisfies LoAnunciado[number];
const EL_DIA_ANTES = avisoPara(EVENTO, 'dia');

describe('cuándo suena', () => {
  it('un día antes a la misma hora, o una hora antes, como lo demás de la agenda', () => {
    const cuando = (aviso: AvisoDeEvento) => {
      const pedido = pedidoDeEvento(aviso, AHORA);
      expect(pedido).toMatchObject({ categoria: 'agenda', ruta: 'Iglesia', entidadId: 'vigilia' });
      return pedido?.recordatorio;
    };
    expect(cuando(EL_DIA_ANTES)).toEqual({
      minutoDelDia: 14 * 60,
      repeticion: { tipo: 'unica', fecha: '2026-08-31' },
    });
    expect(cuando(avisoPara(EVENTO, 'hora'))).toEqual({
      minutoDelDia: 13 * 60,
      repeticion: { tipo: 'unica', fecha: '2026-09-01' },
    });
  });

  it('va con lo demás de la agenda, por orden', () => {
    const [primero] = recordatoriosDeAgenda(
      { apuntes: [], eventos: [comoCita(EL_DIA_ANTES)] },
      AHORA,
    );
    expect(primero?.ruta).toBe('Iglesia');
  });

  it('solo se ofrece lo que todavía llega a tiempo', () => {
    const faltan = (horas: number) =>
      antelacionesATiempo(new Date(AHORA.getTime() + horas * 3_600_000).toISOString(), AHORA);
    expect(faltan(25)).toEqual(['dia', 'hora']);
    expect(faltan(24)).toEqual(['hora']);
    expect(faltan(1)).toEqual([]);
  });
});

describe('cuando la iglesia cambia algo', () => {
  const PUESTOS = [EL_DIA_ANTES];
  const tras = (cambio: Partial<LoAnunciado[number]>) =>
    avisosAlDia(PUESTOS, 'iglesia-1', [{ ...EVENTO, ...cambio }]);

  it('si todo sigue igual son los mismos, y no se vuelve a escribir', () => {
    expect(tras({})).toBe(PUESTOS);
  });

  it('se cancela, o se deja la plaza: se quita', () => {
    expect(tras({ estado: 'cancelled' })).toEqual([]);
    expect(tras({ inscrito: false })).toEqual([]);
  });

  it('cambia de hora: el aviso va con él', () => {
    expect(tras({ comienzaEn: '2026-09-02T19:00:00.000Z' })).toEqual([
      { ...EL_DIA_ANTES, comienzaEn: '2026-09-02T19:00:00.000Z' },
    ]);
  });

  it('ya no está, o ya no se está en la iglesia: se quita', () => {
    expect(avisosAlDia(PUESTOS, 'iglesia-1', [])).toEqual([]);
    expect(avisosAlDia(PUESTOS, 'iglesia-1', null)).toEqual([]);
  });

  it('lo de otra iglesia no se toca: de esa no se sabe nada', () => {
    expect(avisosAlDia(PUESTOS, 'iglesia-2', null)).toBe(PUESTOS);
  });
});

it('de cada evento hay uno; al cambiarlo se olvidan los que ya pasaron', () => {
  const pasado = avisoPara({ ...EVENTO, id: 'retiro', comienzaEn: '2026-08-01T19:00:00Z' }, 'dia');
  const una = avisoPara(EVENTO, 'hora');

  expect(conAvisoDe([pasado, EL_DIA_ANTES], 'vigilia', una, AHORA)).toEqual([una]);
  expect(conAvisoDe([una], 'vigilia', null, AHORA)).toEqual([]);
});

describe('lo guardado', () => {
  const { claveHash } = derivarClaves(generarClaveMaestra());
  const CLAVE = crearClaveContenido('agenda');
  const deLaCuenta = (almacen = crearAlmacenEnMemoria(), usuarioId = 'marta') => ({
    almacen,
    avisos: crearRepositorioAvisosDeEventos({
      almacen,
      usuarioId,
      claveAgenda: () => CLAVE,
      claveHash: () => claveHash,
    }),
  });

  it('en claro no se ve de qué evento ni de qué iglesia, ni cuántos son', async () => {
    const { almacen, avisos } = deLaCuenta();
    await avisos.cambiar(() => [EL_DIA_ANTES, avisoPara({ ...EVENTO, id: 'cena' }, 'hora')]);

    const guardado = await almacen.listarDescargas(TIPO_AVISOS_DE_EVENTOS);
    expect(guardado).toHaveLength(1);
    expect(JSON.stringify(guardado)).not.toMatch(/vigilia|cena|iglesia-1|2026-09/);
    expect(await avisos.listar()).toHaveLength(2);
    expect(await deLaCuenta(almacen, 'ana').avisos.listar()).toEqual([]);
  });

  it('sin ninguno no queda nada', async () => {
    const { almacen, avisos } = deLaCuenta();
    await avisos.cambiar(() => [EL_DIA_ANTES]);
    await avisos.cambiar(() => []);

    expect(await almacen.listarDescargas(TIPO_AVISOS_DE_EVENTOS)).toEqual([]);
  });

  it('con la aplicación bloqueada no se dice que no haya ninguno', async () => {
    const { almacen, avisos } = deLaCuenta();
    await avisos.cambiar(() => [EL_DIA_ANTES]);
    const bloqueado = crearRepositorioAvisosDeEventos({
      almacen,
      usuarioId: 'marta',
      claveAgenda: () => {
        throw new Error('bloqueado');
      },
      claveHash: () => claveHash,
    });
    await expect(bloqueado.listar()).rejects.toThrow('bloqueado');
  });
});

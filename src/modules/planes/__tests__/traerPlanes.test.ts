// Qué se baja, qué se vuelve a pedir y qué se deja en paz.
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import type { AlmacenLocal } from '@shared/database/tipos';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { llaveDePrueba } from '@shared/testing/llave';

import type { DiaPlan, EstadoInscripcion, Inscripcion, Plan } from '../models/plan';
import {
  crearRepositorioPlanesGuardados,
  TIPO_PLAN_GUARDADO,
} from '../repositories/repositorioPlanesGuardados';
import { traerPlanes } from '../use-cases/traerPlanes';
import { inscripcionDePrueba, planPropioDePrueba } from './planesDePrueba';

const USUARIO = 'usuario-1';
const HOY = '2026-08-10T12:00:00.000Z';
const hace = (horas: number): string =>
  new Date(Date.parse(HOY) - horas * 60 * 60 * 1000).toISOString();

const plan = (id: string, extra: Partial<Plan> = {}): Plan => ({
  id,
  autor: 'qfaith',
  titulo: `Plan ${id}`,
  descripcion: '',
  idioma: 'es',
  dias: 2,
  esDePago: false,
  ...extra,
});
const dia = (
  planId: string,
  numero: number,
  contenido = `Día ${numero} de ${planId}`,
): DiaPlan => ({
  id: `${planId}-${numero}`,
  planId,
  numero,
  titulo: '',
  contenido,
  // Una con versículos y otra sin ellos: lo que no está no puede volver como nulo.
  referencias: [
    { libro: 'PSA', capitulo: 23 },
    { libro: 'MAT', capitulo: 6, versiculoInicial: 25, versiculoFinal: 34 },
  ],
  preguntas: ['¿Qué te llevas?'],
});
const inscripcion = (planId: string, estado: EstadoInscripcion = 'active'): Inscripcion =>
  inscripcionDePrueba({ id: `inscripcion-${planId}-${estado}`, planId, estado });

let almacen: AlmacenLocal;
beforeEach(async () => {
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  almacen = crearAlmacenEnMemoria();
});

const guardadosDe = (usuarioId: string) =>
  crearRepositorioPlanesGuardados({
    almacen,
    usuarioId,
    clavePlanes: () => claveDeDominio('planes'),
    claveHash: () => clavesDerivadas().claveHash,
  });

function montar(publicados: readonly Plan[]) {
  const guardados = guardadosDe(USUARIO);
  const catalogo = {
    planesPorId: jest.fn(async (ids: readonly string[]) =>
      publicados.filter(({ id }) => ids.includes(id)),
    ),
    dias: jest.fn(async (id: string): Promise<readonly DiaPlan[]> => [dia(id, 1), dia(id, 2)]),
  };
  return {
    guardados,
    catalogo,
    traer: (...inscripciones: readonly Inscripcion[]) =>
      traerPlanes({ inscripciones, catalogo, guardados, ahora: () => new Date(HOY) }),
  };
}

describe('lo que falta', () => {
  it('se baja entero y vuelve tal cual', async () => {
    const { traer, guardados } = montar([plan('a')]);

    await traer(inscripcion('a'));

    expect((await guardados.listar()).get('a')).toEqual({
      plan: plan('a'),
      dias: [dia('a', 1), dia('a', 2)],
      descargadoEn: HOY,
    });
  });

  it('también el de un plan terminado: su título hace falta en la lista', async () => {
    const { traer, guardados } = montar([plan('a')]);

    await traer(inscripcion('a', 'completed'));

    expect((await guardados.listar()).has('a')).toBe(true);
  });

  it('seguir dos veces el mismo plan lo baja una', async () => {
    const { traer, catalogo } = montar([plan('a')]);

    await traer(inscripcion('a', 'completed'), inscripcion('a'));

    expect(catalogo.planesPorId).toHaveBeenCalledWith(['a']);
    expect(catalogo.dias).toHaveBeenCalledTimes(1);
  });

  it('que uno falle no deja sin los demás, y se sabe', async () => {
    const { traer, catalogo, guardados } = montar([plan('a'), plan('b')]);
    catalogo.dias.mockRejectedValueOnce(new Error('se cortó'));

    await expect(traer(inscripcion('a'), inscripcion('b'))).rejects.toThrow('se cortó');

    expect([...(await guardados.listar()).keys()]).toEqual(['b']);
  });

  it('uno a medida no se le pide a nadie', async () => {
    const { traer, catalogo } = montar([plan('a')]);

    await traer(inscripcion('a'), inscripcionDePrueba({ propio: planPropioDePrueba() }));

    expect(catalogo.planesPorId).toHaveBeenCalledWith(['a']);
  });

  it('lo que ya no se publica y nunca se tuvo no se guarda ni es un fallo', async () => {
    const { traer, guardados } = montar([]);

    await traer(inscripcion('a'));

    expect((await guardados.listar()).size).toBe(0);
  });
});

describe('lo que ya está', () => {
  const conCopia = async (descargadoEn: string, publicados: readonly Plan[] = [plan('a')]) => {
    const todo = montar(publicados);
    await todo.guardados.guardar({
      plan: plan('a'),
      dias: [dia('a', 1, 'con una errata')],
      descargadoEn,
    });
    return todo;
  };

  it('no se vuelve a pedir el mismo día', async () => {
    const { traer, catalogo } = await conCopia(hace(23));

    await traer(inscripcion('a'));

    expect(catalogo.planesPorId).toHaveBeenCalledWith([]);
    expect(catalogo.dias).not.toHaveBeenCalled();
  });

  it.each([
    ['lleva más de un día', hace(25)],
    ['dice ser del futuro, porque el reloj se movió', hace(-48)],
  ])('si %s, se pone al día', async (_caso, descargadoEn) => {
    const corregido = plan('a', { titulo: 'Plan a, corregido' });
    const { traer, guardados } = await conCopia(descargadoEn, [corregido]);

    await traer(inscripcion('a', 'paused'));

    expect((await guardados.listar()).get('a')).toEqual({
      plan: corregido,
      dias: [dia('a', 1), dia('a', 2)],
      descargadoEn: HOY,
    });
  });

  it.each(['completed', 'abandoned'] as const)('un plan %s se queda como está', async (estado) => {
    const { traer, catalogo } = await conCopia(hace(500));

    await traer(inscripcion('a', estado));

    expect(catalogo.dias).not.toHaveBeenCalled();
  });

  it('si no se puede pedir, sigue lo que había', async () => {
    const { traer, catalogo, guardados } = await conCopia(hace(500));
    catalogo.dias.mockRejectedValue(new Error('sin red'));

    await expect(traer(inscripcion('a'))).rejects.toThrow('sin red');

    expect((await guardados.listar()).get('a')?.dias).toEqual([dia('a', 1, 'con una errata')]);
  });

  it('si deja de publicarse se van sus días y se queda el título', async () => {
    const { traer, catalogo, guardados } = await conCopia(hace(500), []);
    // Lo decide la política del servidor: a quien no puede verlo no le devuelve nada.
    catalogo.dias.mockResolvedValue([]);

    await traer(inscripcion('a'));

    expect((await guardados.listar()).get('a')).toEqual({
      plan: plan('a'),
      dias: [],
      descargadoEn: HOY,
    });
  });
});

describe('una copia que no se puede abrir', () => {
  it('cuenta como que no está', async () => {
    const { traer, guardados } = montar([plan('a')]);
    await traer(inscripcion('a'));
    const [descarga] = await almacen.listarDescargas(TIPO_PLAN_GUARDADO);
    if (descarga === undefined) throw new Error('No se guardó');
    await almacen.guardarDescargas([{ ...descarga, id: 'b' }]);

    expect([...(await guardados.listar()).keys()]).toEqual(['a']);
  });

  it('ni la de otra persona', async () => {
    const { traer } = montar([plan('a')]);
    await traer(inscripcion('a'));

    expect((await guardadosDe('usuario-2').listar()).size).toBe(0);
  });

  it('con la aplicación bloqueada no se confunde con que no haya nada', async () => {
    const { traer, catalogo } = montar([plan('a')]);
    await traer(inscripcion('a'));
    catalogo.planesPorId.mockClear();
    bloquear();

    await expect(traer(inscripcion('a'))).rejects.toThrow();

    expect(catalogo.planesPorId).not.toHaveBeenCalled();
  });
});

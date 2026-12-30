// El servicio que convierte la política en avisos.
//
// Se prueba con un teléfono de mentira que anota lo que se le pide, porque lo
// que importa no es que llame al sistema operativo sino **qué le pide y qué
// no**: un aviso de más a las tres de la mañana, o uno que sigue sonando
// después de cerrar sesión, son fallos que solo se ven mirando esa lista.
import { diaDe } from '@shared/i18n/fechas';

import { LIMITES_MAXIMOS, SILENCIO_POR_DEFECTO } from '../politica';
import { DIAS_POR_DELANTE, type Repeticion } from '../programacion';
import {
  crearServicioNotificaciones,
  PREFERENCIAS_POR_DEFECTO,
  type Preferencias,
  type RecordatorioPedido,
} from '../servicioNotificaciones';
import { puertoDePrueba } from './puertoDePrueba';

const ENCENDIDAS: Preferencias = { ...PREFERENCIAS_POR_DEFECTO, activas: true };

const pedir = (
  entidadId: string,
  minutoDelDia = 10 * 60,
  repeticion: Repeticion = { tipo: 'diaria' },
): RecordatorioPedido => ({
  entidadId,
  categoria: 'habito',
  recordatorio: { minutoDelDia, repeticion },
  ruta: 'Habitos',
});

function montar() {
  const telefono = puertoDePrueba();
  return { ...telefono, servicio: crearServicioNotificaciones(telefono.puerto) };
}

describe('lo que se programa', () => {
  it('uno diario es un solo aviso que se repite', async () => {
    const { servicio, programados } = montar();

    await servicio.reprogramar([pedir('a')], ENCENDIDAS);

    expect([...programados.values()]).toEqual([
      expect.objectContaining({
        minutoDelDia: 600,
        cadencia: { tipo: 'diaria' },
        ruta: 'Habitos',
        entidadId: 'a',
      }),
    ]);
  });

  it('con días elegidos hay uno por día, y ninguno pisa a otro', async () => {
    const { servicio, programados } = montar();

    await servicio.reprogramar([pedir('a', 600, { tipo: 'semanal', dias: [1, 4] })], ENCENDIDAS);

    expect([...programados.values()].map(({ cadencia }) => cadencia)).toEqual([
      { tipo: 'semanal', dia: 1 },
      { tipo: 'semanal', dia: 4 },
    ]);
  });

  it('el aviso no lleva ni una palabra escrita por la persona', async () => {
    // Lo que llega al sistema operativo son claves de un catálogo cerrado.
    const { servicio, programados } = montar();

    await servicio.reprogramar([pedir('a')], { ...ENCENDIDAS, detalle: 'area' });

    const aviso = [...programados.values()][0];
    expect(aviso?.claveTitulo).toBe('notificaciones.visible.habito.titulo');
    expect(aviso?.claveCuerpo).toBe('notificaciones.visible.habito.cuerpo');
  });

  it('con la vista previa apagada ni siquiera dice de qué módulo es', async () => {
    const { servicio, programados } = montar();

    await servicio.reprogramar([pedir('a')], ENCENDIDAS);

    expect([...programados.values()][0]?.claveTitulo).toBe(
      'notificaciones.visible.generico.manana',
    );
  });

  it('saluda según la hora a la que suena, y no según la de ahora', async () => {
    const { servicio, programados } = montar();

    await servicio.reprogramar(
      [pedir('a', 9 * 60), pedir('b', 15 * 60), pedir('c', 20 * 60)],
      ENCENDIDAS,
    );

    expect([...programados.values()].map(({ claveTitulo }) => claveTitulo)).toEqual([
      'notificaciones.visible.generico.manana',
      'notificaciones.visible.generico.tarde',
      'notificaciones.visible.generico.noche',
    ]);
  });
});

describe('el de muestra', () => {
  const A_MEDIANOCHE = new Date(2026, 8, 5, 0, 20);

  it('es como uno de la agenda, y llega aunque sea hora de silencio', async () => {
    const { servicio, deMuestra } = montar();

    await servicio.probar('generico', A_MEDIANOCHE);
    await servicio.probar('area', A_MEDIANOCHE);

    expect(deMuestra).toEqual([
      {
        claveTitulo: 'notificaciones.visible.generico.noche',
        claveCuerpo: 'notificaciones.visible.generico.cuerpo',
        minutoDelDia: 20,
      },
      {
        claveTitulo: 'notificaciones.visible.agenda.titulo',
        claveCuerpo: 'notificaciones.visible.agenda.cuerpo',
        minutoDelDia: 20,
      },
    ]);
  });
});

describe('reprogramar deja exactamente lo que toca', () => {
  it('dos veces lo mismo no duplica', async () => {
    const { servicio, programados } = montar();

    await servicio.reprogramar([pedir('a')], ENCENDIDAS);
    await servicio.reprogramar([pedir('a')], ENCENDIDAS);

    expect(programados.size).toBe(1);
  });

  it('cambiar la hora no deja sonando la de antes', async () => {
    const { servicio, programados } = montar();

    await servicio.reprogramar([pedir('a', 600)], ENCENDIDAS);
    await servicio.reprogramar([pedir('a', 660)], ENCENDIDAS);

    expect([...programados.values()].map(({ minutoDelDia }) => minutoDelDia)).toEqual([660]);
  });

  it('al encender la vista previa cambia también el texto de los que ya estaban', async () => {
    const { servicio, programados } = montar();

    await servicio.reprogramar([pedir('a')], ENCENDIDAS);
    await servicio.reprogramar([pedir('a')], { ...ENCENDIDAS, detalle: 'area' });

    expect([...programados.values()][0]?.claveTitulo).toContain('.habito.');
  });

  it('con el interruptor apagado se retira lo que hubiera', async () => {
    const { servicio, programados } = montar();

    await servicio.reprogramar([pedir('a')], ENCENDIDAS);
    await servicio.reprogramar([pedir('a')], { ...ENCENDIDAS, activas: false });

    expect(programados.size).toBe(0);
  });

  it('apagar un tipo retira los suyos y deja los demás', async () => {
    const { servicio, programados } = montar();
    const pedidos = [pedir('a'), { ...pedir('b'), categoria: 'agenda' } as const];

    await servicio.reprogramar(pedidos, ENCENDIDAS);
    await servicio.reprogramar(pedidos, { ...ENCENDIDAS, apagadas: new Set(['habito']) });

    expect([...programados.values()]).toEqual([
      expect.objectContaining({ entidadId: 'b', categoria: 'agenda' }),
    ]);
    expect([...programados.values()][0]?.junto).toBeUndefined();
  });

  it('cambiar de día no deja sonando el de antes', async () => {
    const { servicio, programados } = montar();
    const dentroDe = (dias: number): Repeticion => ({
      tipo: 'unica',
      fecha: new Date(Date.now() + dias * 86_400_000).toISOString().slice(0, 10),
    });

    await servicio.reprogramar([pedir('a', 600, dentroDe(1))], ENCENDIDAS);
    await servicio.reprogramar([pedir('a', 600, dentroDe(2))], ENCENDIDAS);

    expect([...programados.values()].map(({ cadencia }) => cadencia)).toEqual([dentroDe(2)]);
  });

  it('al quitar uno de dos que iban juntos, el otro se queda con su propio aviso', async () => {
    const { servicio, programados } = montar();

    await servicio.reprogramar([pedir('a'), pedir('b')], ENCENDIDAS);
    expect(programados.size).toBe(1);
    await servicio.reprogramar([pedir('b')], ENCENDIDAS);

    expect([...programados.keys()]).toEqual(['qfaith/aviso/b/diaria']);
  });

  it('desmarcar lo de hoy lo deja como estaba, sin restos de los sueltos', async () => {
    const { servicio, programados } = montar();
    const hoy = diaDe(new Date().toISOString());
    // Aún no ha sonado, sea la hora que sea al pasar la prueba.
    const tarde = { ...ENCENDIDAS, silencio: { desdeMinuto: 0, hastaMinuto: 0 } };

    await servicio.reprogramar([{ ...pedir('a', 1439), hechoEl: hoy }], tarde);
    expect(programados.size).toBe(6 + Math.floor((DIAS_POR_DELANTE - 1) / 7));
    await servicio.reprogramar([pedir('a', 1439)], tarde);

    expect([...programados.keys()]).toEqual(['qfaith/aviso/a/diaria']);
  });

  it('al cerrar sesión no queda ninguno, tampoco los que estaban a medias', async () => {
    const { servicio, programados } = montar();

    const enMarcha = servicio.reprogramar([pedir('a'), pedir('b')], ENCENDIDAS);
    await servicio.olvidarTodo();
    await enMarcha;

    expect(programados.size).toBe(0);
  });

  it('un fallo del sistema se cuenta, y no atasca lo siguiente', async () => {
    const { servicio, puerto, programados } = montar();
    jest.spyOn(puerto, 'programados').mockRejectedValueOnce(new Error('ocupado'));

    await expect(servicio.reprogramar([pedir('a')], ENCENDIDAS)).rejects.toThrow('ocupado');
    await servicio.reprogramar([pedir('a')], ENCENDIDAS);

    expect(programados.size).toBe(1);
  });
});

it('consultar el permiso no lo pide', async () => {
  const { servicio, telefono } = montar();

  await servicio.permiso();
  expect(telefono.preguntas).toBe(0);
  await servicio.pedirPermiso();
  expect(telefono.preguntas).toBe(1);
});

it('las preferencias nacen apagadas y discretas', () => {
  expect(PREFERENCIAS_POR_DEFECTO).toEqual({
    activas: false,
    apagadas: new Set(),
    detalle: 'generico',
    silencio: SILENCIO_POR_DEFECTO,
    limites: LIMITES_MAXIMOS,
    aceptaPromocionales: false,
  });
});

// El servicio que convierte la política en avisos.
//
// Se prueba con un teléfono de mentira que anota lo que se le pide, porque lo
// que importa no es que llame al sistema operativo sino **qué le pide y qué
// no**: un aviso de más a las tres de la mañana, o uno que sigue sonando
// después de cerrar sesión, son fallos que solo se ven mirando esa lista.
import { LIMITES_MAXIMOS, SILENCIO_POR_DEFECTO } from '../politica';
import type { Repeticion } from '../programacion';
import {
  crearServicioNotificaciones,
  decidirAvisos,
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
      'notificaciones.visible.generico.titulo',
    );
  });
});

describe('la política manda', () => {
  const motivos = (pedidos: readonly RecordatorioPedido[], preferencias = ENCENDIDAS) =>
    decidirAvisos(pedidos, preferencias).map(({ motivo }) => motivo?.split('.').pop() ?? 'suena');

  it('en horario de silencio no suena, y se dice por qué', () => {
    expect(motivos([pedir('a', 23 * 60), pedir('b')])).toEqual(['enSilencio', 'suena']);
  });

  it('como mucho tres al día, y los que ya estaban van primero', () => {
    const cuatro = ['a', 'b', 'c', 'd'].map((id) => pedir(id));

    expect(motivos(cuatro)).toEqual(['suena', 'suena', 'suena', 'limiteAlcanzado']);
  });

  it('el máximo es por día: los de días distintos no se estorban', () => {
    const uno = { ...ENCENDIDAS, limites: { ...LIMITES_MAXIMOS, espiritualesAlDia: 1 } };

    expect(
      motivos(
        [
          pedir('lunes', 600, { tipo: 'semanal', dias: [1] }),
          pedir('martes', 600, { tipo: 'semanal', dias: [2] }),
          pedir('lunesYJueves', 600, { tipo: 'semanal', dias: [1, 4] }),
          // El día 15 puede caer en lunes, así que cuenta en todos.
          pedir('mensual', 600, { tipo: 'mensual', dia: 15 }),
        ],
        uno,
      ),
    ).toEqual(['suena', 'suena', 'limiteAlcanzado', 'limiteAlcanzado']);
  });

  it('uno que no va a sonar no gasta el sitio de otro', () => {
    const uno = { ...ENCENDIDAS, limites: { ...LIMITES_MAXIMOS, espiritualesAlDia: 1 } };

    expect(motivos([pedir('noche', 23 * 60), pedir('b')], uno)).toEqual(['enSilencio', 'suena']);
  });

  it.each([1440, -30, 600.5, Number.NaN])('un minuto imposible (%s) no suena', (minuto) => {
    expect(motivos([pedir('a', minuto)])).toEqual(['horaInvalida']);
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
    detalle: 'generico',
    silencio: SILENCIO_POR_DEFECTO,
    limites: LIMITES_MAXIMOS,
    aceptaPromocionales: false,
  });
});

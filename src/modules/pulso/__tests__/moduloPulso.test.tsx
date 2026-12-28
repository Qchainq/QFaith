// Pulso Espiritual, con el almacén, el motor y el cifrado reales.
//
// Lo que se comprueba con más cuidado es lo que **no** hace: no cuenta días,
// no puntúa, no dice que un estado sea peor que otro, y no deja que el
// servidor sepa por qué alguien se siente como se siente.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import type { PorSeguir } from '@shared/navigation/tipos';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';

import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import {
  bloquear,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import { renderizar } from '@shared/testing/renderizar';
import { llaveDePrueba } from '@shared/testing/llave';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import es from '@shared/i18n/locales/es.json';

import { acompanamientoDe, ESTADOS_PULSO, fechaDeHoy } from '../models/pulso';
import { PulsoContenedor } from '../screens/PulsoContenedor';

const USUARIO = 'usuario-1';
const HOY = '2026-08-03';
let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo();
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });

  const almacen = crearAlmacenEnMemoria();
  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({
    almacen,
    usuarioId: USUARIO,
    remoto: servidor,
    dispositivoId: 'dispositivo-1',
  });
});

const construir = async (): Promise<Sincronizacion> => sincronizacion;
const elDia = (hoy: string, porSeguir?: PorSeguir) => (
  <ProveedorSincronizacion usuarioId={USUARIO} dispositivoId="dispositivo-1" construir={construir}>
    <PulsoContenedor hoy={hoy} porSeguir={porSeguir} />
  </ProveedorSincronizacion>
);
const montar = (hoy = HOY, porSeguir?: PorSeguir) => renderizar(elDia(hoy, porSeguir));

describe('la pregunta', () => {
  it('dice que se puede saltar antes de que nadie responda', async () => {
    montar();

    // Una pregunta diaria que uno siente que debe contestar deja de ser una
    // pregunta.
    expect(await screen.findByText('¿Cómo está tu corazón hoy?')).toBeTruthy();
    expect(screen.getByText('Puedes saltarlo. No pasa nada.')).toBeTruthy();
  });

  it('ofrece los nueve estados del Documento 6', async () => {
    montar();
    await screen.findByText('¿Cómo está tu corazón hoy?');

    for (const etiqueta of [
      'En paz',
      'Agradecido',
      'Ansioso',
      'Triste',
      'Cansado',
      'Tentado',
      'Confundido',
      'Necesito dirección',
      'Alejado de Dios',
    ]) {
      expect(screen.getByRole('button', { name: etiqueta })).toBeTruthy();
    }
  });

  it('no se puede guardar sin elegir: la respuesta es de la persona', async () => {
    montar();
    const guardar = await screen.findByRole('button', { name: 'Guardar' });

    expect(guardar.props.accessibilityState?.disabled).toBe(true);
  });
});

describe('responder', () => {
  it('una nota que no cabe dice por qué, y al acortarla se guarda', async () => {
    montar();
    fireEvent.press(await screen.findByRole('button', { name: 'Cansado' }));
    const campo = screen.getByLabelText(es.pulso.campoNota);
    fireEvent.changeText(campo, 'a'.repeat(2001));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText(es.pulso.errores.notaLarga)).toBeTruthy();
    expect(await sincronizacion.almacen.listar('spiritual_pulses')).toEqual([]);

    fireEvent.changeText(campo, 'a'.repeat(2000));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Hoy dijiste que estás así:')).toBeTruthy();
  });

  it('guarda y muestra el acompañamiento de ese estado', async () => {
    montar();

    fireEvent.press(await screen.findByRole('button', { name: 'Cansado' }));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Hoy dijiste que estás así:')).toBeTruthy();
    expect(screen.getByText('Mateo 11:28')).toBeTruthy();
    expect(screen.getByText(/El cansancio no se resuelve con más esfuerzo/)).toBeTruthy();
  });

  it('responder otra vez corrige, no acumula', async () => {
    // Sin esto, dos respuestas del mismo día dejarían dos filas y ninguna
    // sabría cuál vale.
    montar();

    fireEvent.press(await screen.findByRole('button', { name: 'Triste' }));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await screen.findByText('Hoy dijiste que estás así:');

    fireEvent.press(screen.getByRole('button', { name: 'Cambiar mi respuesta' }));
    fireEvent.press(await screen.findByRole('button', { name: 'En paz' }));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(async () =>
      expect(await sincronizacion.almacen.listar('spiritual_pulses')).toHaveLength(1),
    );
    expect(await screen.findByText('En paz')).toBeTruthy();
  });

  it('quien no quería cambiarla vuelve a lo que respondió, sin perderlo', async () => {
    montar();
    fireEvent.press(await screen.findByRole('button', { name: 'Triste' }));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Cambiar mi respuesta' }));
    fireEvent.press(await screen.findByRole('button', { name: 'En paz' }));

    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));

    expect(await screen.findByText('Hoy dijiste que estás así:')).toBeTruthy();
    expect(screen.getByText('Triste')).toBeTruthy();
  });

  it('al cambiar el estado, la nota que ya había sigue ahí', async () => {
    // Abrir en blanco la borraba al guardar, sin decirlo.
    montar();
    fireEvent.press(await screen.findByRole('button', { name: 'Triste' }));
    fireEvent.changeText(screen.getByLabelText(/contar por qué/), 'Ha sido una semana larga.');
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    fireEvent.press(await screen.findByRole('button', { name: 'Cambiar mi respuesta' }));
    expect(await screen.findByDisplayValue('Ha sido una semana larga.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Triste' }).props.accessibilityState?.selected).toBe(
      true,
    );
    fireEvent.press(screen.getByRole('button', { name: 'En paz' }));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Hoy dijiste que estás así:')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Cambiar mi respuesta' }));
    expect(await screen.findByDisplayValue('Ha sido una semana larga.')).toBeTruthy();
  });

  it('una nota que no se abre se dice, y cambiar la respuesta no la borra', async () => {
    montar();
    fireEvent.press(await screen.findByRole('button', { name: 'Triste' }));
    fireEvent.changeText(screen.getByLabelText(/contar por qué/), 'Ha sido una semana larga.');
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await screen.findByText('Hoy dijiste que estás así:');
    screen.unmount();

    const [guardado] = await sincronizacion.almacen.listar('spiritual_pulses');
    if (guardado === undefined) throw new Error('No se guardó');
    const sobre = { ...guardado.sobre, keyId: 'una-clave-de-antes' };
    await sincronizacion.almacen.guardar({ ...guardado, sobre });

    montar();
    fireEvent.press(await screen.findByRole('button', { name: 'Cambiar mi respuesta' }));
    expect(await screen.findByText(/^Lo que contaste no se puede abrir/)).toBeTruthy();
    expect(screen.queryByLabelText(/contar por qué/)).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'En paz' }));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    await screen.findByText('Hoy dijiste que estás así:');
    expect(await screen.findByText('En paz')).toBeTruthy();
    const [despues] = await sincronizacion.almacen.listar('spiritual_pulses');
    expect(despues?.metadatos.mood_code).toBe('enPaz');
    expect(despues?.sobre).toEqual(sobre);
  });

  it('con la nota a medias, salir pregunta antes', async () => {
    montar();
    fireEvent.press(await screen.findByRole('button', { name: 'Triste' }));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Cambiar mi respuesta' }));
    fireEvent.changeText(
      await screen.findByLabelText(/contar por qué/),
      'Ha sido una semana larga.',
    );

    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));

    expect(screen.getByText('¿Salir sin guardar?')).toBeTruthy();
  });

  it('en un momento difícil sugiere hablar con alguien, sin alarma', async () => {
    montar();

    fireEvent.press(await screen.findByRole('button', { name: 'Alejado de Dios' }));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText(/Hablar con alguien de confianza ayuda/)).toBeTruthy();
  });

  it('en un momento tranquilo no aparece esa sugerencia', async () => {
    // Ofrecerla siempre la convertiría en ruido y dejaría de leerse.
    montar();

    fireEvent.press(await screen.findByRole('button', { name: 'Agradecido' }));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await screen.findByText('Hoy dijiste que estás así:');

    expect(screen.queryByText(/Hablar con alguien de confianza ayuda/)).toBeNull();
  });
});

describe('lo que se deja a medias', () => {
  const NOTA = 'Ha sido una semana larga.';
  const MANANA = '2026-08-04';
  const { borradores, salida } = es;
  const aMedias = () => sincronizacion.almacen.listarBorradores();
  const pulsar = async (nombre: string) =>
    void fireEvent.press(await screen.findByRole('button', { name: nombre }));
  const escribir = async (texto: string) =>
    void fireEvent.changeText(await screen.findByLabelText(/contar por qué/), texto);
  const escrito = async (): Promise<string> =>
    (await screen.findByLabelText(/contar por qué/)).props.value;
  const elegido = (nombre: string): boolean | undefined =>
    screen.getByRole('button', { name: nombre }).props.accessibilityState?.selected;
  /** El sistema cierra la aplicación con algo escrito y sin guardar. */
  const dejar = async (): Promise<void> => {
    screen.unmount();
    await waitFor(async () => expect(await aMedias()).toHaveLength(1));
  };
  const responder = async (estado: string, nota: string): Promise<void> => {
    await pulsar(estado);
    await escribir(nota);
    await pulsar('Guardar');
    await screen.findByText('Hoy dijiste que estás así:');
  };

  it('vuelve entero ese mismo día, y al guardarlo deja de estar a medias', async () => {
    montar();
    await pulsar('Triste');
    await escribir(NOTA);
    await dejar();
    expect(JSON.stringify(await aMedias())).not.toMatch(/semana|triste/);
    expect(await sincronizacion.almacen.listar('spiritual_pulses')).toEqual([]);

    montar();
    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
    expect(await escrito()).toBe(NOTA);
    expect(elegido('Triste')).toBe(true);
    await pulsar('Guardar');

    expect(await screen.findByText('Hoy dijiste que estás así:')).toBeTruthy();
    await waitFor(async () => expect(await aMedias()).toEqual([]));
  });

  it('tocar un estado y marcharse no deja nada que terminar', async () => {
    montar();
    await pulsar('Triste');
    await escribir('  '.trim());
    screen.unmount();

    await act(async () => new Promise((seguir) => setTimeout(seguir, 50)));
    expect(await aMedias()).toEqual([]);
  });

  it('lo de anoche no se cuela en lo de hoy', async () => {
    montar();
    await escribir(NOTA);
    await dejar();

    montar(MANANA);

    expect(await escrito()).toBe('');
    expect(screen.queryByText(borradores.recuperado)).toBeNull();
  });

  it('y si se quiere terminar, se guarda en su día, diciendo cuál es', async () => {
    montar();
    await pulsar('Triste');
    await escribir(NOTA);
    await dejar();

    montar(MANANA, { clave: HOY });
    expect(await screen.findByText('3 de agosto de 2026')).toBeTruthy();
    // Preguntar por hoy guardaría en ese día cómo se está ahora.
    expect(screen.getByText(es.pulso.preguntaDeOtroDia)).toBeTruthy();
    expect(screen.queryByText(es.pulso.pregunta)).toBeNull();
    expect(await escrito()).toBe(NOTA);
    await pulsar('Guardar');

    expect(await screen.findByText('Ese día dijiste que estabas así:')).toBeTruthy();
    expect(screen.getByText('3 de agosto de 2026')).toBeTruthy();
    expect(screen.queryByText('Hoy dijiste que estás así:')).toBeNull();
    const pulsos = await sincronizacion.almacen.listar('spiritual_pulses');
    expect(pulsos.map(({ metadatos }) => metadatos.pulse_date)).toEqual([HOY]);
    await waitFor(async () => expect(await aMedias()).toEqual([]));
  });

  it('escribiendo a medianoche, sigue siendo el día en que se empezó', async () => {
    const { rerender } = montar();
    await pulsar('Triste');
    expect(screen.queryByText('3 de agosto de 2026')).toBeNull();
    await escribir(NOTA);

    rerender(elDia(MANANA));

    expect(await screen.findByText('3 de agosto de 2026')).toBeTruthy();
    expect(await escrito()).toBe(NOTA);
    await pulsar('Guardar');
    await screen.findByText('Ese día dijiste que estabas así:');
    const pulsos = await sincronizacion.almacen.listar('spiritual_pulses');
    expect(pulsos.map(({ metadatos }) => metadatos.pulse_date)).toEqual([HOY]);
  });

  it('ya guardado, al día siguiente se vuelve a preguntar', async () => {
    const { rerender } = montar();
    await responder('Triste', NOTA);

    rerender(elDia(MANANA));

    expect(await screen.findByText('¿Cómo está tu corazón hoy?')).toBeTruthy();
    expect(await escrito()).toBe('');
  });

  it('seguir con algo ya respondido abre lo que se estaba cambiando', async () => {
    montar();
    await responder('Triste', NOTA);
    await pulsar('Cambiar mi respuesta');
    await escribir('Y hoy un poco mejor.');
    await dejar();

    montar(HOY, { clave: HOY });

    expect(await escrito()).toBe('Y hoy un poco mejor.');
    await pulsar('Volver');
    await pulsar(salida.salir);
    expect(await screen.findByText('Hoy dijiste que estás así:')).toBeTruthy();
    await waitFor(async () => expect(await aMedias()).toEqual([]));
    await pulsar('Cambiar mi respuesta');
    expect(await escrito()).toBe(NOTA);
  });

  it('si no se pudo guardar, la copia se queda', async () => {
    montar();
    await pulsar('Triste');
    await escribir(NOTA);
    await dejar();
    montar();
    await escrito();
    jest
      .spyOn(sincronizacion.motor, 'registrarCambioLocal')
      .mockRejectedValueOnce(new Error('disco lleno'));

    await pulsar('Guardar');

    expect(await screen.findByText(es.errores.guardar)).toBeTruthy();
    expect(await escrito()).toBe(NOTA);
    expect(await aMedias()).toHaveLength(1);
  });

  it('si lo guardado ya no se abre, lo de a medias se ve y se puede quitar', async () => {
    const oyentes = new Set<(estado: AppStateStatus) => void>();
    jest.mocked(AppState.addEventListener).mockImplementation((_tipo, oyente) => {
      oyentes.add(oyente);
      return { remove: () => oyentes.delete(oyente) };
    });
    montar();
    await responder('Triste', 'Lo primero.');
    await pulsar('Cambiar mi respuesta');
    await escribir(NOTA);
    await dejar();
    const [guardado] = await sincronizacion.almacen.listar('spiritual_pulses');
    if (guardado === undefined) throw new Error('No se guardó');
    await sincronizacion.almacen.guardar({
      ...guardado,
      sobre: { ...guardado.sobre, keyId: 'una-clave-de-antes' },
    });

    montar(HOY, { clave: HOY });
    expect(await screen.findByText(NOTA)).toBeTruthy();
    expect(screen.queryByLabelText(/contar por qué/)).toBeNull();

    // Salir no pregunta por algo que no se puede guardar, y no lo pierde.
    await pulsar('Volver');
    expect(screen.queryByText(salida.titulo)).toBeNull();
    await pulsar('Cambiar mi respuesta');
    expect(await screen.findByText(NOTA)).toBeTruthy();

    // Responder otra cosa ni lo mete donde no cabe ni lo borra.
    await pulsar('En paz');
    await pulsar('Guardar');
    await screen.findByText('Hoy dijiste que estás así:');
    expect(await aMedias()).toHaveLength(1);
    await pulsar('Cambiar mi respuesta');

    await pulsar(borradores.descartar);
    await esperarQueSeVaya(() => screen.queryByText(NOTA));
    await waitFor(async () => expect(await aMedias()).toEqual([]));
    await act(async () => oyentes.forEach((oyente) => oyente('background')));
    expect(await aMedias()).toEqual([]);
    jest.restoreAllMocks();
  });
});

describe('lo que ve el servidor', () => {
  it('el estado sí, el porqué no', async () => {
    montar();

    fireEvent.press(await screen.findByRole('button', { name: 'Ansioso' }));
    fireEvent.changeText(
      screen.getByLabelText('¿Quieres contar por qué? (opcional)'),
      'Mañana dan los resultados de mi madre.',
    );
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await screen.findByText('Hoy dijiste que estás así:');

    await sincronizacion.motor.sincronizar();

    const crudo = JSON.stringify(servidor.filas());
    // El código va en claro: lo necesita el servidor para preparar la lectura
    // y la oración sin descargar la vida entera de alguien.
    expect(crudo).toContain('ansioso');
    // Lo que de verdad cuenta algo, no.
    expect(crudo).not.toContain('madre');
    expect(crudo).not.toContain('resultados');
  });

  it('no se guarda nada que permita contar rachas', async () => {
    montar();
    fireEvent.press(await screen.findByRole('button', { name: 'Triste' }));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    await screen.findByText('Hoy dijiste que estás así:');

    await sincronizacion.motor.sincronizar();

    // Contar cuántos días seguidos lleva alguien «triste» convertiría un
    // acompañamiento en una vigilancia.
    const crudo = JSON.stringify(servidor.filas()).toLowerCase();
    expect(crudo).not.toContain('streak');
    expect(crudo).not.toContain('racha');
    expect(crudo).not.toContain('consecutiv');
  });
});

describe('el modelo', () => {
  it('todos los estados tienen acompañamiento completo', () => {
    // Un estado sin lectura o sin oración dejaría la pantalla a medias justo
    // el día en que alguien lo elige.
    for (const estado of ESTADOS_PULSO) {
      const acompanamiento = acompanamientoDe(estado);
      expect(acompanamiento.claveLectura).toContain(estado);
      expect(acompanamiento.claveReflexion).toContain(estado);
      expect(acompanamiento.claveOracion).toContain(estado);
      expect(acompanamiento.claveAccion).toContain(estado);
    }
  });

  it('la fecha de hoy sale en el formato que espera el esquema', () => {
    expect(fechaDeHoy(new Date(2026, 7, 3))).toBe('2026-08-03');
    expect(fechaDeHoy(new Date(2026, 0, 9))).toBe('2026-01-09');
  });
});

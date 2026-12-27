// Pulso Espiritual, con el almacén, el motor y el cifrado reales.
//
// Lo que se comprueba con más cuidado es lo que **no** hace: no cuenta días,
// no puntúa, no dice que un estado sea peor que otro, y no deja que el
// servidor sepa por qué alguien se siente como se siente.
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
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

const montar = () =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={async () => sincronizacion}
    >
      <PulsoContenedor hoy={HOY} />
    </ProveedorSincronizacion>,
  );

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
    expect(screen.getByDisplayValue('Ha sido una semana larga.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Triste' }).props.accessibilityState?.selected).toBe(
      true,
    );
    fireEvent.press(screen.getByRole('button', { name: 'En paz' }));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Hoy dijiste que estás así:')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Cambiar mi respuesta' }));
    expect(screen.getByDisplayValue('Ha sido una semana larga.')).toBeTruthy();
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
    expect(screen.getByText(/^Lo que contaste hoy no se puede abrir/)).toBeTruthy();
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
    fireEvent.changeText(screen.getByLabelText(/contar por qué/), 'Ha sido una semana larga.');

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

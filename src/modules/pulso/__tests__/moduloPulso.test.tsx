// Pulso Espiritual, con el almacén, el motor y el cifrado reales.
//
// Lo que se comprueba con más cuidado es lo que **no** hace: no cuenta días,
// no puntúa, no dice que un estado sea peor que otro, y no deja que el
// servidor sepa por qué alguien se siente como se siente.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import i18next from 'i18next';
import { AppState, type AppStateStatus } from 'react-native';

import type { PorSeguir } from '@shared/navigation/tipos';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';

import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import { referenciaLegible } from '@shared/services/contenido/referencia';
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

import { olvidarPorDondeSeIba } from '../hooks/usePorDondeSeVa';
import { acompanamientoDe, ESTADOS_PULSO, fechaDeHoy } from '../models/pulso';
import { PulsoContenedor } from '../screens/PulsoContenedor';

const USUARIO = 'usuario-1';
const HOY = '2026-08-03';
let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;

beforeEach(async () => {
  olvidarPorDondeSeIba();
  bloquear();
  await olvidarDispositivo(USUARIO);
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

const alLeer = jest.fn();
const construir = async (): Promise<Sincronizacion> => sincronizacion;
const elDia = (hoy: string, porSeguir?: PorSeguir) => (
  <ProveedorSincronizacion usuarioId={USUARIO} dispositivoId="dispositivo-1" construir={construir}>
    <PulsoContenedor hoy={hoy} porSeguir={porSeguir} alLeer={alLeer} />
  </ProveedorSincronizacion>
);
const montar = (hoy = HOY, porSeguir?: PorSeguir) => renderizar(elDia(hoy, porSeguir));

/** Los estados se eligen: para el lector de pantalla no son botones. */
const elegir = async (nombre: string): Promise<void> => {
  const uno = await screen.findByRole('radio', { name: nombre });
  await act(async () => void fireEvent.press(uno));
};
const elegido = (nombre: string): boolean | undefined =>
  screen.getByRole('radio', { name: nombre }).props.accessibilityState?.checked;
const pulsar = async (nombre: string): Promise<void> => {
  const uno = await screen.findByRole('button', { name: nombre });
  await act(async () => void fireEvent.press(uno));
};
const seRespondio = (estado: keyof typeof es.pulso.hoy) => screen.findByText(es.pulso.hoy[estado]);
const NOTA_DE_PRUEBA = 'Ha sido una semana larga.';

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

    expect(screen.getAllByRole('radio').map(({ props }) => props.accessibilityLabel)).toEqual(
      ESTADOS_PULSO.map((estado) => es.pulso.estados[estado]),
    );
    expect(ESTADOS_PULSO).toHaveLength(9);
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
    await elegir('Cansancio');
    const campo = screen.getByLabelText(es.pulso.campoNota);
    fireEvent.changeText(campo, 'a'.repeat(2001));
    await pulsar('Guardar');

    expect(await screen.findByText(es.pulso.errores.notaLarga)).toBeTruthy();
    expect(await sincronizacion.almacen.listar('spiritual_pulses')).toEqual([]);

    fireEvent.changeText(campo, 'a'.repeat(2000));
    await pulsar('Guardar');
    expect(await seRespondio('cansado')).toBeTruthy();
  });

  it('guarda y empieza por el pasaje de ese estado', async () => {
    montar();

    await elegir('Cansancio');
    await pulsar('Guardar');

    expect(await seRespondio('cansado')).toBeTruthy();
    expect(screen.getByText('Mateo 11:28')).toBeTruthy();
  });

  it('responder otra vez corrige, no acumula', async () => {
    // Sin esto, dos respuestas del mismo día dejarían dos filas y ninguna
    // sabría cuál vale.
    montar();

    await elegir('Tristeza');
    await pulsar('Guardar');
    await seRespondio('triste');

    await pulsar('Cambiar mi respuesta');
    await elegir('Paz');
    await pulsar('Guardar');

    await waitFor(async () =>
      expect(await sincronizacion.almacen.listar('spiritual_pulses')).toHaveLength(1),
    );
    expect(await seRespondio('enPaz')).toBeTruthy();
    // Nadie más lo ha tocado: no hay nada que decidir.
    expect(await sincronizacion.motor.conflictosPendientes()).toEqual([]);
  });

  it('quien no quería cambiarla vuelve a lo que respondió, sin perderlo', async () => {
    montar();
    await elegir('Tristeza');
    await pulsar('Guardar');
    await pulsar('Cambiar mi respuesta');
    await elegir('Paz');

    await pulsar('Cerrar');

    expect(await seRespondio('triste')).toBeTruthy();
  });

  it('al cambiar el estado, la nota que ya había sigue ahí', async () => {
    // Abrir en blanco la borraba al guardar, sin decirlo.
    montar();
    await elegir('Tristeza');
    fireEvent.changeText(screen.getByLabelText(es.pulso.campoNota), 'Ha sido una semana larga.');
    await pulsar('Guardar');

    await pulsar('Cambiar mi respuesta');
    expect(await screen.findByDisplayValue('Ha sido una semana larga.')).toBeTruthy();
    expect(elegido('Tristeza')).toBe(true);
    await elegir('Paz');
    await pulsar('Guardar');

    expect(await seRespondio('enPaz')).toBeTruthy();
    await pulsar('Cambiar mi respuesta');
    expect(await screen.findByDisplayValue('Ha sido una semana larga.')).toBeTruthy();
  });

  it('una nota que no se abre se dice, y cambiar la respuesta no la borra', async () => {
    montar();
    await elegir('Tristeza');
    fireEvent.changeText(screen.getByLabelText(es.pulso.campoNota), 'Ha sido una semana larga.');
    await pulsar('Guardar');
    await seRespondio('triste');
    screen.unmount();

    const [guardado] = await sincronizacion.almacen.listar('spiritual_pulses');
    if (guardado === undefined) throw new Error('No se guardó');
    const sobre = { ...guardado.sobre, keyId: 'una-clave-de-antes' };
    await sincronizacion.almacen.guardar({ ...guardado, sobre });

    montar();
    await pulsar('Cambiar mi respuesta');
    expect(await screen.findByText(/^Lo que contaste no se puede abrir/)).toBeTruthy();
    expect(screen.queryByLabelText(es.pulso.campoNota)).toBeNull();

    await elegir('Paz');
    await pulsar('Guardar');

    await seRespondio('enPaz');
    const [despues] = await sincronizacion.almacen.listar('spiritual_pulses');
    expect(despues?.metadatos.mood_code).toBe('enPaz');
    expect(despues?.sobre).toEqual(sobre);
  });

  it('con la nota a medias, salir pregunta antes', async () => {
    montar();
    await elegir('Tristeza');
    await pulsar('Guardar');
    await pulsar('Cambiar mi respuesta');
    fireEvent.changeText(
      await screen.findByLabelText(es.pulso.campoNota),
      'Ha sido una semana larga.',
    );

    await pulsar('Cerrar');

    expect(screen.getByText('¿Salir sin guardar?')).toBeTruthy();
  });

  it('en un momento difícil sugiere hablar con alguien, sin alarma', async () => {
    montar();

    await elegir('Lejos de Dios');
    await pulsar('Guardar');

    expect(await screen.findByText(/Hablar con alguien de confianza ayuda/)).toBeTruthy();
  });

  it('en un momento tranquilo no aparece esa sugerencia', async () => {
    // Ofrecerla siempre la convertiría en ruido y dejaría de leerse.
    montar();

    await elegir('Gratitud');
    await pulsar('Guardar');
    await seRespondio('agradecido');

    expect(screen.queryByText(/Hablar con alguien de confianza ayuda/)).toBeNull();
  });
});

describe('lo que se cuenta puede pedir ayuda', () => {
  const { ahora } = es.ayuda;
  const FRASE = 'ya no quiero seguir viviendo';

  it('sale al lado mientras se escribe, no impide guardar, y no deja rastro', async () => {
    montar();
    await elegir('Tristeza');
    const campo = screen.getByLabelText(es.pulso.campoNota);
    fireEvent.changeText(campo, 'Ha sido una semana larga.');
    expect(screen.queryByRole('button', { name: ahora.titulo })).toBeNull();

    fireEvent.changeText(campo, FRASE);
    await pulsar(ahora.titulo);
    expect(screen.getByText(ahora.peligro.titulo)).toBeTruthy();

    // Borrarlo no quiere decir que ya haya pasado.
    fireEvent.changeText(campo, '');
    expect(screen.getByRole('button', { name: ahora.titulo })).toBeTruthy();
    fireEvent.changeText(campo, FRASE);
    await pulsar('Guardar');
    await seRespondio('triste');

    await sincronizacion.motor.sincronizar();
    const crudo = JSON.stringify([
      servidor.filas(),
      await sincronizacion.almacen.listar('spiritual_pulses'),
    ]);
    expect(crudo).not.toMatch(/crisis|viviendo|ayuda/i);
  });
});

describe('lo que se deja a medias', () => {
  const NOTA = NOTA_DE_PRUEBA;
  const MANANA = '2026-08-04';
  const { borradores, salida } = es;
  const aMedias = () => sincronizacion.almacen.listarBorradores();
  const escribir = async (texto: string) =>
    void fireEvent.changeText(await screen.findByLabelText(es.pulso.campoNota), texto);
  const escrito = async (): Promise<string> =>
    (await screen.findByLabelText(es.pulso.campoNota)).props.value;
  /** El sistema cierra la aplicación con algo escrito y sin guardar. */
  const dejar = async (): Promise<void> => {
    screen.unmount();
    await waitFor(async () => expect(await aMedias()).toHaveLength(1));
  };
  const responder = async (estado: string, nota: string): Promise<void> => {
    await elegir(estado);
    await escribir(nota);
    await pulsar('Guardar');
    await screen.findByRole('button', { name: 'Cambiar mi respuesta' });
  };

  it('vuelve entero ese mismo día, y al guardarlo deja de estar a medias', async () => {
    montar();
    await elegir('Tristeza');
    await escribir(NOTA);
    await dejar();
    expect(JSON.stringify(await aMedias())).not.toMatch(/semana|triste/);
    expect(await sincronizacion.almacen.listar('spiritual_pulses')).toEqual([]);

    montar();
    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
    expect(await escrito()).toBe(NOTA);
    expect(elegido('Tristeza')).toBe(true);
    await pulsar('Guardar');

    expect(await seRespondio('triste')).toBeTruthy();
    await waitFor(async () => expect(await aMedias()).toEqual([]));
  });

  it('lo que se tocó en Inicio vuelve con la nota, aunque se entre por otro sitio', async () => {
    const desdeInicio = (tocado?: string) => (
      <ProveedorSincronizacion
        usuarioId={USUARIO}
        dispositivoId="dispositivo-1"
        construir={construir}
      >
        <PulsoContenedor hoy={HOY} elegido={tocado} alLeer={alLeer} />
      </ProveedorSincronizacion>
    );
    renderizar(desdeInicio('triste'));
    await escribir(NOTA);
    await dejar();

    renderizar(desdeInicio());
    expect(await escrito()).toBe(NOTA);
    expect(elegido('Tristeza')).toBe(true);
    screen.unmount();

    // Y si vuelve a tocar otra, manda la de ahora.
    renderizar(desdeInicio('enPaz'));
    expect(await escrito()).toBe(NOTA);
    expect(elegido('Paz')).toBe(true);
  });

  it('tocar un estado y marcharse no deja nada que terminar', async () => {
    montar();
    await elegir('Tristeza');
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
    await elegir('Tristeza');
    await escribir(NOTA);
    await dejar();

    montar(MANANA, { clave: HOY });
    expect(await screen.findByText('3 de agosto de 2026')).toBeTruthy();
    // Preguntar por hoy guardaría en ese día cómo se está ahora.
    expect(screen.getByText(es.pulso.preguntaDeOtroDia)).toBeTruthy();
    expect(screen.queryByText(es.pulso.pregunta)).toBeNull();
    expect(await escrito()).toBe(NOTA);
    await pulsar('Guardar');

    expect(await screen.findByText(es.pulso.eseDia.triste)).toBeTruthy();
    expect(screen.getByText('3 de agosto de 2026')).toBeTruthy();
    expect(screen.queryByText(es.pulso.hoy.triste)).toBeNull();
    const pulsos = await sincronizacion.almacen.listar('spiritual_pulses');
    expect(pulsos.map(({ metadatos }) => metadatos.pulse_date)).toEqual([HOY]);
    await waitFor(async () => expect(await aMedias()).toEqual([]));
  });

  it('escribiendo a medianoche, sigue siendo el día en que se empezó', async () => {
    const { rerender } = montar();
    await elegir('Tristeza');
    expect(screen.queryByText('3 de agosto de 2026')).toBeNull();
    await escribir(NOTA);

    rerender(elDia(MANANA));

    expect(await screen.findByText('3 de agosto de 2026')).toBeTruthy();
    expect(await escrito()).toBe(NOTA);
    await pulsar('Guardar');
    await screen.findByText(es.pulso.eseDia.triste);
    const pulsos = await sincronizacion.almacen.listar('spiritual_pulses');
    expect(pulsos.map(({ metadatos }) => metadatos.pulse_date)).toEqual([HOY]);
  });

  it('ya guardado, al día siguiente se vuelve a preguntar', async () => {
    const { rerender } = montar();
    await responder('Tristeza', NOTA);

    rerender(elDia(MANANA));

    expect(await screen.findByText('¿Cómo está tu corazón hoy?')).toBeTruthy();
    expect(await escrito()).toBe('');
  });

  it('seguir con algo ya respondido abre lo que se estaba cambiando', async () => {
    montar();
    await responder('Tristeza', NOTA);
    await pulsar('Cambiar mi respuesta');
    await escribir('Y hoy un poco mejor.');
    await dejar();

    montar(HOY, { clave: HOY });

    expect(await escrito()).toBe('Y hoy un poco mejor.');
    await pulsar('Cerrar');
    await pulsar(salida.salir);
    expect(await seRespondio('triste')).toBeTruthy();
    await waitFor(async () => expect(await aMedias()).toEqual([]));
    await pulsar('Cambiar mi respuesta');
    expect(await escrito()).toBe(NOTA);
  });

  it('si no se pudo guardar, la copia se queda', async () => {
    montar();
    await elegir('Tristeza');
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
    await responder('Tristeza', 'Lo primero.');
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
    expect(screen.queryByLabelText(es.pulso.campoNota)).toBeNull();

    // Salir no pregunta por algo que no se puede guardar, y no lo pierde.
    await pulsar('Cerrar');
    expect(screen.queryByText(salida.titulo)).toBeNull();
    await pulsar('Cambiar mi respuesta');
    expect(await screen.findByText(NOTA)).toBeTruthy();

    // Responder otra cosa ni lo mete donde no cabe ni lo borra.
    await elegir('Paz');
    await pulsar('Guardar');
    await seRespondio('enPaz');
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

    await elegir('Ansiedad');
    fireEvent.changeText(
      screen.getByLabelText(es.pulso.campoNota),
      'Mañana dan los resultados de mi madre.',
    );
    await pulsar('Guardar');
    await seRespondio('ansioso');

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
    await elegir('Tristeza');
    await pulsar('Guardar');
    await seRespondio('triste');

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
      // Con esto se abre el pasaje en la Biblia: sin capítulo no llevaría a ningún sitio.
      expect(acompanamiento.lectura.capitulo).toBeGreaterThan(0);
      expect(referenciaLegible(i18next.t, acompanamiento.lectura)).toMatch(/ \d+/);
      expect(acompanamiento.claveReflexion).toContain(estado);
      expect(acompanamiento.claveOracion).toContain(estado);
      expect(acompanamiento.claveAccion).toContain(estado);
      for (const idioma of ['es', 'en']) {
        for (const clave of [
          acompanamiento.claveReflexion,
          acompanamiento.clavePregunta,
          acompanamiento.claveOracion,
          acompanamiento.claveAccion,
          acompanamiento.clavePaso,
        ]) {
          expect(i18next.exists(clave, { lng: idioma, fallbackLng: [] })).toBe(true);
        }
      }
      // Es el título de una tarea: ha de caber en la agenda.
      expect(i18next.t(acompanamiento.clavePaso).length).toBeLessThanOrEqual(60);
    }
  });

  it('la fecha de hoy sale en el formato que espera el esquema', () => {
    expect(fechaDeHoy(new Date(2026, 7, 3))).toBe('2026-08-03');
    expect(fechaDeHoy(new Date(2026, 0, 9))).toBe('2026-01-09');
  });
});

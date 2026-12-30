// El púlpito, con la gente delante: se pasa sin mirar, el tiempo corre solo y nada se pierde.
import { AccessibilityInfo, BackHandler } from 'react-native';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { activateKeepAwakeAsync } from 'expo-keep-awake';

import { cuenta, elTexto, pulsar } from '@modules/biblia/__tests__/pestanaBiblia';
import { fuera } from '@modules/biblia/__tests__/servidorDeBiblias';
import es from '@shared/i18n/locales/es.json';
import { useEstadoLectura } from '@shared/services/seguridad/lectura';
import { sinNombre, sinRol, interactivosDe } from '@shared/testing/accesibilidad';

import { PantallaPulpito } from '../screens/PantallaPulpito';
import { bloque } from './predicacionDePrueba';
import {
  comoQuedo,
  montarCon,
  pararElReloj,
  PARTES,
  pasan,
  tocarEn,
  tocarSinEsperar,
  yaPreparada,
} from './tallerEnMarcha';

jest.mock('@shared/services/supabase/rest', () =>
  jest.requireActual('@modules/biblia/__tests__/servidorDeBiblias'),
);

const { pulpito } = es.predicaciones;
const alTerminar = jest.fn();
const alVolver = jest.fn();
const alLeerSeguido = jest.fn();
const alCambiarLetra = jest.fn();
const [UNO, DOS, TRES] = PARTES.map(({ texto }) => texto) as [string, string, string];

const montar = (id: string) =>
  montarCon(id, (una) => (
    <PantallaPulpito
      predicacion={una}
      letra={1}
      alCambiarLetra={alCambiarLetra}
      alTerminar={alTerminar}
      alLeerSeguido={alLeerSeguido}
      alVolver={alVolver}
    />
  ));
const queSeLee = (texto: string) => screen.queryByText(texto) !== null;
/** Dice que sí a no apagarse y se pone a hablar. */
const empezar = async (): Promise<void> => {
  await pulsar(pulpito.antes.empezar);
  await pulsar(pulpito.encendida.si);
};

beforeEach(() => {
  jest.clearAllMocks();
  pararElReloj();
  act(() => useEstadoLectura.setState({ sinApagarse: false, leyendo: false }));
});

describe('antes de empezar', () => {
  it('se ve con la letra con la que se va a leer, y cuánto dura', async () => {
    montar(await yaPreparada());
    expect(await screen.findByText(UNO)).toBeOnTheScreen();
    expect(screen.getByText(/Salón de arriba · 3 partes · 15 min/)).toBeOnTheScreen();
    await pulsar(pulpito.antes.muestra);
    expect(screen.getByText(es.biblia.letra.titulo)).toBeOnTheScreen();
  });

  it('avisa de que los pasajes no estarán sin conexión', async () => {
    montar(await yaPreparada());
    expect(await screen.findByText(pulpito.pasajes.descarga)).toBeOnTheScreen();
  });

  it('si ahora mismo no se pueden abrir, también lo dice', async () => {
    fuera.hayRed = false;
    montar(await yaPreparada());
    expect(await screen.findByText(pulpito.pasajes.noEstan)).toBeOnTheScreen();
  });

  it('pregunta si la pantalla sigue encendida, y decir que no también vale', async () => {
    montar(await yaPreparada());
    await pulsar(pulpito.antes.empezar);
    expect(queSeLee(pulpito.encendida.pregunta)).toBe(true);
    await pulsar(pulpito.encendida.no);
    expect(queSeLee('1 de 3')).toBe(true);
    expect(activateKeepAwakeAsync).not.toHaveBeenCalled();
  });

  it('a quien ya lo eligió no se le pregunta, y no se apaga', async () => {
    act(() => useEstadoLectura.setState({ sinApagarse: true }));
    montar(await yaPreparada());
    await pulsar(pulpito.antes.empezar);
    expect(queSeLee('1 de 3')).toBe(true);
    expect(activateKeepAwakeAsync).toHaveBeenCalled();
  });

  it('sin nada escrito no hay pantalla en blanco, y se puede volver', async () => {
    montar(await yaPreparada({ bloques: [], idea: '', pasajes: [] }));
    expect(await screen.findByText(pulpito.vacio.titulo)).toBeOnTheScreen();
    fireEvent.press(screen.getAllByRole('button', { name: pulpito.vacio.volver }).at(-1)!);
    expect(alVolver).toHaveBeenCalled();
  });

  it('las partes sin escribir salen con su nombre, y se pueden quitar de en medio', async () => {
    const llamado = bloque('cuatro', { clase: 'llamado', texto: '' });
    const id = await yaPreparada({ bloques: [...PARTES, llamado] });
    montar(id);
    const interruptor = await screen.findByRole('switch', { name: pulpito.conVacias });
    expect(screen.getByText(pulpito.conVaciasAyuda_one.replace('{{count}}', '1'))).toBeTruthy();
    expect(screen.getByText(/4 partes/)).toBeOnTheScreen();
    await act(async () => void fireEvent(interruptor, 'valueChange', false));
    expect(screen.getByText(/3 partes/)).toBeOnTheScreen();
    await act(async () => void fireEvent(interruptor, 'valueChange', true));

    await empezar();
    await pulsar(pulpito.indice);
    await pulsar(es.predicaciones.bloques.llamado.nombre);
    expect(queSeLee('4 de 4')).toBe(true);
    expect(
      screen.getByRole('header', { name: es.predicaciones.bloques.llamado.nombre }),
    ).toBeOnTheScreen();
  });

  it('se puede leer todo seguido', async () => {
    montar(await yaPreparada());
    await pulsar(pulpito.antes.seguido);
    expect(alLeerSeguido).toHaveBeenCalled();
  });
});

describe('hablando', () => {
  it('se pasa tocando donde sea de cada lado', async () => {
    montar(await yaPreparada());
    await empezar();
    await tocarEn('derecha', UNO);
    expect(queSeLee(DOS)).toBe(true);
    expect(queSeLee(UNO)).toBe(false);
    expect(queSeLee('2 de 3')).toBe(true);
    await tocarEn('izquierda', DOS);
    expect(queSeLee(UNO)).toBe(true);
    // La primera no tiene nada antes.
    await tocarEn('izquierda', UNO);
    expect(queSeLee(UNO)).toBe(true);
  });

  it('un toque de más, de los nervios, no se salta una parte', async () => {
    montar(await yaPreparada());
    await empezar();
    await tocarEn('derecha', UNO);
    await tocarSinEsperar('derecha', DOS);
    expect(queSeLee(DOS)).toBe(true);
  });

  it('con lector de pantalla o teclado hay botones que dicen a dónde van, y se anuncia', async () => {
    const anunciar = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    const { UNSAFE_root } = montar(await yaPreparada());
    await empezar();
    expect(screen.getByRole('button', { name: pulpito.anterior })).toBeDisabled();
    jest.setSystemTime(Date.now() + 1000);
    await pulsar('Pasar a: Punto, Las llama');
    expect(anunciar).toHaveBeenCalledWith('Punto, Las llama. 2 de 3');
    const todos = interactivosDe(UNSAFE_root);
    expect(sinNombre(todos)).toEqual([]);
    expect(sinRol(todos)).toEqual([]);
  });

  it('el tiempo corre, y al pasarse sigue contando sin más', async () => {
    montar(await yaPreparada());
    await empezar();
    expect(screen.getByText('Quedan 15\u00a0min')).toBeOnTheScreen();
    await pasan(60 * 5 + 7);
    expect(screen.getByText('5:07')).toBeOnTheScreen();
    expect(screen.getByText('Quedan 10\u00a0min')).toBeOnTheScreen();
    // La de esta parte, que eran cuatro minutos, ya está llena.
    expect(screen.getByLabelText(pulpito.deEstaParte).props.accessibilityValue).toMatchObject({
      now: 100,
    });
    await pasan(60 * 13);
    expect(screen.getByText('18:07')).toBeOnTheScreen();
    expect(screen.getByLabelText('3 minutos más de lo previsto')).toHaveTextContent('+3\u00a0min');
  });

  it('la pausa no cuenta', async () => {
    montar(await yaPreparada());
    await empezar();
    await pasan(60);
    await pulsar(/Pausar/);
    await pasan(600);
    expect(screen.getByText(pulpito.enPausa)).toBeOnTheScreen();
    expect(screen.getByText('1:00')).toBeOnTheScreen();
    await pulsar(/Seguir contando/);
    await pasan(5);
    expect(screen.getByText('1:05')).toBeOnTheScreen();
  });

  it('desde el índice se salta a cualquier parte', async () => {
    montar(await yaPreparada());
    await empezar();
    await pulsar(pulpito.indice);
    expect(screen.getByText('Conoce a cada una')).toBeOnTheScreen();
    expect(screen.getByText(pulpito.aqui)).toBeOnTheScreen();
    await pulsar(/^Conclusión/);
    expect(queSeLee(TRES)).toBe(true);
    expect(queSeLee('3 de 3')).toBe(true);
  });

  it('el pasaje se lee encima, y al cerrarlo se está donde se iba', async () => {
    montar(await yaPreparada());
    await empezar();
    await tocarEn('derecha', UNO);
    await pulsar('Juan 3:2-4');
    expect(await elTexto('t1 JHN 3', 2)).toBeOnTheScreen();
    expect(screen.queryByText('Texto t1 JHN 3 v5.')).toBeNull();
    await pulsar(pulpito.cerrarPasaje);
    expect(queSeLee('Texto t1 JHN 3 v2.')).toBe(false);
    expect(queSeLee('2 de 3')).toBe(true);
  });

  it('lo que se trajo antes de empezar se abre aunque se vaya la red', async () => {
    montar(await yaPreparada());
    await screen.findByText(pulpito.pasajes.descarga);
    await empezar();
    fuera.hayRed = false;
    await tocarEn('derecha', UNO);
    await pulsar('Juan 3:2-4');
    expect(await elTexto('t1 JHN 3', 2)).toBeOnTheScreen();
  });

  it('el fondo claro se recuerda en este teléfono', async () => {
    const id = await yaPreparada();
    montar(id);
    await empezar();
    await pulsar(es.biblia.letra.titulo);
    const interruptor = screen.getByRole('switch', { name: pulpito.fondoClaro });
    await act(async () => void fireEvent(interruptor, 'valueChange', true));
    screen.unmount();
    montar(id);
    await pulsar(es.biblia.letra.titulo);
    await waitFor(() =>
      expect(screen.getByRole('switch', { name: pulpito.fondoClaro }).props.value).toBe(true),
    );
  });
});

describe('al salir', () => {
  it('si casi no se había empezado, se sale sin preguntar y sin apuntarlo', async () => {
    const id = await yaPreparada();
    montar(id);
    await empezar();
    await pasan(30);
    await pulsar(es.comun.cerrar);
    expect(alVolver).toHaveBeenCalled();
    expect((await comoQuedo(id)).veces).toEqual([]);
  });

  it('llevando un rato pregunta, y se puede seguir', async () => {
    montar(await yaPreparada());
    await empezar();
    await pasan(90);
    await pulsar(es.comun.cerrar);
    expect(screen.getByText('Llevas 1:30.')).toBeOnTheScreen();
    await pulsar(pulpito.terminar.no);
    expect(queSeLee(UNO)).toBe(true);
    expect(alVolver).not.toHaveBeenCalled();
  });

  it('salir sin apuntarlo no deja rastro', async () => {
    const id = await yaPreparada();
    montar(id);
    await empezar();
    await pasan(90);
    await pulsar(es.comun.cerrar);
    await pulsar(pulpito.terminar.sinApuntar);
    expect(alVolver).toHaveBeenCalled();
    expect((await comoQuedo(id)).veces).toEqual([]);
  });

  it('el botón de volver del teléfono tampoco saca de golpe', async () => {
    const oyentes: Parameters<typeof BackHandler.addEventListener>[1][] = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_que, oyente) => {
      oyentes.push(oyente);
      return { remove: () => void oyentes.splice(oyentes.indexOf(oyente), 1) };
    });
    montar(await yaPreparada());
    await empezar();
    await pasan(90);
    act(() => void oyentes.at(-1)?.({} as Parameters<(typeof oyentes)[number]>[0]));
    expect(queSeLee(pulpito.terminar.titulo)).toBe(true);
    expect(alVolver).not.toHaveBeenCalled();
  });

  it('al terminar queda apuntada con lo que duró, el día y el lugar', async () => {
    const id = await yaPreparada();
    montar(id);
    await empezar();
    await pasan(60 * 17);
    await pulsar(pulpito.indice);
    await pulsar(/^Conclusión/);
    await pulsar(pulpito.terminar.accion);
    await pulsar(pulpito.terminar.si.pulpito);
    await waitFor(() => expect(alTerminar).toHaveBeenCalledWith(60 * 17));
    expect((await comoQuedo(id)).veces).toMatchObject([
      { fecha: '2027-01-10', lugar: 'Salón de arriba', minutos: 17, comoFue: '' },
    ]);
  });

  it('si no se puede guardar se dice, el tiempo no se pierde y se vuelve a intentar', async () => {
    const id = await yaPreparada();
    montar(id);
    await empezar();
    await pasan(120);
    const sinSitio = jest
      .spyOn(cuenta.sincronizacion.motor, 'registrarCambioLocal')
      .mockRejectedValue(new Error('lleno'));
    await pulsar(es.comun.cerrar);
    await pulsar(pulpito.terminar.si.pulpito);
    expect(await screen.findByText(es.errores.guardar)).toBeOnTheScreen();
    expect(alTerminar).not.toHaveBeenCalled();
    sinSitio.mockRestore();
    await pulsar(pulpito.terminar.si.pulpito);
    await waitFor(() => expect(alTerminar).toHaveBeenCalled());
    expect((await comoQuedo(id)).veces).toHaveLength(1);
  });
});

it('si la aplicación se cierra a mitad, se vuelve a la misma parte con el tiempo corriendo', async () => {
  const id = await yaPreparada();
  montar(id);
  await empezar();
  await pasan(60);
  await tocarEn('derecha', UNO);
  await act(async () => undefined);
  screen.unmount();
  jest.setSystemTime(Date.now() + 120_000);
  montar(id);
  expect(await screen.findByText(DOS)).toBeOnTheScreen();
  expect(screen.getByText(/^3:0\d$/)).toBeOnTheScreen();
});

// Elegir cuándo se quiere un recordatorio: que se pueda usar, y que diga la verdad.
import { act, fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';

import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import { CATEGORIAS_QUE_AVISAN } from '@shared/services/notificaciones/politica';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import { SeccionAviso } from '../components/SeccionAviso';
import {
  SeccionRecordatorio,
  type AvisosDelFormulario,
  type PropsSeccionRecordatorio,
} from '../components/SeccionRecordatorio';
import type { SituacionDeAviso } from '../hooks/useRecordatorios';
import { comoSeEscribe } from '../models/aviso';
import { pedidoDeOracion } from '../use-cases/recordatoriosConAviso';

let mockDeDoce = false;
jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'es', languageTag: 'es-CO' }],
  getCalendars: () => [{ uses24hourClock: !mockDeDoce }],
}));

const situacionDe = jest.fn();
const alEncender = jest.fn();
const alIrAAvisos = jest.fn();
const AVISOS: AvisosDelFormulario = {
  situacionDe,
  silencio: { desde: '22:00', hasta: '07:00' },
  maximo: 3,
  detalle: 'generico',
  error: null,
  alEncender,
  alAbrirAjustes: () => undefined,
  alIrAAvisos,
};

function Seccion({ detalle = AVISOS.detalle }: Partial<Pick<AvisosDelFormulario, 'detalle'>>) {
  const [escrito, setEscrito] = useState(comoSeEscribe(null));
  return (
    <SeccionAviso
      escrito={escrito}
      pedidoDe={(aviso) => pedidoDeOracion('p1', aviso)}
      avisos={{ ...AVISOS, detalle }}
      alCambiar={setEscrito}
    />
  );
}

const encender = (nombre: string): void =>
  void fireEvent(screen.getByLabelText(nombre), 'valueChange', true);
const pulsar = (name: string): void => void fireEvent.press(screen.getByRole('button', { name }));

afterEach(() => act(() => usarIdioma('es')));

beforeEach(() => {
  mockDeDoce = false;
  alEncender.mockReset();
  alIrAAvisos.mockReset();
  situacionDe.mockReset();
  situacionDe.mockReturnValue(null);
});

it('apagado no pregunta nada ni dice nada', () => {
  renderizar(<Seccion />);
  expect(screen.queryByText('¿Cuándo?')).toBeNull();
  expect(situacionDe).not.toHaveBeenCalled();
});

it('lo que dirá el aviso es lo que se eligió, y nunca lo que se escribe', () => {
  const { privacidad } = es.recordatorio;
  const { rerender } = renderizar(<Seccion />);
  encender('Recordármelo');
  expect(screen.getByText(privacidad.generico)).toBeTruthy();

  rerender(<Seccion detalle="area" />);
  expect(screen.getByText(privacidad.area)).toBeTruthy();
  expect(screen.queryByText(privacidad.generico)).toBeNull();
});

it('mientras no se sepa cuándo, pregunta solo si se podría avisar', () => {
  situacionDe.mockReturnValue('apagados');
  renderizar(<Seccion />);
  encender('Recordármelo');
  pulsar('¿Cuándo?: Algunos días');
  expect(situacionDe).toHaveBeenLastCalledWith(undefined);
  // Que estén apagados se dice ya: no hace falta terminar de elegir.
  expect(screen.getByRole('button', { name: 'Encender los avisos' })).toBeTruthy();
  expect(screen.queryByText(/Te avisaremos/)).toBeNull();

  pulsar('¿Qué días?: Martes');
  expect(situacionDe).toHaveBeenLastCalledWith({
    entidadId: 'p1',
    categoria: 'oracion',
    ruta: 'Oracion',
    recordatorio: { minutoDelDia: 480, repeticion: { tipo: 'semanal', dias: [2] } },
  });
});

it.each(CATEGORIAS_QUE_AVISAN)('si los de su tipo están apagados se dice: %s', (tipo) => {
  situacionDe.mockReturnValue(`apagados_${tipo}`);
  renderizar(<Seccion />);
  encender('Recordármelo');

  expect(screen.getByText(es.recordatorio.situacion[`apagados_${tipo}`])).toBeTruthy();
  // Solo se encienden esos: los demás tipos se quedan como la persona los puso.
  pulsar(es.recordatorio.encenderTipo);
  expect(alEncender).toHaveBeenLastCalledWith(tipo);
  expect(screen.queryByRole('button', { name: es.recordatorio.encender })).toBeNull();
});

it('apagados todos, se encienden todos y no uno suelto', () => {
  situacionDe.mockReturnValue('apagados');
  renderizar(<Seccion />);
  encender('Recordármelo');
  pulsar(es.recordatorio.encender);
  expect(alEncender).toHaveBeenLastCalledWith();
});

describe('si no va a sonar, se dice por qué y se puede cambiar ahí mismo', () => {
  const { maximo, cambiarMaximo, cambiarSilencio } = es.recordatorio;
  const con = (situacion: SituacionDeAviso): void => {
    situacionDe.mockReturnValue(situacion);
    renderizar(<Seccion />);
    encender('Recordármelo');
  };

  it('por las horas sin avisos', () => {
    con('silencio');
    pulsar(cambiarSilencio);
    expect(alIrAAvisos).toHaveBeenCalledTimes(1);
  });

  it('por el máximo, diciendo qué días', () => {
    con({ quien: 'este', dias: [{ cada: 1 }, { fecha: '2999-10-15' }] });
    expect(
      screen.getByText(/^Ese aviso no sonará los lunes y el 15 oct 2999, porque .* de 3 al día/),
    ).toBeTruthy();
    expect(screen.getByText(maximo.juntos)).toBeTruthy();
    pulsar(cambiarMaximo);
    expect(alIrAAvisos).toHaveBeenCalledTimes(1);
  });

  it('muchos días no se dicen todos', () => {
    con({ quien: 'este', dias: [1, 2, 4, 6].map((cada) => ({ cada })) });
    expect(
      screen.getByText(/no sonará los lunes, los martes, los jueves y algún día más,/),
    ).toBeTruthy();
  });

  it('si el que calla es otro, no se dice que sea este', () => {
    con({ quien: 'otro', dias: [{ cada: 4 }] });
    expect(screen.getByText(/otro de tus recordatorios no sonará los jueves/)).toBeTruthy();
    expect(screen.queryByText(/Ese aviso/)).toBeNull();
  });

  it('si no va a sonar ningún día', () => {
    con({ quien: 'este', dias: null });
    expect(screen.getByText('Ese aviso no sonará: ya tienes tu máximo de 3 al día.')).toBeTruthy();
  });
});

it('en inglés los días sin sitio también', async () => {
  await usarIdioma('en');
  situacionDe.mockReturnValue({ quien: 'este', dias: [{ cada: 1 }, { cada: 4 }] });
  renderizar(<Seccion />);
  encender('Remind me');
  expect(screen.getByText(/won’t sound on Mondays and on Thursdays, because/)).toBeTruthy();
});

it.each([
  ['algunos días', '¿Cuándo?: Algunos días'],
  ['un día concreto', '¿Cuándo?: Un día concreto'],
])('con %s, todo se puede tocar y tiene nombre', (_caso, cuando) => {
  const { UNSAFE_root } = renderizar(<Seccion />);
  encender('Recordármelo');
  pulsar(cuando);
  const interactivos = interactivosDe(UNSAFE_root);
  expect(sinNombre(interactivos)).toEqual([]);
  expect(sinRol(interactivos)).toEqual([]);
  expect(demasiadoPequenos(interactivos)).toEqual([]);
});

it('en inglés los días también', async () => {
  await usarIdioma('en');
  renderizar(<Seccion />);
  encender('Remind me');
  pulsar(`${en.recordatorio.cuando.titulo}: ${en.recordatorio.cuando.algunosDias}`);
  pulsar(`${en.recordatorio.queDias}: Sunday`);
  expect(screen.getByText(/Every Sunday, 08:00/)).toBeTruthy();
});

it('las horas de silencio van como las tenga puestas el teléfono', () => {
  situacionDe.mockReturnValue('silencio');
  const { unmount } = renderizar(<Seccion />);
  encender('Recordármelo');
  expect(screen.getByText(/de 22:00 a 07:00\./)).toBeTruthy();
  unmount();

  mockDeDoce = true;
  renderizar(<Seccion />);
  encender('Recordármelo');
  expect(screen.getByText(/de 10:00\sp\.\sm\. a 7:00\sa\.\sm\./)).toBeTruthy();
});

describe('si un hábito ya avisa de lo mismo', () => {
  const pintar = (props: Partial<PropsSeccionRecordatorio> = {}) =>
    renderizar(
      <SeccionRecordatorio
        activo
        hora="08:00"
        cuando={{ hora: '08:00', repeticion: { tipo: 'diaria' } }}
        situacion={null}
        avisos={{ ...AVISOS, habitoDeLeer: { titulo: 'Leer un salmo', hora: '07:00' } }}
        alCambiarActivo={() => undefined}
        alCambiarHora={() => undefined}
        {...props}
      />,
    );
  const elAviso = () => screen.queryByText(/Leer un salmo/);

  it('se dice al ponerle hora a un plan de lectura, y cómo hacer que llegue uno solo', async () => {
    pintar({ paraLeer: true });
    expect(elAviso()).toHaveTextContent(/7:00.*la misma hora, los dos llegan juntos/);
    await act(() => usarIdioma('en'));
    expect(elAviso()).toHaveTextContent(/already reminds you to read/);
  });

  it.each([
    ['en lo demás', {}],
    ['con el aviso apagado', { paraLeer: true, activo: false }],
    ['sin ese hábito', { paraLeer: true, avisos: AVISOS }],
  ])('%s, no', (_cual, props) => {
    pintar(props);
    expect(elAviso()).toBeNull();
  });
});

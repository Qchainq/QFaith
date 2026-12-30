// Elegir cuándo se quiere un recordatorio: que se pueda usar, y que diga la verdad.
import { act, fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';

import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import { SeccionAviso } from '../components/SeccionAviso';
import type { AvisosDelFormulario } from '../components/SeccionRecordatorio';
import { comoSeEscribe } from '../models/aviso';
import { pedidoDeOracion } from '../use-cases/recordatoriosConAviso';

let mockDeDoce = false;
jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'es', languageTag: 'es-CO' }],
  getCalendars: () => [{ uses24hourClock: !mockDeDoce }],
}));

const situacionDe = jest.fn();
const AVISOS: AvisosDelFormulario = {
  situacionDe,
  silencio: { desde: '22:00', hasta: '07:00' },
  maximo: 3,
  detalle: 'generico',
  error: null,
  alEncender: () => undefined,
  alAbrirAjustes: () => undefined,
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

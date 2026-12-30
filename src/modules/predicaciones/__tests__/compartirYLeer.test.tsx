// Lo que sale de la aplicación, y el bosquejo entero en una hoja.
import { act, screen, waitFor } from '@testing-library/react-native';
import { Share } from 'react-native';

import { pulsar } from '@modules/biblia/__tests__/pestanaBiblia';
import es from '@shared/i18n/locales/es.json';
import { renderizar } from '@shared/testing/renderizar';

import { HojaDeCompartir } from '../components/HojaDeCompartir';
import { PantallaLeerBosquejo } from '../screens/PantallaLeerBosquejo';
import { bloque, juan10, predicacion } from './predicacionDePrueba';

jest.mock('@shared/services/supabase/rest', () =>
  jest.requireActual('@modules/biblia/__tests__/servidorDeBiblias'),
);

const { compartir } = es.predicaciones;
const una = predicacion({
  bloques: [
    bloque('a', { titulo: 'Las llama', texto: 'No llama al rebaño.', guia: 'Me lo digo a mí.' }),
    bloque('b', { clase: 'conclusion', texto: 'Vuelve a la pregunta.' }),
  ],
});

describe('compartir', () => {
  const alCerrar = jest.fn();
  let compartido: jest.SpiedFunction<typeof Share.share>;
  beforeEach(() => {
    jest.clearAllMocks();
    compartido = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
    renderizar(<HojaDeCompartir predicacion={una} alCerrar={alCerrar} />);
  });
  const loQueSalio = () => compartido.mock.calls[0]![0] as { readonly message: string };

  it('antes se dice que sale sin cifrar, y se ve lo que va a salir', async () => {
    expect(screen.getByText(compartir.aviso.entero)).toBeOnTheScreen();
    expect(screen.getByText(/No llama al rebaño/)).toBeOnTheScreen();
    expect(compartido).not.toHaveBeenCalled();
    await pulsar(compartir.accion);
    expect(loQueSalio().message).toContain('Vuelve a la pregunta.');
    expect(alCerrar).toHaveBeenCalled();
  });

  it('para el grupo no va el bosquejo', async () => {
    await pulsar(compartir.grupo, 'tab');
    expect(screen.getByText(compartir.aviso.grupo)).toBeOnTheScreen();
    await pulsar(compartir.accion);
    const { message } = loQueSalio();
    expect(message).toContain('Conoce a cada una');
    expect(message).toContain(compartir.preguntas.queCambia);
    expect(message).not.toContain('No llama al rebaño');
  });

  it('si el teléfono no lo abre, se dice y no se cierra', async () => {
    compartido.mockRejectedValueOnce(new Error('no hay menú'));
    await pulsar(compartir.accion);
    expect(await screen.findByText(compartir.fallo)).toBeOnTheScreen();
    expect(alCerrar).not.toHaveBeenCalled();
    await pulsar(compartir.accion);
    await waitFor(() => expect(alCerrar).toHaveBeenCalled());
  });
});

describe('leer todo seguido', () => {
  const alLeer = jest.fn();
  const leer = (cual = una) =>
    renderizar(
      <PantallaLeerBosquejo
        predicacion={cual}
        letra={1}
        alCambiarLetra={jest.fn()}
        alLeer={alLeer}
        alVolver={jest.fn()}
      />,
    );

  it('van todas las partes, con su nombre y sin la guía de cada una', () => {
    leer();
    expect(screen.getByText(/No llama al rebaño/)).toBeOnTheScreen();
    expect(screen.getByText(/Vuelve a la pregunta/)).toBeOnTheScreen();
    expect(screen.getByText(/Las llama/)).toBeOnTheScreen();
    expect(screen.queryByText(/Me lo digo a mí/)).toBeNull();
  });

  it('los pasajes, arriba y a mano', async () => {
    leer();
    await pulsar('Juan 10:11-16');
    expect(alLeer).toHaveBeenCalledWith(juan10);
  });

  it('la que se escribió antes de haber partes se lee igual', async () => {
    leer(predicacion({ bosquejo: 'I. Las llama\n\nII. Las guía', bloques: [] }));
    await act(async () => undefined);
    expect(screen.getByText(/Las llama/)).toBeOnTheScreen();
    expect(screen.getByText(/Las guía/)).toBeOnTheScreen();
  });
});

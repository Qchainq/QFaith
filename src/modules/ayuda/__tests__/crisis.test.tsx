// La ayuda en una crisis no depende de que se ofrezca el Acompañante: sale igual con él
// apagado que encendido.
import { act, fireEvent, screen } from '@testing-library/react-native';

import { IaContenedor } from '@modules/ia/screens/IaContenedor';
import { fechaDeHoy } from '@modules/pulso/models/pulso';
import { PulsoContenedor } from '@modules/pulso/screens/PulsoContenedor';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import { ProveedorSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { configuracion } from '@shared/constants/configuracion';
import es from '@shared/i18n/locales/es.json';
import {
  bloquear,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { interactivosDe } from '@shared/testing/accesibilidad';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { AyudaContenedor } from '../screens/AyudaContenedor';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));

const USUARIO = 'usuario-1';
const { ahora } = es.ayuda;
const { ia, pulso } = es;

const pulsar = async (name: string, papel: 'button' | 'radio' = 'button'): Promise<void> => {
  const uno = await screen.findByRole(papel, { name });
  await act(async () => void fireEvent.press(uno));
};
const conSincronizacion = (nodo: React.ReactNode) => {
  const sincronizacion = crearSincronizacionDePrueba({
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
  });
  return renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={async () => sincronizacion}
      sincronizarEnSegundoPlano={false}
    >
      {nodo}
    </ProveedorSincronizacion>,
  );
};

describe.each([
  ['encendido', true],
  ['apagado', false],
])('con el Acompañante %s', (_cual, encendido) => {
  beforeEach(async () => {
    jest.replaceProperty(configuracion, 'acompanante', encendido);
    bloquear();
    await olvidarDispositivo(USUARIO);
    await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  });
  afterEach(() => jest.restoreAllMocks());

  it('hablar con alguien es lo primero de la Ayuda, y se abre', async () => {
    renderizar(<AyudaContenedor correo={null} alVolver={jest.fn()} />);

    expect(interactivosDe(screen.UNSAFE_root).map(({ nombre }) => nombre)[1]).toBe(ahora.titulo);
    await pulsar(ahora.titulo);
    expect(screen.getByText(ahora.peligro.titulo)).toBeTruthy();
    expect(screen.getByRole('button', { name: ahora.escribir })).toBeTruthy();
  });

  it('un día difícil en el Pulso sigue sugiriendo hablar con alguien', async () => {
    conSincronizacion(<PulsoContenedor hoy={fechaDeHoy(new Date())} alLeer={jest.fn()} />);

    await pulsar(pulso.estados.alejadoDeDios, 'radio');
    await pulsar(es.comun.guardar);
    expect(await screen.findByText(pulso.hablarConAlguien)).toBeTruthy();
  });

  it('lo que se escribe en una crisis se contesta aquí, sin permiso y sin enviarlo', async () => {
    const responder = jest.fn();
    conSincronizacion(<IaContenedor proveedor={{ responder }} />);

    await pulsar(ia.ahoraNo);
    fireEvent.changeText(
      await screen.findByLabelText(ia.campoMensaje),
      'ya no quiero seguir viviendo',
    );
    await pulsar(ia.enviar);

    expect(await screen.findByText(ia.crisis)).toBeTruthy();
    expect(screen.getByText(ia.avisoCrisis)).toBeTruthy();
    expect(responder).not.toHaveBeenCalled();
  });
});

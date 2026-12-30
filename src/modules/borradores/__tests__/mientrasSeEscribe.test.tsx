// Lo que llega de otro teléfono con un formulario abierto, de la pantalla a «por decidir».
//
// Un formulario puede quedarse abierto horas, y la aplicación sincroniza sola cada pocos
// minutos. Lo que se comprueba es que quien escribe ni pierde lo que escribía ni borra sin
// saberlo lo que había llegado.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import type { BorradorEntrada } from '@modules/diario/models/entradaDiario';
import { crearRepositorioDiario } from '@modules/diario/repositories/repositorioDiario';
import { DiarioContenedor } from '@modules/diario/screens/DiarioContenedor';
import {
  AJUSTES_DE_PARTIDA,
  PERFIL_DE_PARTIDA,
} from '@modules/perfil/repositories/repositorioCuenta';
import { fechaDeHoy } from '@modules/pulso/models/pulso';
import { crearRepositorioPulso } from '@modules/pulso/repositories/repositorioPulso';
import { PulsoContenedor } from '@modules/pulso/screens/PulsoContenedor';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import { PorDecidirContenedor } from '@modules/sincronizacion/screens/PorDecidirContenedor';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import es from '@shared/i18n/locales/es.json';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import type { RepositorioPerfil } from '@shared/services/supabase/repositorioPerfil';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

jest.mock('@shared/services/supabase/repositorioIglesia', () => ({
  crearRepositorioIglesia: () => ({}),
}));

const USUARIO = 'usuario-1';
const ENTRADA: BorradorEntrada = {
  titulo: 'Retiro',
  cuerpo: 'Primer día.',
  etiquetas: [],
  tipo: 'general',
  fecha: '2026-08-03',
};
const { dosVersiones, dosDeAqui } = es.porDecidir;
/** La cuenta está igual en todas partes: aquí solo se decide sobre lo escrito. */
const repositorioPerfil = {
  leerPerfil: async () => PERFIL_DE_PARTIDA,
  leerAjustes: async () => AJUSTES_DE_PARTIDA,
} as unknown as RepositorioPerfil;

let telefono: Sincronizacion;
let tableta: Sincronizacion;

const claveHash = () => clavesDerivadas().claveHash;
const diarioDe = (aparato: Sincronizacion) =>
  crearRepositorioDiario({ ...aparato, claveDiario: () => claveDeDominio('diario'), claveHash });
const pulsoDe = (aparato: Sincronizacion) =>
  crearRepositorioPulso({ ...aparato, clavePulso: () => claveDeDominio('pulso'), claveHash });
const lasDosSubidas = async (): Promise<void> => {
  await tableta.motor.sincronizar();
  await act(async () => void (await telefono.motor.sincronizar()));
};

beforeEach(async () => {
  useEstadoSincronizacion.getState().reiniciar();
  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'ana@ejemplo.invalid' }, 'telefono');
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  const servidor = crearServidorEnMemoria();
  const aparato = (dispositivoId: string) =>
    crearSincronizacionDePrueba({ usuarioId: USUARIO, remoto: servidor, dispositivoId });
  telefono = aparato('telefono');
  tableta = aparato('tableta');
});

const construir = async (): Promise<Sincronizacion> => telefono;
const enElTelefono = (pantalla: ReactElement) => (
  <ProveedorSincronizacion
    usuarioId={USUARIO}
    dispositivoId="telefono"
    construir={construir}
    sincronizarEnSegundoPlano={false}
  >
    {pantalla}
  </ProveedorSincronizacion>
);
const pulsar = async (nombre: string): Promise<void> => {
  const uno = await screen.findByRole('button', { name: nombre });
  await act(async () => void fireEvent.press(uno));
};

/** La entrada está en los dos, y en el teléfono se ha abierto para corregirla. */
async function conLaEntradaAbierta() {
  const { id } = await diarioDe(telefono).guardar(ENTRADA);
  await telefono.motor.sincronizar();
  await tableta.motor.sincronizar();
  const montado = renderizar(enElTelefono(<DiarioContenedor />));
  await pulsar('Retiro');
  await screen.findByLabelText('Título');
  return { id, montado };
}

it('lo que llega con una entrada abierta espera al lado de lo que se escribe', async () => {
  const { id, montado } = await conLaEntradaAbierta();
  await diarioDe(tableta).guardar({ ...ENTRADA, id, cuerpo: 'Primer día. Y el segundo.' });
  await lasDosSubidas();

  // Lo que hay en pantalla no cambia solo.
  expect(screen.getByDisplayValue('Primer día.')).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText('Título'), 'Retiro de agosto');
  await pulsar('Guardar');

  expect(await screen.findByText('Retiro de agosto')).toBeTruthy();
  await waitFor(() => expect(useEstadoSincronizacion.getState().porDecidir).toBe(1));

  // Se elige con las dos delante, y elegir conservarlas no pierde ninguna.
  montado.rerender(enElTelefono(<PorDecidirContenedor repositorioPerfil={repositorioPerfil} />));
  await pulsar(dosVersiones.ver);
  expect(await screen.findByText(dosVersiones.remota)).toBeTruthy();
  await pulsar(dosVersiones.ambas);
  await screen.findByText(es.porDecidir.vacio.titulo);
  await telefono.motor.sincronizar();
  await tableta.motor.sincronizar();

  expect(
    (await diarioDe(tableta).listar()).entradas
      .map((entrada) => (entrada.cerrada === true ? '' : `${entrada.titulo}: ${entrada.cuerpo}`))
      .sort(),
  ).toEqual(['Retiro de agosto: Primer día.', 'Retiro: Primer día. Y el segundo.']);
});

it('si lo de debajo se cambió en este teléfono, no se dice que venga de otro', async () => {
  const { id, montado } = await conLaEntradaAbierta();
  await diarioDe(telefono).guardar({ ...ENTRADA, id, cuerpo: 'Lo cambió otra pantalla.' });

  fireEvent.changeText(screen.getByLabelText('Título'), 'Retiro de agosto');
  await pulsar('Guardar');
  await screen.findByText('Retiro de agosto');

  montado.rerender(enElTelefono(<PorDecidirContenedor repositorioPerfil={repositorioPerfil} />));
  await pulsar(dosVersiones.ver);
  expect(await screen.findByText(dosDeAqui.local)).toBeTruthy();
  expect(screen.getByText(dosDeAqui.remota)).toBeTruthy();
  expect(screen.queryByText(dosVersiones.remota)).toBeNull();

  await pulsar(dosDeAqui.quedarseRemota);
  expect(await screen.findByText(dosDeAqui.confirmar.remota)).toBeTruthy();
  await pulsar(dosVersiones.confirmar.si);
  await screen.findByText(es.porDecidir.vacio.titulo);
  expect((await diarioDe(telefono).obtener(id))?.cuerpo).toBe('Lo cambió otra pantalla.');
  await telefono.motor.sincronizar();
  await tableta.motor.sincronizar();
  expect((await diarioDe(tableta).obtener(id))?.cuerpo).toBe('Lo cambió otra pantalla.');
});

it('una entrada que se borró en otro teléfono no se abre con lo que tenía', async () => {
  const { id } = await diarioDe(telefono).guardar(ENTRADA);
  renderizar(enElTelefono(<DiarioContenedor />));
  await screen.findByRole('button', { name: 'Retiro' });
  // La lista es de hace un momento: todavía la enseña.
  await telefono.motor.registrarEliminacionLocal('journal_entries', id);

  await pulsar('Retiro');

  expect(await screen.findByText(es.notificaciones.apertura.noExiste)).toBeTruthy();
});

describe('lo que ya se respondió hoy en otro teléfono', () => {
  const hoy = fechaDeHoy();
  const abrirElPulso = async (): Promise<void> => {
    renderizar(enElTelefono(<PulsoContenedor hoy={hoy} alLeer={jest.fn()} />));
    await screen.findByText('¿Cómo está tu corazón hoy?');
  };
  const responderEnLaTableta = async (): Promise<void> => {
    await pulsoDe(tableta).guardar({ fecha: hoy, estado: 'triste', nota: 'Una semana larga.' });
    await lasDosSubidas();
    await waitFor(async () => expect(await pulsoDe(telefono).deLaFecha(hoy)).not.toBeNull());
  };

  it('no borra su nota, ni quita la pantalla a quien está respondiendo', async () => {
    await abrirElPulso();
    const paz = await screen.findByRole('radio', { name: es.pulso.estados.enPaz });
    await act(async () => void fireEvent.press(paz));
    await responderEnLaTableta();
    await act(async () => {});

    await pulsar('Guardar');

    expect(await screen.findByText(es.pulso.hoy.enPaz)).toBeTruthy();
    const [conflicto] = await telefono.motor.conflictosPendientes();
    expect(conflicto?.metadatosRemotos).toMatchObject({ mood_code: 'triste' });
  });

  it('se ve si aquí aún no se había empezado', async () => {
    await abrirElPulso();

    await responderEnLaTableta();

    expect(await screen.findByText(es.pulso.hoy.triste)).toBeTruthy();
  });
});

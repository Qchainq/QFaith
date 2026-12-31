// La oración que comparte quien participa, sin ninguna iglesia de por medio: si no saliera en su
// ficha no se vería en ningún sitio, y esa persona creería que alguien ora por ella.
import { act, fireEvent, screen } from '@testing-library/react-native';

import { sinVinculo } from '@modules/acompanamiento/models/registros';
import { alcanceDe, compartirPeticion } from '@modules/iglesia/use-cases/compartirPeticion';
import { derivarParDeCompartir } from '@shared/services/crypto/comparticion';
import { generarClaveMaestra } from '@shared/services/crypto/servicioCriptografia';
import es from '@shared/i18n/locales/es.json';
import { parDeCompartir } from '@shared/services/keys/servicioClaves';
import type { RepositorioComparticion } from '@shared/services/supabase/repositorioComparticion';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { crearIglesiaEnMemoria, type IglesiaEnMemoria } from '@shared/testing/iglesiaEnMemoria';

import { boton, cabecera, prepararPersonas, pulsar, USUARIO, verParte } from './fichaMontada';

const mockRepos: { iglesia?: RepositorioIglesia; comparticion?: RepositorioComparticion } = {};
jest.mock('@shared/services/supabase/repositorioIglesia', () => ({
  ...jest.requireActual<object>('@shared/services/supabase/repositorioIglesia'),
  crearRepositorioIglesia: () => mockRepos.iglesia,
}));
jest.mock('@shared/services/supabase/repositorioComparticion', () => ({
  ...jest.requireActual<object>('@shared/services/supabase/repositorioComparticion'),
  crearRepositorioComparticion: () => mockRepos.comparticion,
}));
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  usePerfil: () => ({ data: { nombre: 'Elisa' } }),
  useAjustes: () => ({ data: undefined }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: () => undefined }),
}));
jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  tokenAcceso: async (usuarioId: string) => usuarioId,
}));

const { recibidas, deUnaPersona } = es.compartir;
const PIDE = 'Marta te pide que ores';
const POR_EL_VIAJE = '11111111-1111-4111-8111-111111111111';
const POR_LA_MUDANZA = '22222222-2222-4222-8222-222222222222';

let todo: Awaited<ReturnType<typeof prepararPersonas>>;
let iglesia: IglesiaEnMemoria;
const claves = new Map<string, Uint8Array>();

/** Alguien a quien acompaña, y que empezó con un código: no es de ninguna iglesia. */
async function acompana(nombre: string, cuenta: string): Promise<void> {
  claves.set(cuenta, generarClaveMaestra());
  iglesia.datos.claves.set(cuenta, derivarParDeCompartir(claves.get(cuenta)!).publicaBase64);
  const id = todo.entreDos.porLaIglesia(USUARIO, cuenta, 'iglesia');
  await todo.anotar({
    ...sinVinculo(await todo.ponerPersona(nombre)),
    acompanamientoId: id,
  });
  iglesia.datos.mentorias.push({
    id,
    church_id: null,
    mentor_user_id: USUARIO,
    mentee_user_id: cuenta,
    status: 'active',
  });
}
async function comparte(cuenta: string, peticionId: string, titulo: string): Promise<void> {
  iglesia.datos.nube.add(peticionId);
  const { comparticion } = iglesia.para(cuenta);
  const camino = {
    via: 'mentor' as const,
    id: iglesia.datos.mentorias.find((una) => una.mentee_user_id === cuenta)!.id,
  };
  const { personas } = await alcanceDe(comparticion, camino);
  await compartirPeticion(comparticion, {
    usuarioId: cuenta,
    peticionId,
    contenido: { titulo, detalle: 'Sale el martes temprano.' },
    camino,
    personas,
    caducaEn: null,
    subir: async () => undefined,
  });
}
const abrirA = async (nombre: string): Promise<void> => {
  const suya = await screen.findByLabelText(nombre);
  await act(async () => void fireEvent.press(suya));
  await cabecera(nombre);
};

beforeEach(async () => {
  todo = await prepararPersonas();
  iglesia = crearIglesiaEnMemoria();
  iglesia.datos.claves.set(USUARIO, parDeCompartir().publicaBase64);
  Object.assign(mockRepos, iglesia.para(USUARIO));
  await acompana('Marta', 'marta');
});
afterEach(() => jest.useRealTimers());

it('se dice en su ficha, se lee entera, y al orar deja de pedirse', async () => {
  await comparte('marta', POR_EL_VIAJE, 'Por el viaje');
  todo.montar();
  await abrirA('Marta');
  await pulsar(PIDE);

  expect(await cabecera(deUnaPersona.titulo)).toBeTruthy();
  expect(screen.getByText('Por el viaje')).toBeTruthy();
  expect(screen.getByText('Sale el martes temprano.')).toBeTruthy();
  await pulsar('Orar por Marta');
  expect(await screen.findByText(recibidas.orando)).toBeTruthy();

  await pulsar(es.comun.volver);
  await cabecera('Marta');
  await esperarQueSeVaya(() => boton(PIDE));
});

it('orar por una persona no olvida que se ora por otra', async () => {
  await acompana('Ruth', 'ruth');
  await comparte('marta', POR_EL_VIAJE, 'Por el viaje');
  await comparte('ruth', POR_LA_MUDANZA, 'Por la mudanza');
  todo.montar();
  for (const nombre of ['Marta', 'Ruth']) {
    await abrirA(nombre);
    await pulsar(`${nombre} te pide que ores`);
    // Lo de la otra no sale aquí.
    expect(await screen.findAllByText(/^Por (el viaje|la mudanza)$/)).toHaveLength(1);
    await pulsar(`Orar por ${nombre}`);
    await screen.findByText(recibidas.orando);
    await pulsar(es.comun.volver);
    await cabecera(nombre);
    await pulsar(es.comun.volver);
  }
  await abrirA('Marta');
  await esperarQueSeVaya(() => boton(PIDE));
});

it('se quita de la lista después de preguntarlo', async () => {
  await comparte('marta', POR_EL_VIAJE, 'Por el viaje');
  todo.montar();
  await abrirA('Marta');
  await pulsar(PIDE);
  await pulsar(`${es.comun.masOpciones}: Por el viaje`);
  expect(await screen.findByText(recibidas.quitarPregunta)).toBeTruthy();
  await pulsar(recibidas.quitarSi);
  await esperarQueSeVaya(() => screen.queryByText('Por el viaje'));
  expect(screen.queryByText(deUnaPersona.titulo)).toBeNull();
});

it('si no se puede mirar se dice allí, y no se afirma que no haya pedido nada', async () => {
  mockRepos.comparticion = {
    ...iglesia.para(USUARIO).comparticion,
    recibidas: () => Promise.reject(new TypeError('Network request failed')),
  };
  todo.montar();
  await abrirA('Marta');
  await verParte('Sobre Marta');
  await pulsar(new RegExp(`^${es.personas.ficha.sobre.participar}`));
  expect(
    await screen.findByText(deUnaPersona.sinCargar.replace('{{nombre}}', 'Marta')),
  ).toBeTruthy();
});

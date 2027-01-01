// «¿Qué personas necesitan acompañamiento?», con las personas, la agenda y lo que ellas enseñan de
// verdad: a quién se propone cuando además está en un grupo, o ya se ven cada cierto tiempo.
import { act, fireEvent, screen } from '@testing-library/react-native';

import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import { HOY, prepararPersonas, pulsar } from '@modules/personas/__tests__/fichaMontada';
import es from '@shared/i18n/locales/es.json';

import { claveDeOrganizar } from '../../models/clave';
import { AgendaContenedor } from '../../screens/AgendaContenedor';
import { CADA_SEMANA, TAREA } from '../enMemoria';

const mockAjustes = AJUSTES_POR_DEFECTO;
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  ...jest.requireActual<object>('@modules/perfil/hooks/usePerfil'),
  useAjustes: () => ({ data: mockAjustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
}));
jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  ...jest.requireActual<object>('@shared/services/auth/servicioAutenticacion'),
  tokenAcceso: async (usuarioId: string) => usuarioId,
}));

const { semana } = es.agenda.organizar;
const { porque } = semana.personas;
const DEL_GRUPO = ['Ana', 'Luis', 'Marta', 'Teo'];

let app: Awaited<ReturnType<typeof prepararPersonas>>;
beforeEach(async () => {
  app = await prepararPersonas();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const sinIglesia = { misIglesias: async () => [], misMembresias: async () => [] } as never;
const preguntarPorLasPersonas = async (): Promise<void> => {
  app.montarOtra(
    <AgendaContenedor
      repositorioIglesia={sinIglesia}
      porSeguir={{ clave: claveDeOrganizar('semana') }}
      alAbrirFuera={jest.fn()}
    />,
  );
  await pulsar(semana.siguiente);
  await screen.findByRole('header', { name: semana.preguntas.personas });
};
const propuesta = (nombre: string) => screen.queryByRole('checkbox', { name: new RegExp(nombre) });

it('quien está en el grupo se propone igual; con quien ya se queda a solas, no', async () => {
  const marta = await app.ponerPersona('Marta');
  for (const nombre of ['Ana', 'Luis', 'Teo', 'Noa']) {
    await app.ponerPersona(nombre, { cadaCuanto: 'dosSemanas' });
  }
  await app.participa(marta, { hablar: { id: 'h', dia: HOY } });
  await app.ponerApunte({
    titulo: 'Grupo',
    personas: DEL_GRUPO,
    fecha: '2026-11-04',
    hora: '19:00',
    repeticion: { ...CADA_SEMANA },
  });
  await app.ponerApunte({ titulo: 'Escribir al grupo', personas: DEL_GRUPO }, TAREA);
  await app.ponerApunte({ titulo: 'Café', personas: ['Luis'], fecha: '2026-12-31' });
  // Se vieron el jueves pasado, y la próxima es el jueves que viene: esta semana no hay ninguna.
  await app.ponerApunte({
    titulo: 'Paseo',
    personas: ['Noa'],
    fecha: '2026-12-10',
    repeticion: { ...CADA_SEMANA, intervalo: 2 },
  });

  await preguntarPorLasPersonas();
  expect(await screen.findByText(porque.pidioHablar)).toBeTruthy();
  expect(propuesta('Marta')).toBeTruthy();
  expect(screen.getAllByText(porque.toca.dosSemanas)).toHaveLength(2);
  expect(propuesta('Ana')).toBeTruthy();
  expect(propuesta('Teo')).toBeTruthy();
  expect(propuesta('Luis')).toBeNull();
  expect(propuesta('Noa')).toBeNull();
  // Por qué, y nunca cuánto hace.
  expect(screen.queryByText(/hace \d|\d+ (días|semanas)|desde el/i)).toBeNull();

  await act(async () => void fireEvent.press(propuesta('Marta')!));
  expect(propuesta('Marta')?.props.accessibilityState).toMatchObject({ checked: true });
});

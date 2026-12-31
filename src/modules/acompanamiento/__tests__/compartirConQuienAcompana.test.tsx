// Compartir una oración con quien acompaña, cuando se empezó con un código: ninguna iglesia dice
// cómo se llama, y con dos personas no se sabría a cuál se le va a enviar.
import { screen } from '@testing-library/react-native';

import { OracionContenedor } from '@modules/oracion/screens/OracionContenedor';
import es from '@shared/i18n/locales/es.json';
import type { RepositorioComparticion } from '@shared/services/supabase/repositorioComparticion';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { crearIglesiaEnMemoria } from '@shared/testing/iglesiaEnMemoria';

import { escribirEn, prepararDeDos, pulsar, YO } from './deDosMontado';
import { mioDe } from './registrosDeEjemplo';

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
  ...jest.requireActual<object>('@modules/perfil/hooks/usePerfil'),
  useCopiaEnLaNube: () => ({ encendida: true, seSabe: true, soloConWifi: false }),
}));

afterEach(() => jest.useRealTimers());
afterAll(() => useEstadoSesion.getState().cerrarSesion());

const { oracion, compartir } = es;

it('cada una sale con el nombre que se sabe de ella', async () => {
  const deDos = await prepararDeDos();
  const iglesia = crearIglesiaEnMemoria();
  Object.assign(mockRepos, iglesia.para(YO));
  for (const [id, quien] of [
    ['a-1', 'Elisa'],
    ['a-2', 'Ruth'],
  ] as const) {
    iglesia.datos.mentorias.push({
      id,
      church_id: null,
      mentor_user_id: quien,
      mentee_user_id: YO,
      status: 'active',
    });
    await deDos.guardar(mioDe(id, { quien }));
  }
  deDos.montar(<OracionContenedor porSeguir={{ clave: 'nuevo' }} />);
  await escribirEn(oracion.campoTitulo, 'Por el viaje');
  await pulsar(oracion.guardar);
  await pulsar('Por el viaje');
  await pulsar(oracion.compartir);
  await screen.findByRole('radio', { name: `Elisa, ${compartir.con.mentor}` });
  expect(screen.getByRole('radio', { name: `Ruth, ${compartir.con.mentor}` })).toBeTruthy();
});

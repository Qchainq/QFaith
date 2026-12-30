// Cuándo se abre el aviso que alguien ha tocado: nunca antes de saber quién hay
// delante, y nunca para otra persona.
import { act, renderHook } from '@testing-library/react-native';

import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { useEstadoSesion, type FaseSesion } from '@shared/state/estadoSesion';

import { useAvisoTocado } from '../hooks/useAvisoTocado';

const HABITO = {
  ruta: 'Habitos',
  entidadId: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
  categoria: 'habito',
} as const;

function montar(fase: FaseSesion) {
  useEstadoSesion.setState({ fase });
  const telefono = puertoDePrueba();
  const servicio = crearServicioNotificaciones(telefono.puerto);
  const { result, unmount } = renderHook(() => useAvisoTocado(servicio));
  return {
    porAbrir: () => result.current.tocado,
    abrirlo: () => act(() => result.current.alAbrirlo()),
    tocar: () => act(() => telefono.tocar(HABITO)),
    pasarA: (otra: FaseSesion) => act(() => useEstadoSesion.setState({ fase: otra })),
    desmontar: unmount,
    oyentes: telefono.oyentes,
  };
}

it('con la sesión abierta se abre enseguida, y una sola vez', () => {
  const { tocar, porAbrir, abrirlo } = montar('lista');
  expect(porAbrir()).toBeNull();

  tocar();
  expect(porAbrir()).toEqual(HABITO);

  abrirlo();
  expect(porAbrir()).toBeNull();
});

it('al arrancar bloqueada espera a que la persona se identifique', () => {
  const { tocar, porAbrir, pasarA } = montar('comprobando');
  tocar();
  expect(porAbrir()).toBeNull();

  pasarA('bloqueada');
  expect(porAbrir()).toBeNull();

  pasarA('lista');
  expect(porAbrir()).toEqual(HABITO);
});

it.each<FaseSesion>([
  'onboarding',
  'sinSesion',
  'contrasenaOlvidada',
  'preparandoCuenta',
  'confirmandoCorreo',
  'restaurando',
])('sin nadie dentro (%s) se olvida: quien entre después puede ser otra persona', (fase) => {
  const { tocar, porAbrir, pasarA } = montar(fase);
  tocar();
  pasarA('lista');

  expect(porAbrir()).toBeNull();
});

it('también si se cierra la sesión desde la pantalla de bloqueo', () => {
  const { tocar, porAbrir, pasarA } = montar('bloqueada');
  tocar();
  pasarA('sinSesion');
  pasarA('lista');

  expect(porAbrir()).toBeNull();
});

it('deja de escuchar al desmontarse', () => {
  const { desmontar, oyentes } = montar('lista');
  expect(oyentes.size).toBe(1);

  desmontar();
  expect(oyentes.size).toBe(0);
});

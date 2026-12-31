// Lo que preguntan las demás pantallas: si hay reflexión de estos días, y cuáles se han escrito.
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';

import { conCuenta, cuenta } from '@modules/biblia/__tests__/pestanaBiblia';
import { useGuardarEntrada } from '@modules/diario/hooks/useDiario';
import { inicializarI18n } from '@shared/i18n';
import { moverDia } from '@shared/i18n/calendario';

import {
  useReflexionDeLaSemana,
  useReflexionesRecientes,
  useSeHaReflexionadoHoy,
} from '../hooks/useReflexiones';
import { DE_JUAN, DE_LA_SEMANA, HOY, JUAN, unaEntrada } from './cuentaDeReflexion';

const i18n = inicializarI18n();
const mirar = async () => {
  const consultas = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { gcTime: 0 } },
  });
  const envoltorio = ({ children }: { readonly children: ReactNode }) => (
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={consultas}>{conCuenta(children)}</QueryClientProvider>
    </I18nextProvider>
  );
  const { result } = renderHook(
    () => ({
      semana: useReflexionDeLaSemana(HOY),
      recientes: useReflexionesRecientes(HOY, 7),
      hoy: useSeHaReflexionadoHoy(HOY, JUAN),
      deNinguno: useSeHaReflexionadoHoy(HOY, null),
      guardar: useGuardarEntrada().mutateAsync,
    }),
    { wrapper: envoltorio },
  );
  await waitFor(() => expect(result.current?.semana).toBeDefined());
  return result;
};

it('sin haber escrito nada, que no hay, y no que no se sabe', async () => {
  const { current } = await mirar();
  expect(current).toMatchObject({ semana: null, recientes: [], hoy: false, deNinguno: false });
});

it('cada una donde le toca, y la de la semana solo en su sitio', async () => {
  const semana = await unaEntrada({ cuerpo: 'Que escuchar acompaña.', reflexion: DE_LA_SEMANA });
  const deAyer = await unaEntrada({ fecha: moverDia(HOY, -1), cuerpo: 'De noche.' });
  const { current } = await mirar();
  expect(current.semana).toEqual({ id: semana.id, texto: 'Que escuchar acompaña.', fecha: HOY });
  expect(current.recientes).toEqual([
    {
      id: deAyer.id,
      fecha: moverDia(HOY, -1),
      pasaje: JUAN,
      cita: 'Juan 3:2-4',
      texto: 'De noche.',
    },
  ]);
  // Ayer no es hoy.
  expect(current.hoy).toBe(false);
});

it('nada de lo que hay en el Arca', async () => {
  await unaEntrada({ reflexion: DE_LA_SEMANA, protegidaConArca: true });
  await unaEntrada({ protegidaConArca: true });
  const { current } = await mirar();
  expect(current).toMatchObject({ semana: null, recientes: [], hoy: false });
});

it('al escribirla en cualquier sitio se sabe, sin volver a abrir la pantalla', async () => {
  const leido = jest.spyOn(cuenta.sincronizacion.almacen, 'listar');
  const result = await mirar();
  // Las tres miran lo mismo: se lee una vez.
  expect(leido.mock.calls.filter(([tipo]) => tipo === 'journal_entries')).toHaveLength(1);
  await act(async () => {
    await result.current.guardar({
      titulo: 'Reflexión sobre Juan 3:2-4',
      cuerpo: 'De noche.',
      etiquetas: [],
      tipo: 'reflection',
      fecha: HOY,
      reflexion: DE_JUAN,
      marca: null,
    });
  });
  await waitFor(() => expect(result.current.hoy).toBe(true));
  expect(result.current.recientes).toHaveLength(1);
  expect(result.current.semana).toBeNull();
});

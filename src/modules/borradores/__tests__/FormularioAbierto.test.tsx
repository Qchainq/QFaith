// Lo que recibe un formulario al abrirse no cambia mientras se escribe en él.
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { z } from 'zod';

import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import {
  bloquear,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { FormularioAbierto } from '../components/FormularioAbierto';

const USUARIO = 'usuario-1';
const esquema = z.object({ texto: z.string() });

let sincronizacion: Sincronizacion;
let consultas: QueryClient;
let pintados: string[];

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo();
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  sincronizacion = crearSincronizacionDePrueba({
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
  });
  pintados = [];
});

const construir = async (): Promise<Sincronizacion> => sincronizacion;
const buscar = jest.fn(async (clave: string): Promise<string | null> => `guardado ${clave}`);

function Consultas() {
  consultas = useQueryClient();
  return null;
}
const conClave = (clave: string) => (
  <ProveedorSincronizacion
    usuarioId={USUARIO}
    dispositivoId="dispositivo-1"
    construir={construir}
    sincronizarEnSegundoPlano={false}
  >
    <Consultas />
    <FormularioAbierto
      tipo="journal_entries"
      clave={clave}
      esquema={esquema}
      buscar={buscar}
      titulo="Diario"
      alVolver={() => undefined}
    >
      {({ registro, aMedias }) => {
        const visto = `${registro ?? 'nuevo'}, ${aMedias.contenido?.valores.texto ?? 'sin copia'}`;
        pintados.push(visto);
        return <Text>{visto}</Text>;
      }}
    </FormularioAbierto>
  </ProveedorSincronizacion>
);

it('al desbloquear se relee todo, y el formulario sigue con lo que tenía', async () => {
  renderizar(conClave('a'));
  await screen.findByText('guardado a, sin copia');

  buscar.mockResolvedValueOnce('cambiado por debajo');
  await act(async () => consultas.invalidateQueries());
  // Ha llegado, y ha dado tiempo a pintarlo.
  const [releida] = consultas.getQueriesData<{ registro: string }>({
    queryKey: ['borradores', USUARIO, 'formulario'],
  });
  expect(releida?.[1]?.registro).toBe('cambiado por debajo');
  await act(async () => new Promise((seguir) => setTimeout(seguir, 20)));

  expect(screen.getByText('guardado a, sin copia')).toBeTruthy();
  expect(new Set(pintados)).toEqual(new Set(['guardado a, sin copia']));
});

it('al pasar a otro sin cerrar, nada del primero llega al segundo', async () => {
  const montado = renderizar(conClave('a'));
  await screen.findByText('guardado a, sin copia');
  pintados = [];

  montado.rerender(conClave('b'));

  expect(await screen.findByText('guardado b, sin copia')).toBeTruthy();
  expect(new Set(pintados)).toEqual(new Set(['guardado b, sin copia']));
});

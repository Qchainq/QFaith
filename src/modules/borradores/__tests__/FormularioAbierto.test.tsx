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

import {
  FormularioAbierto,
  type Abierto,
  type PropsFormularioAbierto,
} from '../components/FormularioAbierto';

const USUARIO = 'usuario-1';
const esquema = z.object({ texto: z.string() });

let sincronizacion: Sincronizacion;
let consultas: QueryClient;
let pintados: string[];

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo(USUARIO);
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

describe('la marca de lo que se abrió', () => {
  const guardar = (texto: string, id = 'a') =>
    sincronizacion.motor.registrarCambioLocal({
      id,
      tipoEntidad: 'journal_entries',
      sobre: {
        encryptedPayload: texto,
        encryptionVersion: 1,
        keyId: 'k1',
        nonce: 'nonce',
        contentHash: texto,
      },
      metadatos: {},
    });
  let abierto: Abierto<{ texto: string }, string>;
  const abrir = (props: Partial<PropsFormularioAbierto<{ texto: string }, string>> = {}) =>
    renderizar(
      <ProveedorSincronizacion
        usuarioId={USUARIO}
        dispositivoId="dispositivo-1"
        construir={construir}
        sincronizarEnSegundoPlano={false}
      >
        <FormularioAbierto
          tipo="journal_entries"
          clave="a"
          esquema={esquema}
          titulo="Diario"
          alVolver={() => undefined}
          {...props}
        >
          {(dado) => {
            abierto = dado;
            return <Text>{dado.registro ?? 'nuevo'}</Text>;
          }}
        </FormularioAbierto>
      </ProveedorSincronizacion>,
    );

  it('es la de cuando se abrió, hasta que se guarda y se sigue en él', async () => {
    await guardar('primero');
    abrir({ buscar });
    await screen.findByText('guardado a');
    expect(abierto.marca?.sobre.contentHash).toBe('primero');

    await guardar('segundo');
    expect(abierto.marca?.sobre.contentHash).toBe('primero');
    await act(async () => abierto.yaGuardado());
    expect(abierto.marca?.sobre.contentHash).toBe('segundo');
  });

  it('se pide por el identificador, si no es la clave', async () => {
    await guardar('primero', 'el-id');
    abrir({ clave: '2026-08-03', buscar, idDe: () => 'el-id' });
    await screen.findByText('guardado 2026-08-03');
    expect(abierto.marca?.sobre.contentHash).toBe('primero');
  });

  it('lo que se trae de una lista solo vale si todavía no hay nada guardado', async () => {
    const montado = abrir({ registro: 'de la lista', buscar: async () => null });
    expect(await screen.findByText('de la lista')).toBeTruthy();
    expect(abierto.marca).toBeNull();
    montado.unmount();

    await guardar('primero');
    abrir({ registro: 'de la lista', buscar });
    expect(await screen.findByText('guardado a')).toBeTruthy();
  });
});

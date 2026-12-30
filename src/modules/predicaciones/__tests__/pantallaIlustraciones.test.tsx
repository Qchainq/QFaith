// «Tus ilustraciones», con el cifrado y la base de verdad debajo.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useWindowDimensions } from 'react-native';

import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { crearRepositorioBorradores } from '@modules/borradores/repositories/repositorioBorradores';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import type { AlmacenLocal } from '@shared/database/tipos';
import es from '@shared/i18n/locales/es.json';
import en from '@shared/i18n/locales/en.json';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import { usePredicaciones } from '../hooks/usePredicaciones';
import { crearRepositorioPredicaciones } from '../repositories/repositorioPredicaciones';
import { IlustracionesContenedor } from '../screens/IlustracionesContenedor';
import { bloque, juan10, predicacion } from './predicacionDePrueba';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions');
const enUnTelefono = (width: number, fontScale: number): void => {
  jest.mocked(useWindowDimensions).mockReturnValue({ width, height: 844, scale: 2, fontScale });
};

const { ilustraciones, eliminar } = es.predicaciones;
const USUARIO = 'usuario-1';
let almacen: AlmacenLocal;
let sincronizacion: Sincronizacion;
const alAbrirPredicacion = jest.fn();
const alTocar = jest.fn();
const alVolver = jest.fn();

beforeEach(async () => {
  jest.clearAllMocks();
  enUnTelefono(390, 1);
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  almacen = crearAlmacenEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({
    almacen,
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
    dispositivoId: 'dispositivo-1',
  });
});
afterEach(async () => {
  await usarIdioma('es');
});

const claveHash = () => clavesDerivadas().claveHash;
const repo = () =>
  crearRepositorioPredicaciones({
    motor: sincronizacion.motor,
    almacen,
    usuarioId: USUARIO,
    clave: () => claveDeDominio('agenda'),
    claveHash,
  });
const borradores = () =>
  crearRepositorioBorradores({ almacen, usuarioId: USUARIO, claveDeDominio, claveHash });

const apuntar = (titulo: string, texto: string) =>
  repo().guardarIlustracion({
    contenido: { clase: 'ilustracion', titulo, texto, pasajes: [] },
  });
/** Una predicación con esa ilustración en uno de sus bloques. */
const usarla = async (deIlustracion: string, titulo: string, fecha: string) => {
  const {
    id: _,
    creadoEn: __,
    actualizadoEn: ___,
    ...contenido
  } = predicacion({
    titulo,
    fecha,
    bloques: [bloque('a'), bloque('b', { clase: 'ilustracion', deIlustracion })],
  });
  return repo().guardar({ contenido });
};

function Ilustraciones({ porAbrir }: { readonly porAbrir: string | null }) {
  const { data } = usePredicaciones();
  return data === undefined ? null : (
    <IlustracionesContenedor
      ilustraciones={data.ilustraciones}
      predicaciones={data.todos}
      porAbrir={porAbrir}
      alAbrirPredicacion={alAbrirPredicacion}
      alTocar={alTocar}
      alVolver={alVolver}
    />
  );
}
const construir = async (): Promise<Sincronizacion> => sincronizacion;
const abrir = async (porAbrir: string | null = null) => {
  const montada = renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={construir}
      sincronizarEnSegundoPlano={false}
    >
      <Ilustraciones porAbrir={porAbrir} />
    </ProveedorSincronizacion>,
  );
  await screen.findByRole('button', { name: /^(Volver|Cerrar|Back|Close)$/ });
  return montada;
};
const tocar = async (nombre: string | RegExp) => {
  const cual = await screen.findByRole('button', { name: nombre });
  await act(async () => void fireEvent.press(cual));
};
const escribir = (campo: string, texto: string) =>
  act(async () => void fireEvent.changeText(screen.getByLabelText(campo), texto));

it('sin ninguna, invita a apuntar la primera; y al guardarla, está en la lista', async () => {
  await abrir();
  expect(screen.getByText(ilustraciones.vacio.titulo)).toBeTruthy();
  expect(screen.queryByLabelText(ilustraciones.buscar)).toBeNull();
  await tocar(ilustraciones.apuntar);
  expect((await screen.findByLabelText(ilustraciones.texto)).props.autoFocus).toBe(true);
  await escribir(ilustraciones.tituloDe, 'La lámpara\ndel faro');
  await escribir(ilustraciones.texto, 'La encendía también las noches sin barcos.');
  // El campo sale al pedirlo, y lo escrito se guarda sin tener que añadirlo antes.
  await tocar(es.biblia.enlazar.campo);
  await escribir(es.biblia.enlazar.campo, 'Juan 10');
  await tocar(es.comun.guardar);

  expect(await screen.findByText('La lámpara del faro')).toBeTruthy();
  const { ilustraciones: apuntadas } = await repo().leer();
  expect(apuntadas).toMatchObject([
    {
      titulo: 'La lámpara del faro',
      texto: 'La encendía también las noches sin barcos.',
      pasajes: [{ libro: 'JHN', capitulo: 10 }],
    },
  ]);
  // Cerrada: en el teléfono no hay ni una palabra suya a la vista.
  expect(JSON.stringify(await almacen.listar('teachings'))).not.toContain('barcos');
});

it('sin título, se llama como empieza; y sin nada, se dice y no se guarda', async () => {
  await abrir(CLAVE_NUEVO);
  await tocar(es.comun.guardar);
  expect(await screen.findByText(es.predicaciones.errores.ilustracionVacia)).toBeTruthy();
  await escribir(ilustraciones.texto, 'El pozo del pueblo se secó en agosto');
  await tocar(es.comun.guardar);
  // Vino solo a apuntarla: vuelve a donde estaba.
  await waitFor(() => expect(alVolver).toHaveBeenCalledTimes(1));
  expect((await repo().leer()).ilustraciones[0]?.titulo).toMatch(/^El pozo del pueblo/);
});

describe('con varias', () => {
  const preparar = async () => {
    const faro = await apuntar('La lámpara del faro', 'También las noches sin barcos.');
    const pozo = await apuntar('El pozo', 'Se secó en agosto, y nadie lo contó.');
    await usarla(faro.id, 'La luz', '2026-11-01');
    await usarla(faro.id, 'El buen pastor', '2026-12-06');
    return { faro, pozo };
  };

  it('se buscan sin tildes, y se dice si no hay ninguna', async () => {
    await preparar();
    await abrir();
    await escribir(ilustraciones.buscar, 'lampara noches');
    expect(screen.getByText('La lámpara del faro')).toBeTruthy();
    expect(screen.queryByText('El pozo')).toBeNull();
    await escribir(ilustraciones.buscar, 'tractor');
    expect(screen.getByText(ilustraciones.sinResultados)).toBeTruthy();
    await escribir(ilustraciones.buscar, '');
    expect(screen.getByText('El pozo')).toBeTruthy();
  });

  it('cada una dice dónde se usó, y desde ella se va a cada predicación', async () => {
    await preparar();
    await abrir();
    expect(screen.getByText('Está en 2 de las que has preparado')).toBeTruthy();
    await tocar(/^La lámpara del faro/);
    expect(await screen.findByText(ilustraciones.dondeEsta)).toBeTruthy();
    // La más reciente, primero.
    const suyas = screen.getAllByRole('button', { name: /(El buen pastor|La luz)/ });
    expect(suyas.map(({ props }) => String(props.accessibilityLabel))).toEqual([
      expect.stringMatching(/^El buen pastor/),
      expect.stringMatching(/^La luz/),
    ]);
    await tocar(/^La luz/);
    expect(alAbrirPredicacion).toHaveBeenCalledTimes(1);
  });

  it('se corrige, y la predicación que la lleva se queda como estaba', async () => {
    const { faro } = await preparar();
    await abrir();
    await tocar(/^La lámpara del faro/);
    await screen.findByLabelText(ilustraciones.texto);
    await escribir(ilustraciones.texto, 'Y también las de niebla.');
    await tocar(es.comun.guardar);
    expect(await screen.findByText('Y también las de niebla.')).toBeTruthy();
    const { ilustraciones: suyas, todos } = await repo().leer();
    expect(suyas).toHaveLength(2);
    expect(suyas.find(({ id }) => id === faro.id)?.texto).toBe('Y también las de niebla.');
    expect(todos.every(({ bloques }) => bloques[1]?.texto === 'b')).toBe(true);
  });

  it('eliminarla pregunta antes, y va a la papelera', async () => {
    const { pozo } = await preparar();
    await abrir();
    await tocar(/^El pozo/);
    await tocar(eliminar.accion);
    expect(screen.getByText(new RegExp(eliminar.ayuda.slice(0, 20)))).toBeTruthy();
    await act(
      async () =>
        void fireEvent.press(screen.getAllByRole('button', { name: eliminar.accion }).at(-1)!),
    );
    await waitFor(() => expect(screen.queryByText('El pozo')).toBeNull());
    expect(await repo().obtenerIlustracion(pozo.id)).toBeNull();
    expect((await almacen.listarEliminados()).map(({ id }) => id)).toEqual([pozo.id]);
  });
});

it('lo que se queda a medias está al volver, y no se mezcla con una predicación nueva', async () => {
  const montada = await abrir(CLAVE_NUEVO);
  await escribir(ilustraciones.texto, 'A medias');
  await waitFor(
    async () =>
      expect(await borradores().listar()).toEqual([
        { tipo: 'teachings', clave: `ilustracion:${CLAVE_NUEVO}` },
      ]),
    { timeout: 4000 },
  );
  montada.unmount();
  await act(async () => undefined);
  await abrir(CLAVE_NUEVO);
  await waitFor(() =>
    expect(screen.getByLabelText(ilustraciones.texto).props.value).toBe('A medias'),
  );
  expect(alTocar).toHaveBeenLastCalledWith(true);
});

it('si no se puede guardar, lo escrito sigue ahí y se dice', async () => {
  await abrir(CLAVE_NUEVO);
  await escribir(ilustraciones.texto, 'Lo que costó escribir');
  jest.spyOn(sincronizacion.motor, 'registrarCambioLocal').mockRejectedValue(new Error('lleno'));
  await tocar(es.comun.guardar);
  expect(await screen.findByText(es.errores.guardar)).toBeTruthy();
  expect(screen.getByLabelText(ilustraciones.texto).props.value).toBe('Lo que costó escribir');
});

it('una que ya no está, se dice', async () => {
  await abrir('no-existe');
  expect(await screen.findByText(es.notificaciones.apertura.noExiste)).toBeTruthy();
});

it.each([
  ['un teléfono', 390, 1],
  ['uno pequeño con la letra grande', 320, 1.6],
])('con lector de pantalla, en %s', async (_cual, ancho, letra) => {
  enUnTelefono(ancho, letra);
  const faro = await apuntar('La lámpara del faro', 'También las noches sin barcos.');
  await usarla(faro.id, 'La luz', '2026-11-01');
  const { root } = await abrir();
  const revisar = () => {
    const todos = interactivosDe(root);
    expect(sinNombre(todos)).toEqual([]);
    expect(sinRol(todos)).toEqual([]);
    expect(demasiadoPequenos(todos)).toEqual([]);
  };
  revisar();
  // Se oye cómo se llama, y después dónde está.
  expect(screen.getByRole('button', { name: 'La lámpara del faro' }).props).toMatchObject({
    accessibilityHint: 'Está en «La luz»',
  });
  await tocar('La lámpara del faro');
  await screen.findByLabelText(ilustraciones.texto);
  revisar();
});

it('en inglés, también', async () => {
  await usarIdioma('en');
  const suyos = en.predicaciones.ilustraciones;
  await abrir();
  expect(screen.getByText(suyos.titulo)).toBeTruthy();
  expect(screen.getByText(suyos.vacio.texto)).toBeTruthy();
  await tocar(suyos.apuntar);
  expect(await screen.findByLabelText(suyos.texto)).toBeTruthy();
});

it('un pasaje enlazado se quita con su botón', async () => {
  const { id } = await repo().guardarIlustracion({
    contenido: { clase: 'ilustracion', titulo: 'Faro', texto: 'x', pasajes: [juan10] },
  });
  await abrir(id);
  await tocar(/^Quitar Juan 10/);
  await tocar(es.comun.guardar);
  await waitFor(async () => expect((await repo().obtenerIlustracion(id))?.pasajes).toEqual([]));
});

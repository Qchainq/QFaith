// Recorrido del módulo con los repositorios reales de Diario y Oración. Es la
// prueba que dice si los módulos pueden leerse entre sí sin que ninguno
// conozca al otro y sin romper el aislamiento.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';

import {
  crearRepositorioDiario,
  type RepositorioDiario,
} from '@modules/diario/repositories/repositorioDiario';
import { crearRepositorioOracion } from '@modules/oracion/repositories/repositorioOracion';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import { TAMANO_PAGINA } from '@shared/database/paginacion';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import es from '@shared/i18n/locales/es.json';
import { crearMotorSincronizacion } from '@shared/services/sync/motorSincronizacion';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import { renderizar } from '@shared/testing/renderizar';
import { llaveDePrueba } from '@shared/testing/llave';

import { BibliotecaContenedor } from '../screens/BibliotecaContenedor';

const { biblioteca } = es;
const USUARIO = 'usuario-1';
let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;
let diario: RepositorioDiario;

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });

  const almacen = crearAlmacenEnMemoria();
  servidor = crearServidorEnMemoria();
  const motor = crearMotorSincronizacion({
    almacen,
    remoto: servidor,
    usuarioId: USUARIO,
    dispositivoId: 'dispositivo-1',
  });
  sincronizacion = crearSincronizacionDePrueba({ almacen, usuarioId: USUARIO, remoto: servidor });

  // Contenido de partida, escrito con los repositorios de verdad de cada
  // módulo: la Biblioteca tiene que poder leerlo sin conocerlos.
  diario = crearRepositorioDiario({
    motor,
    almacen,
    usuarioId: USUARIO,
    claveDiario: () => claveDeDominio('diario'),
    claveHash: () => clavesDerivadas().claveHash,
  });
  await diario.guardar({
    titulo: 'Gratitud de hoy',
    cuerpo: 'Con mi familia sentí mucho gozo.',
    etiquetas: [],
    tipo: 'gratitude',
    fecha: '2026-08-02',
  });

  const oracion = crearRepositorioOracion({
    motor,
    almacen,
    usuarioId: USUARIO,
    claveOracion: () => claveDeDominio('oracion'),
    claveHash: () => clavesDerivadas().claveHash,
  });
  await oracion.guardar({
    titulo: 'Por la salud de Marta',
    detalle: 'Tengo miedo de lo que digan mañana.',
    personas: ['Marta'],
    categoria: 'salud',
  });
});

const alAbrir = jest.fn();
function montar() {
  return renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={async () => sincronizacion}
    >
      <BibliotecaContenedor alAbrir={alAbrir} />
    </ProveedorSincronizacion>,
  );
}

const pulsar = async (name: string | RegExp): Promise<void> => {
  const uno = await screen.findByRole('button', { name });
  await act(async () => void fireEvent.press(uno));
};
/** Con algo por ordenar dice una cosa, y sin nada otra. */
const organizar = (): Promise<void> => pulsar(/^(Organizar lo nuevo|Volver a organizar)$/);
const tema = (nombre: string) => screen.queryByRole('button', { name: new RegExp(`^${nombre}, `) });

describe('organizar', () => {
  it('recoge lo escrito en el diario y en oración', async () => {
    montar();
    // Antes se dice cuánto hay, y que se hace en el teléfono.
    expect(await screen.findByText(/^Hay 2 textos tuyos por ordenar/)).toBeTruthy();
    await organizar();

    expect(await screen.findByText('Gratitud de hoy')).toBeTruthy();
    expect(await screen.findByText('Por la salud de Marta')).toBeTruthy();
    // Con todo ordenado se puede volver a hacer, sin que parezca que falta algo.
    expect(screen.getByRole('button', { name: biblioteca.organizarOtraVez })).toBeTruthy();
  });

  it('cada ficha abre lo que se escribió', async () => {
    montar();
    await organizar();
    const [entrada] = (await diario.listar()).entradas;
    await pulsar('Gratitud de hoy');
    expect(alAbrir).toHaveBeenLastCalledWith({ tipo: 'journal_entries', clave: entrada?.id });
    await pulsar('Por la salud de Marta');
    expect(alAbrir).toHaveBeenLastCalledWith(expect.objectContaining({ tipo: 'prayers' }));
  });

  it('lo que se escribe después se ofrece ordenarlo, y solo eso', async () => {
    const primera = montar();
    await organizar();
    await screen.findByText('Gratitud de hoy');
    primera.unmount();
    await diario.guardar({
      titulo: 'Otra tarde',
      cuerpo: 'Texto.',
      etiquetas: [],
      tipo: 'general',
      fecha: '2026-08-03',
    });
    montar();
    await pulsar(biblioteca.organizar);
    expect(await screen.findByText('Otra tarde')).toBeTruthy();
  });

  it('clasifica cada elemento en su tema, en el dispositivo', async () => {
    montar();

    await organizar();
    await screen.findByText('Gratitud de hoy');

    // Solo los temas de los que hay algo.
    expect(tema('Perdón')).toBeNull();
    fireEvent.press(tema('Ansiedad')!);

    // Solo queda la petición: el filtro es real, no decorativo.
    expect(await screen.findByText('Por la salud de Marta')).toBeTruthy();
    expect(screen.queryByText('Gratitud de hoy')).toBeNull();
    await pulsar(biblioteca.verTodo);
    expect(await screen.findByText('Gratitud de hoy')).toBeTruthy();
  });

  it('recoge el diario entero, no solo la primera página', async () => {
    // Al recoger solo una, lo anterior se daba por borrado y se retiraba.
    for (let dia = 1; dia <= TAMANO_PAGINA; dia += 1) {
      await diario.guardar({
        titulo: `Entrada ${dia}`,
        cuerpo: 'Texto.',
        etiquetas: [],
        tipo: 'general',
        fecha: '2026-08-03',
      });
    }
    montar();

    await organizar();

    await waitFor(async () =>
      expect(await sincronizacion.almacen.listar('life_library_items')).toHaveLength(
        TAMANO_PAGINA + 2,
      ),
    );
  });

  it('de lo que se guarda en el Arca no queda nada, ni sin volver a organizar', async () => {
    const primera = montar();
    await organizar();
    await screen.findByText('Gratitud de hoy');
    primera.unmount();

    const [entrada] = (await diario.listar()).entradas;
    if (entrada === undefined || entrada.cerrada === true) throw new Error('tenía que haber una');
    await diario.guardar({ ...entrada, protegidaConArca: true });
    montar();

    expect(await screen.findByText('Por la salud de Marta')).toBeTruthy();
    expect(screen.queryByText('Gratitud de hoy')).toBeNull();

    // Al organizar, su ficha se retira de verdad.
    await organizar();
    await waitFor(async () =>
      expect(await sincronizacion.almacen.listar('life_library_items')).toHaveLength(1),
    );
  });

  it('lo que se borró tampoco se sigue leyendo aquí', async () => {
    const primera = montar();
    await organizar();
    await screen.findByText('Gratitud de hoy');
    primera.unmount();

    const [entrada] = (await diario.listar()).entradas;
    await diario.eliminar(entrada?.id ?? '');
    montar();

    expect(await screen.findByText('Por la salud de Marta')).toBeTruthy();
    expect(screen.queryByText('Gratitud de hoy')).toBeNull();
  });

  it('el servidor no recibe de qué trata nada de esto', async () => {
    montar();
    await organizar();
    await screen.findByText('Gratitud de hoy');

    await sincronizacion.motor.sincronizar();

    const crudo = JSON.stringify(servidor.filas());
    expect(crudo).not.toContain('familia');
    expect(crudo).not.toContain('Marta');
    expect(crudo).not.toContain('gozo');
    // Sí ve que existe una ficha que referencia un registro que ya conocía.
    expect(crudo).toContain('diario');
  });

  it('el estado vacío no culpabiliza a quien todavía no ha escrito nada', async () => {
    // La Biblioteca se llena sola; no hay nada que reprochar si está vacía.
    sincronizacion = {
      ...sincronizacion,
      almacen: crearAlmacenEnMemoria(),
    };
    montar();

    expect(await screen.findByText(biblioteca.sinElementos)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /rganizar/ })).toBeNull();
  });
});

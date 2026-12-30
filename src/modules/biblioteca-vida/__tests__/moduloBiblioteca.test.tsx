// Recorrido del módulo con lo que escriben los demás, con sus repositorios de verdad. Es la
// prueba que dice si la Biblioteca puede leerlos sin que ninguno la conozca.
import { defaultScheduler, notifyManager } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';

import {
  crearRepositorioDiario,
  type RepositorioDiario,
} from '@modules/diario/repositories/repositorioDiario';
import {
  crearRepositorioMemorial,
  type RepositorioMemorial,
} from '@modules/memorial/repositories/repositorioMemorial';
import {
  crearRepositorioOracion,
  type RepositorioOracion,
} from '@modules/oracion/repositories/repositorioOracion';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import es from '@shared/i18n/locales/es.json';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { cifrar } from '@shared/services/crypto/servicioCriptografia';
import { renderizar } from '@shared/testing/renderizar';
import { llaveDePrueba } from '@shared/testing/llave';

import { identificadorDeFicha } from '../repositories/repositorioBiblioteca';
import { BibliotecaContenedor } from '../screens/BibliotecaContenedor';

const { biblioteca } = es;
const USUARIO = 'usuario-1';
let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;
let diario: RepositorioDiario;
let oracion: RepositorioOracion;
let memorial: RepositorioMemorial;

const HOY = '2026-08-02';

beforeEach(async () => {
  fingirHoy(`${HOY}T17:00:00.000Z`);
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });

  const almacen = crearAlmacenEnMemoria();
  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({ almacen, usuarioId: USUARIO, remoto: servidor });

  // Todos escriben por el mismo motor, como en la aplicación: es quien avisa de que hay algo.
  const comunes = {
    motor: sincronizacion.motor,
    almacen,
    usuarioId: USUARIO,
    claveHash: () => clavesDerivadas().claveHash,
  };
  diario = crearRepositorioDiario({ ...comunes, claveDiario: () => claveDeDominio('diario') });
  oracion = crearRepositorioOracion({ ...comunes, claveOracion: () => claveDeDominio('oracion') });
  memorial = crearRepositorioMemorial({
    ...comunes,
    claveMemorial: () => claveDeDominio('memorial'),
  });
});
afterEach(() => {
  jest.useRealTimers();
  notifyManager.setScheduler(defaultScheduler);
});

const entrada = (titulo: string, cuerpo: string, fecha: string = HOY) =>
  diario.guardar({ titulo, cuerpo, etiquetas: [], tipo: 'general', fecha });
const peticion = (titulo: string, detalle = '') =>
  oracion.guardar({ titulo, detalle, personas: [] });

const alAbrir = jest.fn();
const alLeer = jest.fn();
const alBuscar = jest.fn();
const alEscribir = jest.fn();
beforeEach(() => [alAbrir, alLeer, alBuscar, alEscribir].forEach((una) => una.mockClear()));

// Siempre la misma: con otra, el proveedor empezaría de cero.
const construir = async () => sincronizacion;
const montar = () =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={construir}
      sincronizarEnSegundoPlano={false}
    >
      <BibliotecaContenedor
        alAbrir={alAbrir}
        alBuscar={alBuscar}
        alLeer={alLeer}
        alEscribir={alEscribir}
      />
    </ProveedorSincronizacion>,
  );

/**
 * Lo que pasa al guardar algo desde otra pantalla. Sin esperar a nada más: lo que se quita
 * tiene que haberse ido ya, porque lo siguiente es cerrar lo que tapa la Biblioteca.
 */
const alGuardar = (hacer: () => Promise<unknown>): Promise<void> =>
  act(async () => void (await hacer()));

const boton = (name: string | RegExp) => screen.queryByRole('button', { name });
const pulsar = async (name: string | RegExp): Promise<void> => {
  const uno = await screen.findByRole('button', { name });
  await act(async () => void fireEvent.press(uno));
};
const vista = async (cual: keyof typeof biblioteca.vistas): Promise<void> => {
  const pestana = await screen.findByRole('tab', { name: biblioteca.vistas[cual] });
  await act(async () => void fireEvent.press(pestana));
};
const tema = (nombre: string) => boton(new RegExp(`^${nombre}, `));
const temasDe = (titulo: string) =>
  boton(biblioteca.corregir.abrir.replace('{{titulo}}', titulo))?.props.accessibilityValue?.text;
const fichas = () => sincronizacion.almacen.listar('life_library_items');

describe('se ordena sola', () => {
  it('al entrar ya está, sin nada que pulsar', async () => {
    await entrada('Una tarde de domingo', 'Con mi familia sentí mucho gozo.');
    await peticion('Por el examen', 'Tengo miedo.');
    montar();

    expect(await screen.findByText('Una tarde de domingo')).toBeTruthy();
    expect(screen.getByText('Por el examen')).toBeTruthy();
    expect(temasDe('Una tarde de domingo')).toBe('Familia, Gozo');
    expect(temasDe('Por el examen')).toBe('Ansiedad');
    // Es un índice: por mirar no se guarda ninguna ficha.
    expect(await fichas()).toEqual([]);
  });

  it('sin título, se reconoce por cómo empieza y no se repite', async () => {
    await entrada('', 'Un paseo por el río.\nLuego llegó la lluvia.');
    montar();
    expect(await screen.findByText('Un paseo por el río.')).toBeTruthy();
    expect(screen.getByText('Luego llegó la lluvia.')).toBeTruthy();
  });

  it('cada cosa se abre en su sitio', async () => {
    const { id } = await entrada('Una tarde', 'Texto.');
    montar();
    await pulsar('Una tarde');
    expect(alAbrir).toHaveBeenLastCalledWith({ tipo: 'journal_entries', clave: id });
  });

  it('un día de un plan se abre por su plan y su número', async () => {
    const { motor } = sincronizacion;
    await motor.registrarCambioLocal({
      id: '44444444-4444-4444-8444-444444444444',
      tipoEntidad: 'reading_progress',
      sobre: cifrar({
        contenido: JSON.stringify({ reflexion: 'Me quedo con la calma.' }),
        clave: claveDeDominio('planes'),
        claveHash: clavesDerivadas().claveHash,
        vinculo: {
          usuarioId: USUARIO,
          tipoEntidad: 'reading_progress',
          entidadId: '44444444-4444-4444-8444-444444444444',
        },
      }),
      metadatos: { user_plan_id: 'mio', day_number: 3, completed_at: '2026-08-01T17:00:00.000Z' },
    });
    montar();
    // Este teléfono no tiene el plan: se dice lo que se escribió.
    await pulsar('Me quedo con la calma.');
    expect(alAbrir).toHaveBeenLastCalledWith({ tipo: 'reading_progress', clave: 'mio:3' });
  });

  it('un tema se abre en su pantalla, y se vuelve a donde se estaba', async () => {
    await entrada('Una tarde', 'Con mi familia.');
    await peticion('Por el examen', 'Tengo miedo.');
    montar();
    await screen.findByText('Una tarde');
    // Solo los temas de los que hay algo.
    expect(tema('Perdón')).toBeNull();

    await pulsar(/^Ansiedad, /);
    expect(screen.getByRole('header', { name: 'Ansiedad' })).toBeTruthy();
    expect(screen.getByText(/^1 texto, desde el 2 de agosto/)).toBeTruthy();
    expect(screen.getByText('Por el examen')).toBeTruthy();
    expect(screen.queryByText('Una tarde')).toBeNull();
    await pulsar(es.comun.volver);
    expect(await screen.findByText('Una tarde')).toBeTruthy();
  });

  it('un tema se lee desde el principio, con los pasajes que lo acompañan', async () => {
    await entrada('Primero', 'Mi familia y Juan 3:16.', '2024-03-01');
    await entrada('Después', 'Mi familia otra vez.', '2025-03-01');
    await entrada('Ahora', 'Toda la familia.');
    montar();
    await pulsar(/^Familia, 3/);
    const enOrden = () =>
      screen.getAllByText(/^(Primero|Después|Ahora)$/).map(({ props }) => props.children);
    expect(enOrden()).toEqual(['Ahora', 'Después', 'Primero']);
    expect(screen.getByRole('header', { name: '2024' })).toBeTruthy();
    await pulsar(biblioteca.tema.elPrincipio);
    expect(enOrden()).toEqual(['Primero', 'Después', 'Ahora']);

    // El pasaje se abre encima, y al cerrarlo se sigue en el tema.
    await pulsar('Juan 3:16');
    expect(screen.getByRole('header', { name: 'Juan 3:16' })).toBeTruthy();
    expect(enOrden()).toEqual(['Primero']);
    await pulsar(es.comun.volver);
    expect(screen.getByRole('header', { name: 'Familia' })).toBeTruthy();
  });

  it('al entrar se ve lo último, y todo está a un toque', async () => {
    for (let n = 1; n <= 7; n += 1) await entrada(`Entrada ${n}`, 'Texto.', `2026-07-0${n}`);
    montar();
    await screen.findByText('Entrada 7');
    expect(screen.queryByText('Entrada 2')).toBeNull();
    await pulsar(biblioteca.verTodo);
    expect(screen.getByText('Entrada 2')).toBeTruthy();
    expect(
      screen.getByRole('tab', { name: biblioteca.vistas.fechas, selected: true }),
    ).toBeTruthy();
  });

  it('las fichas que hacían las versiones de antes se retiran, sin decir nada', async () => {
    const { id } = await entrada('Una tarde', 'Con mi familia.');
    const ficha = identificadorDeFicha('diario', id);
    await sincronizacion.motor.registrarCambioLocal({
      id: ficha,
      tipoEntidad: 'life_library_items',
      sobre: cifrar({
        contenido: JSON.stringify({ titulo: 'Una tarde', resumen: 'Con mi…', temas: ['gozo'] }),
        clave: claveDeDominio('bibliotecaVida'),
        claveHash: clavesDerivadas().claveHash,
        vinculo: { usuarioId: USUARIO, tipoEntidad: 'life_library_items', entidadId: ficha },
      }),
      metadatos: { source_type: 'diario', source_id: id },
    });
    montar();
    expect(await screen.findByText('Una tarde')).toBeTruthy();
    expect(temasDe('Una tarde')).toBe('Familia');
    await waitFor(async () => expect(await fichas()).toEqual([]));
  });
});

describe('siempre al día', () => {
  // La pantalla sigue debajo de lo que se abre desde ella: al volver no hay un instante con
  // lo de antes, ni mientras se relee.
  it('lo que se guarda en el Arca desaparece en cuanto se guarda', async () => {
    const guardada = await entrada('Una tarde', 'Con mi familia.');
    await peticion('Por el examen');
    montar();
    await screen.findByText('Una tarde');

    // React Query lo dice un turno después, y para entonces ya se ve lo de debajo. Aquí no
    // llega a decirlo: tiene que irse sin él.
    const enEspera: (() => void)[] = [];
    notifyManager.setScheduler((avisar) => void enEspera.push(avisar));
    await alGuardar(() => diario.guardar({ ...guardada, protegidaConArca: true }));

    expect(screen.queryByText('Una tarde')).toBeNull();
    expect(screen.getByText('Por el examen')).toBeTruthy();
    // Ni un tema que diga que hay algo.
    expect(tema('Familia')).toBeNull();

    notifyManager.setScheduler(defaultScheduler);
    act(() => enEspera.forEach((avisar) => avisar()));
    expect(await screen.findByText('Por el examen')).toBeTruthy();
    expect(screen.queryByText('Una tarde')).toBeNull();
  });

  it('al salir y volver a entrar, lo del Arca no llega a verse', async () => {
    const guardada = await entrada('Una tarde', 'Con mi familia.');
    await peticion('Por el examen');
    const primera = montar();
    await screen.findByText('Una tarde');
    primera.unmount();
    await diario.guardar({ ...guardada, protegidaConArca: true });

    montar();
    let seVio = false;
    await waitFor(() => {
      seVio ||= screen.queryByText('Una tarde') !== null;
      expect(screen.getByText('Por el examen')).toBeTruthy();
    });
    expect(seVio).toBe(false);
  });

  it('lo que se borra se va, y lo que se cambia o se escribe se ve', async () => {
    const { id } = await entrada('Una tarde', 'Texto.');
    const otra = await peticion('Por el examen');
    montar();
    await screen.findByText('Una tarde');

    await alGuardar(() => diario.eliminar(id));
    expect(screen.queryByText('Una tarde')).toBeNull();
    await alGuardar(() => oracion.guardar({ ...otra, titulo: 'Por el curso' }));
    expect(await screen.findByText('Por el curso')).toBeTruthy();
    expect(screen.queryByText('Por el examen')).toBeNull();
    await alGuardar(() => entrada('Otra mañana', 'Texto.'));
    expect(await screen.findByText('Otra mañana')).toBeTruthy();
  });
});

describe('corregir de qué trata', () => {
  const ficha = (nombre: string) =>
    // Detrás de la hoja hay otra igual, con la que se mira por temas.
    screen.getAllByRole('button', { name: nombre }).at(-1)!;

  it('lo que se elige manda, también después de cambiar el texto, y se puede deshacer', async () => {
    const guardada = await entrada('Una tarde', 'Con mi familia.');
    montar();
    await screen.findByText('Una tarde');
    expect(temasDe('Una tarde')).toBe('Familia');

    await pulsar(/^Cambiar los temas/);
    expect(boton(biblioteca.corregir.volver)).toBeNull();
    fireEvent.press(ficha('Familia'));
    fireEvent.press(ficha('Perdón'));
    await pulsar(biblioteca.corregir.guardar);
    await waitFor(() => expect(temasDe('Una tarde')).toBe('Perdón'));
    // La hoja se ha cerrado.
    expect(boton(biblioteca.corregir.guardar)).toBeNull();

    await alGuardar(() => diario.guardar({ ...guardada, cuerpo: 'Tengo miedo.' }));
    await waitFor(() => expect(temasDe('Una tarde')).toBe('Perdón'));

    await pulsar(/^Cambiar los temas/);
    await pulsar(biblioteca.corregir.volver);
    await waitFor(() => expect(temasDe('Una tarde')).toBe('Ansiedad'));
  });

  it('el servidor no recibe de qué trata', async () => {
    await entrada('Una tarde', 'Con mi familia.');
    montar();
    await pulsar(/^Cambiar los temas/);
    fireEvent.press(ficha('Perdón'));
    await pulsar(biblioteca.corregir.guardar);
    await waitFor(() => expect(temasDe('Una tarde')).toBe('Perdón, Familia'));
    await act(async () => void (await sincronizacion.motor.sincronizar()));

    const crudo = JSON.stringify(servidor.filas());
    expect(crudo).toContain('life_library_items');
    expect(crudo).not.toMatch(/familia|perdon/);
  });

  it('si no se puede guardar, se dice, y lo elegido sigue ahí', async () => {
    await entrada('Una tarde', 'Con mi familia.');
    montar();
    await pulsar(/^Cambiar los temas/);
    fireEvent.press(ficha('Perdón'));
    jest
      .spyOn(sincronizacion.motor, 'registrarCambioLocal')
      .mockRejectedValueOnce(new Error('sin sitio'));
    await pulsar(biblioteca.corregir.guardar);
    expect(await screen.findByText(biblioteca.corregir.sinGuardar)).toBeTruthy();
    expect(boton(biblioteca.corregir.guardar)).toBeTruthy();
  });
});

describe('mirar el camino', () => {
  it('un día como hoy enseña lo de otros años, y no lo del Arca ni lo que duele', async () => {
    await entrada('Aquella tarde', 'Un paseo.', '2024-08-02');
    await entrada('Aquel entierro', 'Fue muy triste.', '2023-08-02');
    const secreta = await entrada('Lo mío', 'Un paseo.', '2022-08-02');
    await diario.guardar({ ...secreta, protegidaConArca: true });
    montar();
    expect(await screen.findByText(biblioteca.reencuentro.deHoy)).toBeTruthy();
    expect(screen.getByText('Hace 2 años')).toBeTruthy();
    expect(screen.queryByText('Hace 3 años')).toBeNull();
    expect(screen.queryByText('Hace 4 años')).toBeNull();
  });

  it('de varios años se mira uno cada vez', async () => {
    await entrada('Aquella tarde', 'Un paseo.', '2025-08-02');
    await entrada('Aquel verano', 'Una fiesta.', '2023-08-02');
    for (let n = 1; n <= 5; n += 1) await entrada(`Entrada ${n}`, 'Texto.');
    montar();
    expect(await screen.findByText('Aquella tarde')).toBeTruthy();
    expect(screen.queryByText('Aquel verano')).toBeNull();
    expect(screen.getByText('Hace 1 año')).toBeTruthy();
    await pulsar('2023');
    expect(screen.getByText('Hace 3 años')).toBeTruthy();
    expect(screen.getByText('Aquel verano')).toBeTruthy();
    expect(screen.queryByText('Aquella tarde')).toBeNull();
  });

  it('si no hay nada de ese día, algo de hace tiempo; y se va en cuanto se guarda en el Arca', async () => {
    const vieja = await entrada(
      'El río',
      'Un paseo largo por la orilla, hablando de todo un poco.',
      '2026-05-01',
    );
    for (let n = 1; n <= 5; n += 1) await entrada(`Entrada ${n}`, 'Texto.');
    montar();
    expect(await screen.findByText(biblioteca.reencuentro.paraVolver)).toBeTruthy();
    expect(screen.getByText('Hace 3 meses')).toBeTruthy();
    expect(screen.getByText('El río')).toBeTruthy();

    await alGuardar(() => diario.guardar({ ...vieja, protegidaConArca: true }));
    expect(screen.queryByText('El río')).toBeNull();
  });

  it('si todo es de ahora, no se dice nada', async () => {
    await entrada('Una tarde', 'Texto.');
    montar();
    await screen.findByText('Una tarde');
    expect(screen.queryByText(biblioteca.reencuentro.deHoy)).toBeNull();
    expect(screen.queryByText(biblioteca.reencuentro.paraVolver)).toBeNull();
  });

  it('por fechas: los meses, y un salto a cualquier año', async () => {
    await entrada('Una tarde', 'Texto.');
    await entrada('Una mañana', 'Texto.', '2026-03-05');
    await entrada('Aquel año', 'Texto.', '2024-12-24');
    montar();
    await vista('fechas');
    expect(screen.getByRole('header', { name: 'Agosto de 2026' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Diciembre de 2024' })).toBeTruthy();

    await pulsar('Marzo');
    expect(screen.queryByText('Una tarde')).toBeNull();
    expect(screen.getByText('Una mañana')).toBeTruthy();
    await pulsar('2024');
    expect(screen.queryByText('Una mañana')).toBeNull();
    expect(screen.getByText('Aquel año')).toBeTruthy();
  });

  it('las respuestas, junto a lo que se pidió y lo que se escribió entonces', async () => {
    montar();
    await screen.findByText(biblioteca.sinElementos);
    const { id } = await peticion('Por el examen', 'Es el martes.');
    fingirHoy('2026-10-05T17:00:00.000Z');
    await oracion.anotarAvance(id, 'Aprobó con calma.');
    await oracion.cambiarEstado(id, 'answered');
    await memorial.guardar({
      titulo: 'El día del examen',
      relato: 'Salió bien.',
      personas: [],
      ocurrioEl: '2026-10-05',
      peticionId: id,
    });
    await vista('respuestas');

    expect(await screen.findByText('Por el examen')).toBeTruthy();
    expect(screen.getByText('Pasaron 2 meses')).toBeTruthy();
    expect(screen.getByText('Aprobó con calma.')).toBeTruthy();
    await pulsar('En tu Memorial: El día del examen');
    expect(alAbrir).toHaveBeenLastCalledWith(expect.objectContaining({ tipo: 'memorials' }));
    await pulsar('Por el examen');
    expect(alAbrir).toHaveBeenLastCalledWith({ tipo: 'prayers', clave: id });
  });

  it('los pasajes que vuelven: dónde se citaron, y leerlos', async () => {
    await entrada('Una tarde', 'Pensé en Salmos 23.');
    await entrada('Una mañana', 'Otra vez Salmos 23, y Juan 3:16.');
    await entrada('Un café', 'Texto.');
    montar();
    await vista('pasajes');
    await pulsar(/^Salmo 23/);

    expect(screen.getByRole('header', { name: 'Salmo 23' })).toBeTruthy();
    expect(screen.getByText('Una tarde')).toBeTruthy();
    expect(screen.queryByText('Un café')).toBeNull();
    await pulsar(biblioteca.pasajes.leer);
    expect(alLeer).toHaveBeenCalledWith(expect.objectContaining({ libro: 'PSA', capitulo: 23 }));

    await pulsar(es.comun.volver);
    expect(await screen.findByRole('tab', { name: biblioteca.vistas.pasajes })).toBeTruthy();
  });

  it('lo que aún no tiene respuestas ni pasajes lo dice sin reprochar nada', async () => {
    await entrada('Una tarde', 'Texto.');
    montar();
    await vista('respuestas');
    expect(screen.getByText(biblioteca.respuestas.vacio)).toBeTruthy();
    await vista('pasajes');
    expect(screen.getByText(biblioteca.pasajes.vacio)).toBeTruthy();
  });

  it('vacía invita, y no reprocha nada', async () => {
    montar();
    expect(await screen.findByText(biblioteca.sinElementos)).toBeTruthy();
    expect(screen.queryByRole('tab')).toBeNull();
    await pulsar(biblioteca.escribir);
    expect(alEscribir).toHaveBeenCalled();
    await pulsar(biblioteca.buscar);
    expect(alBuscar).toHaveBeenCalled();
  });
});

// Recorrido del módulo completo: pantalla → hook → caso de uso → repositorio
// → base local → motor. Es la prueba que dice si el módulo está terminado,
// porque ejercita las capas juntas y con el cifrado real.
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as AutenticacionLocal from 'expo-local-authentication';

import { crearRepositorioSermones } from '@modules/sermones/repositories/repositorioNotasSermon';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';

import type { PorSeguir } from '@shared/navigation/tipos';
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
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import { descifrar } from '@shared/services/crypto/servicioCriptografia';
import type { FilaSermon } from '@shared/services/supabase/repositorioIglesia';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { crearIglesiaEnMemoria, errorDeRed } from '@shared/testing/iglesiaEnMemoria';
import { ponerEnPrimerPlano } from '@shared/testing/primerPlano';
import { renderizar } from '@shared/testing/renderizar';
import { llaveDePrueba } from '@shared/testing/llave';

import { esquemaFormularioEntrada } from '../models/entradaDiario';
import { DiarioContenedor } from '../screens/DiarioContenedor';

/** La iglesia, que está fuera del teléfono. */
const mockIglesia = { repositorio: {} as object };
jest.mock('@shared/services/supabase/repositorioIglesia', () => ({
  crearRepositorioIglesia: () => mockIglesia.repositorio,
}));

const USUARIO = 'usuario-1';
let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });

  const almacen = crearAlmacenEnMemoria();
  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({
    almacen,
    usuarioId: USUARIO,
    remoto: servidor,
    dispositivoId: 'dispositivo-1',
  });
});

// Las claves se limpian en `beforeEach`, no aquí: borrarlas justo al terminar
// puede pillar a una relectura en vuelo, que se queda esperando una clave que
// ya no existe.

const alAbrirSermon = jest.fn();
function montar(porSeguir?: PorSeguir) {
  return renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={async () => sincronizacion}
    >
      <DiarioContenedor porSeguir={porSeguir} alAbrirSermon={alAbrirSermon} />
    </ProveedorSincronizacion>,
  );
}

async function escribirEntrada(titulo: string, cuerpo: string): Promise<void> {
  fireEvent.press(await screen.findByRole('button', { name: 'Escribir' }));
  fireEvent.changeText(await screen.findByLabelText('Título'), titulo);
  fireEvent.changeText(screen.getByLabelText(/Qué quieres recordar/), cuerpo);
  fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
}

describe('escribir y volver a leer', () => {
  it('la entrada aparece en la lista sin pasar por la red', async () => {
    montar();

    await escribirEntrada('Gratitud', 'Agradezco la calma de esta mañana.');

    // Offline-first: está en la lista aunque nadie haya sincronizado nada.
    expect(await screen.findByText('Gratitud')).toBeTruthy();
    expect(servidor.filas()).toHaveLength(0);
  });

  it('al sincronizar, el servidor recibe el sobre y no el texto', async () => {
    montar();
    await escribirEntrada('Gratitud', 'Agradezco la calma de esta mañana.');
    await screen.findByText('Gratitud');

    await sincronizacion.motor.sincronizar();

    expect(servidor.filas()).toHaveLength(1);
    const crudo = JSON.stringify(servidor.filas());
    expect(crudo).not.toContain('Gratitud');
    expect(crudo).not.toContain('calma');
  });

  it('sin conexión el usuario no se entera: su entrada queda guardada', async () => {
    servidor.desconectar();
    montar();

    await escribirEntrada('Sin red', 'Escrito en el metro.');

    expect(await screen.findByText('Sin red')).toBeTruthy();
  });

  it('una entrada se puede abrir, editar y ver actualizada', async () => {
    montar();
    await escribirEntrada('Original', 'Primera versión.');
    fireEvent.press(await screen.findByRole('button', { name: 'Original' }));

    fireEvent.changeText(await screen.findByLabelText('Título'), 'Corregida');
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Corregida')).toBeTruthy();
    expect(screen.queryByText('Original')).toBeNull();
  });

  it('eliminar la retira de la lista pero no del almacén', async () => {
    montar();
    await escribirEntrada('Para borrar', 'Texto.');
    fireEvent.press(await screen.findByRole('button', { name: 'Para borrar' }));

    fireEvent.press(await screen.findByRole('button', { name: 'Eliminar' }));

    await esperarQueSeVaya(() => screen.queryByText('Para borrar'));
    // Papelera de 30 días: el registro sigue ahí con su fecha de baja.
    const registros = await sincronizacion.almacen.listar('journal_entries', {
      incluirEliminados: true,
    });
    expect(registros).toHaveLength(1);
    expect(registros[0]?.eliminadoEn).not.toBeNull();
  });

  it('no deja guardar una entrada vacía', async () => {
    montar();
    fireEvent.press(await screen.findByRole('button', { name: 'Escribir' }));

    fireEvent.press(await screen.findByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Ponle un título, aunque sea corto.')).toBeTruthy();
  });
});

describe('el sermón del que habla una entrada', () => {
  const pulsar = async (name: string | RegExp) =>
    void fireEvent.press(await screen.findByRole('button', { name }));
  const boton = (name: string | RegExp) => screen.queryByRole('button', { name });
  const sinRed = async (): Promise<never> => {
    throw errorDeRed();
  };

  const sermonDe = (title: string | null, dia: number): FilaSermon => ({
    id: `sermon-${dia}`,
    church_id: 'iglesia-1',
    title,
    speaker_name: 'Pablo',
    sermon_date: `2026-08-${String(dia).padStart(2, '0')}`,
    public_summary: null,
    bible_references: null,
    audio_path: null,
    video_url: null,
    publication_status: 'published',
  });

  const tomarNota = (texto: string, sermonId: string | null = null) =>
    crearRepositorioSermones({
      motor: sincronizacion.motor,
      almacen: sincronizacion.almacen,
      usuarioId: USUARIO,
      claveSermon: () => claveDeDominio('notaSermon'),
      claveHash: () => clavesDerivadas().claveHash,
    }).guardarNota({ sermonId, titulo: '', texto, destacados: [], pasajes: [] });

  let misMembresias: jest.SpyInstance;
  let iglesia: ReturnType<ReturnType<typeof crearIglesiaEnMemoria>['para']>['iglesia'];
  beforeEach(() => {
    alAbrirSermon.mockClear();
    const enMemoria = crearIglesiaEnMemoria();
    enMemoria.datos.membresias.push({
      id: 'membresia-1',
      church_id: 'iglesia-1',
      user_id: USUARIO,
      role: 'member',
      membership_status: 'active',
      joined_at: '2026-01-01T00:00:00.000Z',
      display_name: 'Marta',
    });
    enMemoria.datos.sermones.push(sermonDe('Sobre el perdón', 30));
    iglesia = { ...enMemoria.para(USUARIO).iglesia };
    misMembresias = jest.spyOn(iglesia, 'misMembresias');
    mockIglesia.repositorio = iglesia;
    useEstadoSesion
      .getState()
      .abrirSesion({ id: USUARIO, correo: 'marta@ejemplo.invalid' }, 'dispositivo-1');
  });
  afterAll(() => useEstadoSesion.getState().cerrarSesion());

  const abrirNueva = async () => {
    montar();
    await pulsar('Escribir');
    fireEvent.changeText(await screen.findByLabelText('Título'), 'Domingo');
    fireEvent.changeText(screen.getByLabelText(/Qué quieres recordar/), 'Lo que me llevo');
  };

  it('se elige uno de la iglesia, y su título se ve también sin conexión', async () => {
    await abrirNueva();
    // Escribir en el diario no es asunto de la iglesia: no se le pide nada.
    expect(misMembresias).not.toHaveBeenCalled();
    await pulsar('Enlazar un sermón');
    await pulsar(/^Sobre el perdón/);
    await screen.findByRole('button', { name: 'Quitar el sermón' });
    await pulsar('Guardar');

    misMembresias.mockImplementation(sinRed);
    await pulsar(/^Domingo/);
    await pulsar('Sobre el perdón');
    // No se tomó ninguna nota de él: se va a los sermones.
    expect(alAbrirSermon).toHaveBeenCalledWith(null);

    await sincronizacion.motor.sincronizar();
    expect(JSON.stringify(servidor.filas())).not.toContain('perdón');
    expect(JSON.stringify(servidor.filas())).not.toContain('sermon-30');
  });

  it('si de ese sermón hay una nota propia, se abre la nota', async () => {
    const { id } = await tomarNota('Hablar con mi hermano', 'sermon-30');
    await abrirNueva();
    await pulsar('Enlazar un sermón');
    // La nota no sale aparte: sería el mismo sermón dos veces.
    await screen.findByRole('button', { name: /^Sobre el perdón/ });
    expect(boton(/^Hablar con mi hermano/)).toBeNull();
    await pulsar(/^Sobre el perdón/);
    await pulsar('Sobre el perdón');
    expect(alAbrirSermon).toHaveBeenCalledWith(id);
  });

  it('sin conexión se elige entre las notas propias, y se dice qué falta', async () => {
    misMembresias.mockImplementation(sinRed);
    const { id } = await tomarNota('Sobre la espera');
    await abrirNueva();
    await pulsar('Enlazar un sermón');

    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeTruthy();
    await pulsar(/^Sobre la espera/);
    await pulsar('Guardar');
    await pulsar(/^Domingo/);
    await pulsar('Sobre la espera');
    expect(alAbrirSermon).toHaveBeenCalledWith(id);

    // De la nota no se guarda copia: si se borra, no queda nada suyo aquí.
    const [entrada] = await sincronizacion.almacen.listar('journal_entries');
    const { sermon } = JSON.parse(
      descifrar({
        sobre: entrada!.sobre,
        clave: claveDeDominio('diario'),
        vinculo: { usuarioId: USUARIO, tipoEntidad: 'journal_entries', entidadId: entrada!.id },
      }),
    ) as { sermon: unknown };
    expect(sermon).toEqual({ notaId: id });
  });

  it('si la nota se borró, se dice y no se abre nada; y se puede quitar', async () => {
    const { id } = await tomarNota('Sobre la espera');
    await abrirNueva();
    await pulsar('Enlazar un sermón');
    await pulsar(/^Sobre la espera/);
    await pulsar('Guardar');
    await screen.findByRole('button', { name: /^Domingo/ });

    await sincronizacion.motor.registrarEliminacionLocal('sermon_notes', id);
    await pulsar(/^Domingo/);
    expect(await screen.findByText('No se encuentra esa nota')).toBeTruthy();
    expect(boton('No se encuentra esa nota')).toBeNull();

    await pulsar('Quitar el sermón');
    expect(await screen.findByRole('button', { name: 'Enlazar un sermón' })).toBeTruthy();
    await pulsar('Guardar');
    await pulsar(/^Domingo/);
    expect(await screen.findByRole('button', { name: 'Enlazar un sermón' })).toBeTruthy();
  });

  it('se enseñan unos pocos, y se pueden pedir más', async () => {
    iglesia.sermones = async () => [1, 2, 3, 4, 5, 6, 7, 8].map((dia) => sermonDe(null, dia));
    await abrirNueva();
    await pulsar('Enlazar un sermón');
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: /^Un sermón/ })).toHaveLength(6),
    );
    await pulsar('Ver más');
    expect(screen.getAllByRole('button', { name: /^Un sermón/ })).toHaveLength(8);
    expect(boton('Ver más')).toBeNull();

    await pulsar('Cerrar');
    expect(boton('Enlazar un sermón')).toBeTruthy();
  });

  it('si todavía no hay ninguno, lo dice con calma', async () => {
    iglesia.sermones = async () => [];
    await abrirNueva();
    await pulsar('Enlazar un sermón');
    expect(await screen.findByText(/Cuando tomes una nota de un sermón/)).toBeTruthy();
  });
});

describe('lo que se guarda en el Arca', () => {
  const identificarse = jest.mocked(AutenticacionLocal.authenticateAsync);
  const EN_LA_LISTA = /^Entrada del .+, guardada en el Arca$/;
  const DEL_ARCA = { fuera: 'Solo lo lees tú', dentro: 'Guardada en el Arca' };
  /** Está recogido abajo: se abre tocando quién lo lee. */
  const elAjuste = async (ahora: string) => {
    fireEvent.press(await screen.findByRole('button', { name: ahora }));
    return screen.getByLabelText('Guardar en el Arca');
  };
  const guardarEnElArca = async () =>
    void fireEvent(await elAjuste(DEL_ARCA.fuera), 'valueChange', true);

  async function escribirEnElArca(): Promise<void> {
    fireEvent.press(await screen.findByRole('button', { name: 'Escribir' }));
    fireEvent.changeText(await screen.findByLabelText('Título'), 'Solo mío');
    fireEvent.changeText(screen.getByLabelText(/Qué quieres recordar/), 'Lo que no cuento.');
    await guardarEnElArca();
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
  }

  beforeEach(() => {
    ponerEnPrimerPlano();
    identificarse.mockClear();
  });

  it('en la lista se ve el día, y ni el título ni el texto', async () => {
    montar();
    await escribirEnElArca();

    expect(await screen.findByRole('button', { name: EN_LA_LISTA })).toBeTruthy();
    expect(screen.queryByText(/Solo mío|Lo que no cuento/)).toBeNull();
    // Guardarla no pide nada: quien la escribe ya está delante.
    expect(identificarse).not.toHaveBeenCalled();
  });

  it('para leerla hay que identificarse', async () => {
    montar();
    await escribirEnElArca();

    fireEvent.press(await screen.findByRole('button', { name: EN_LA_LISTA }));

    expect(await screen.findByDisplayValue('Lo que no cuento.')).toBeTruthy();
    expect(identificarse).toHaveBeenCalledTimes(1);
    expect(identificarse).toHaveBeenCalledWith(
      expect.objectContaining({ promptMessage: expect.stringContaining('Arca') }),
    );
  });

  it('quien no se identifica no ve nada, y puede volver a intentarlo o irse', async () => {
    montar();
    await escribirEnElArca();
    identificarse.mockResolvedValueOnce({ success: false, error: 'user_cancel' });

    fireEvent.press(await screen.findByRole('button', { name: EN_LA_LISTA }));

    expect(await screen.findByText(/No hemos podido confirmar que eres tú/)).toBeTruthy();
    expect(screen.queryByDisplayValue(/Solo mío|Lo que no cuento/)).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(await screen.findByRole('header', { name: 'Diario' })).toBeTruthy();

    identificarse.mockResolvedValueOnce({ success: false, error: 'user_cancel' });
    fireEvent.press(await screen.findByRole('button', { name: EN_LA_LISTA }));
    await screen.findByText(/No hemos podido confirmar que eres tú/);
    fireEvent.press(screen.getByRole('button', { name: 'Identificarme' }));
    expect(await screen.findByDisplayValue('Lo que no cuento.')).toBeTruthy();
  });

  it('se pide cada vez que se abre, no solo la primera', async () => {
    montar();
    await escribirEnElArca();
    for (const vez of [1, 2]) {
      fireEvent.press(await screen.findByRole('button', { name: EN_LA_LISTA }));
      await screen.findByDisplayValue('Lo que no cuento.');
      expect(identificarse).toHaveBeenCalledTimes(vez);
      fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));
    }
  });

  it('se puede sacar, y entonces vuelve a leerse en la lista', async () => {
    montar();
    await escribirEnElArca();
    fireEvent.press(await screen.findByRole('button', { name: EN_LA_LISTA }));

    fireEvent(await elAjuste(DEL_ARCA.dentro), 'valueChange', false);
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Solo mío')).toBeTruthy();
  });

  it('lo que se dejó a medias para el Arca tampoco se abre sin identificarse', async () => {
    const primera = montar();
    fireEvent.press(await screen.findByRole('button', { name: 'Escribir' }));
    fireEvent.changeText(await screen.findByLabelText('Título'), 'A medias');
    await guardarEnElArca();
    // Meterla en el Arca no se la cierra a quien la está escribiendo.
    expect(screen.getByDisplayValue('A medias')).toBeTruthy();
    primera.unmount();

    identificarse.mockResolvedValueOnce({ success: false, error: 'user_cancel' });
    montar({ clave: 'nuevo' });

    await screen.findByText(/No hemos podido confirmar que eres tú/);
    expect(screen.queryByDisplayValue('A medias')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Identificarme' }));
    expect(await screen.findByDisplayValue('A medias')).toBeTruthy();
  });
});

it('un borrador de antes del Arca se sigue abriendo', () => {
  const antiguo = { titulo: 'a', cuerpo: 'b', etiquetas: '', tipo: 'general', fecha: '2026-08-02' };
  expect(esquemaFormularioEntrada.parse(antiguo)).toMatchObject({ ...antiguo, enArca: false });
});

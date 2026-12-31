// Lo que viene después de decir cómo se está, de principio a fin y con el almacén, el motor,
// el cifrado y la Biblia de verdad.
//
// Se mira sobre todo que acompañe sin mandar: que se pueda pasar, salir, volver y cambiar de
// idea; que no puntúe ni compare; y que cuando pesa haya una persona antes que otro texto.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Share, useWindowDimensions } from 'react-native';

import { mioDe } from '@modules/acompanamiento/__tests__/registrosDeEjemplo';
import { crearRepositorioRegistros } from '@modules/acompanamiento/repositories/repositorioRegistros';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { empezarDeNuevo, fuera } from '@modules/biblia/__tests__/servidorDeBiblias';
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import { ProveedorVolver } from '@shared/navigation/volver';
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
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { simularBotonAtras } from '@shared/testing/botonAtras';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import { olvidarPorDondeSeIba } from '../hooks/usePorDondeSeVa';
import { acompanamientoDe, type Despues, type EstadoPulso } from '../models/pulso';
import { alLado, PASOS_DEL_PULSO, pasosDelPulso, TODO } from '../models/recorrido';
import { crearRepositorioPulso, type RepositorioPulso } from '../repositories/repositorioPulso';
import type { HaciaFuera } from '../screens/PantallaRecorrido';
import { PulsoContenedor } from '../screens/PulsoContenedor';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('@shared/services/supabase/rest', () =>
  jest.requireActual('@modules/biblia/__tests__/servidorDeBiblias'),
);
jest.mock('react-native/Libraries/Utilities/useWindowDimensions');

const USUARIO = 'usuario-1';
const HOY = '2026-08-03';
const MANANA = '2026-08-04';
const { recorrido, orar, ahora, todo, acompanamiento, etiquetas } = es.pulso;
const AYUDA = es.ayuda.ahora;
// La misma frase que en las pruebas de la Ayuda.
const FRASE = 'ya no quiero seguir viviendo';

let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;
let repositorio: RepositorioPulso;
const alLeer = jest.fn();
const alTerminar = jest.fn();
const alVolver = jest.fn();

const enUnTelefono = (width: number, height: number, fontScale: number): void =>
  void jest.mocked(useWindowDimensions).mockReturnValue({ width, height, scale: 2, fontScale });

beforeEach(async () => {
  jest.clearAllMocks();
  enUnTelefono(390, 844, 1);
  empezarDeNuevo();
  const libro = (codigo: string, capitulos: number) => ({
    codigo,
    nombre: codigo,
    testamento: 'nuevo' as const,
    capitulos,
  });
  Object.assign(fuera, {
    libros: [
      libro('PSA', 150),
      libro('MAT', 28),
      libro('PHP', 4),
      libro('1PE', 5),
      libro('LUK', 24),
      libro('ISA', 66),
      libro('JER', 52),
    ],
    versiculos: { t1: Array.from({ length: 40 }, (_, i) => i + 1) },
  });
  olvidarPorDondeSeIba();
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({
    usuarioId: USUARIO,
    remoto: servidor,
    dispositivoId: 'dispositivo-1',
  });
  repositorio = crearRepositorioPulso({
    motor: sincronizacion.motor,
    almacen: sincronizacion.almacen,
    usuarioId: USUARIO,
    clavePulso: () => claveDeDominio('pulso'),
    claveHash: () => clavesDerivadas().claveHash,
  });
});
afterEach(() => jest.restoreAllMocks());

// La misma siempre: con otra, se volvería a montar todo.
const construir = async (): Promise<Sincronizacion> => sincronizacion;
const pantalla = (mas: Partial<HaciaFuera> = {}, hoy = HOY) => (
  <ProveedorSincronizacion
    usuarioId={USUARIO}
    dispositivoId="dispositivo-1"
    construir={construir}
    sincronizarEnSegundoPlano={false}
  >
    <ProveedorVolver alVolver={alVolver}>
      <PulsoContenedor hoy={hoy} alLeer={alLeer} alTerminar={alTerminar} {...mas} />
    </ProveedorVolver>
  </ProveedorSincronizacion>
);
const pulsar = async (name: string, papel: 'button' | 'radio' = 'button'): Promise<void> => {
  const uno = await screen.findByRole(papel, { name });
  await act(async () => void fireEvent.press(uno));
};
/** Ya respondido, y delante de lo primero que se preparó. */
async function abrir(
  estado: EstadoPulso,
  mas: Partial<HaciaFuera> = {},
  nota = '',
): Promise<ReturnType<typeof renderizar>> {
  await repositorio.guardar({ fecha: HOY, estado, nota });
  const montado = renderizar(pantalla(mas));
  await screen.findByText(es.pulso.hoy[estado]);
  return montado;
}
/** Alguien le acompaña, o le acompañó. */
const conQuienAcompana = async (fin: { dia: string; palabras: string } | null): Promise<void> =>
  void (await crearRepositorioRegistros({
    motor: sincronizacion.motor,
    almacen: sincronizacion.almacen,
    usuarioId: USUARIO,
    clave: () => claveDeDominio('agenda'),
    claveHash: () => clavesDerivadas().claveHash,
  }).guardar({ contenido: mioDe('a1', { fin }) }));
const seguir = () => pulsar(recorrido.seguir);
/** Los tres momentos de la oración. */
async function orarEntera(): Promise<void> {
  await seguir();
  await seguir();
  await pulsar(orar.amen);
}
async function hastaElFinal(): Promise<void> {
  await seguir();
  await seguir();
  await orarEntera();
  await seguir();
  await seguir();
  await screen.findByText(ahora.pregunta);
}
const porCual = (): unknown => screen.getByRole('progressbar').props.accessibilityLabel;
const guardado = async (): Promise<Despues | null | undefined> =>
  (await repositorio.deLaFecha(HOY))?.despues;

describe('de una cosa en una', () => {
  it('pasaje, reflexión, oración, algo pequeño y un versículo, y al final cómo se está', async () => {
    await abrir('ansioso');

    // El pasaje con lo que dice, y no solo cuál es.
    expect(screen.getByRole('header', { name: 'Filipenses 4:6-7' })).toBeOnTheScreen();
    expect(await screen.findByText(/Texto t1 PHP 4 v6/)).toBeOnTheScreen();
    expect(screen.getByText(/Texto t1 PHP 4 v7/)).toBeOnTheScreen();
    expect(screen.queryByText(/v8\./)).toBeNull();
    expect(porCual()).toBe('Parte 1 de 6');
    expect(screen.queryByText(acompanamiento.ansioso.reflexion)).toBeNull();

    await seguir();
    expect(screen.getByText(acompanamiento.ansioso.reflexion)).toBeOnTheScreen();
    expect(screen.getByText(acompanamiento.ansioso.pregunta)).toBeOnTheScreen();

    await seguir();
    expect(screen.getByText(orar.quietud.titulo)).toBeOnTheScreen();
    await seguir();
    expect(screen.getByText(acompanamiento.ansioso.oracion)).toBeOnTheScreen();
    await seguir();
    expect(screen.getByText(orar.propias.titulo)).toBeOnTheScreen();
    await pulsar(orar.amen);

    expect(screen.getByText(acompanamiento.ansioso.accion)).toBeOnTheScreen();
    expect(screen.getByText(recorrido.siNoSale)).toBeOnTheScreen();

    await seguir();
    expect(await screen.findByText('Texto t1 1PE 5 v7.')).toBeOnTheScreen();
    expect(screen.getByText('1 Pedro 5:7')).toBeOnTheScreen();

    await seguir();
    expect(screen.getByText(ahora.pregunta)).toBeOnTheScreen();
    expect(porCual()).toBe('Parte 6 de 6');
  });

  it('se vuelve a la de antes, y desde la primera se sale', async () => {
    const atras = simularBotonAtras();
    await abrir('ansioso');
    await hastaElFinal();

    await pulsar(es.comun.volver);
    expect(screen.getByText(etiquetas.memorizar)).toBeOnTheScreen();
    await atras.pulsar();
    expect(screen.getByText(acompanamiento.ansioso.accion)).toBeOnTheScreen();
    await atras.pulsar();
    // Dentro de la oración también se vuelve momento a momento.
    await seguir();
    await atras.pulsar();
    expect(screen.getByText(orar.quietud.titulo)).toBeOnTheScreen();
    await atras.pulsar();
    await atras.pulsar();
    expect(porCual()).toBe('Parte 1 de 6');
    expect(alVolver).not.toHaveBeenCalled();
    await atras.pulsar();
    expect(alVolver).toHaveBeenCalledTimes(1);
  });

  it('la oración se puede dejar para otro momento', async () => {
    await abrir('triste');
    await seguir();
    await seguir();
    await pulsar(orar.ahoraNo);
    expect(screen.getByText(acompanamiento.triste.accion)).toBeOnTheScreen();
  });

  it('de un salmo largo se ve el principio, y el resto si se pide', async () => {
    await abrir('agradecido');
    expect(await screen.findByText(/PSA 103 v14\./)).toBeOnTheScreen();
    expect(screen.queryByText(/PSA 103 v15\./)).toBeNull();
    await pulsar(es.biblia.pasaje.entero_other.replace('{{count}}', '40'));
    expect(screen.getByText(/PSA 103 v40\./)).toBeOnTheScreen();
  });

  it('se puede ver todo junto desde el principio, y abrir algo suelto', async () => {
    await abrir('cansado');
    await pulsar(recorrido.todoJunto);

    expect(screen.getByText(todo.sinDecir)).toBeOnTheScreen();
    expect(screen.queryByRole('progressbar')).toBeNull();
    await pulsar(etiquetas.oracion);
    expect(screen.queryByRole('progressbar')).toBeNull();
    await orarEntera();
    expect(screen.getByText(todo.sinDecir)).toBeOnTheScreen();

    await pulsar(etiquetas.reflexion);
    // Aquí la flecha y el botón de abajo llevan al mismo sitio.
    const [flecha] = screen.getAllByRole('button', { name: es.comun.volver });
    if (flecha === undefined) throw new Error('No hay cómo volver');
    await act(async () => void fireEvent.press(flecha));
    expect(screen.getByText(todo.sinDecir)).toBeOnTheScreen();
  });

  it('al volver de otra pantalla se sigue donde se iba; con otra respuesta, se empieza', async () => {
    const { unmount } = await abrir('ansioso');
    await seguir();
    await seguir();
    unmount();

    const otra = renderizar(pantalla());
    expect(await screen.findByText(orar.quietud.titulo)).toBeOnTheScreen();
    otra.unmount();

    await repositorio.guardar({ fecha: HOY, estado: 'triste' });
    renderizar(pantalla());
    expect(await screen.findByText(es.pulso.hoy.triste)).toBeOnTheScreen();
    expect(porCual()).toBe('Parte 1 de 6');
  });

  it('a medianoche no se corta a quien está en ello', async () => {
    const { rerender } = await abrir('ansioso');
    await seguir();
    rerender(pantalla({}, MANANA));
    expect(screen.getByText(acompanamiento.ansioso.reflexion)).toBeOnTheScreen();
    await seguir();
    await pulsar(orar.ahoraNo);
    await seguir();
    await seguir();
    await pulsar(ahora.opciones.igual, 'radio');
    // Y se apunta en el día en que se respondió.
    await waitFor(async () => expect(await guardado()).toBe('igual'));
    expect(await repositorio.deLaFecha(MANANA)).toBeNull();
    // Se acaba, pero no es el rato de hoy.
    await pulsar(ahora.terminar);
    expect(alTerminar.mock.calls).toEqual([[null]]);
  });

  it('dejarlo a medias no es terminarlo', async () => {
    await abrir('ansioso');
    await seguir();
    await pulsar(es.comun.cerrar);
    expect(alVolver).toHaveBeenCalledTimes(1);
    expect(alTerminar).not.toHaveBeenCalled();
  });
});

describe('lo que lleva a otro sitio', () => {
  it('sin nada que lo atienda, no se ofrece', async () => {
    await abrir('ansioso');
    await seguir();
    expect(screen.queryByText(recorrido.enElDiario)).toBeNull();
    await seguir();
    await pulsar(orar.ahoraNo);
    expect(screen.queryByText(recorrido.escribirlo)).toBeNull();
    expect(screen.queryByText(recorrido.apuntarlo)).toBeNull();
  });

  it('el pasaje se abre en la Biblia', async () => {
    await abrir('cansado');
    await pulsar(recorrido.enLaBiblia);
    expect(alLeer).toHaveBeenCalledWith(acompanamientoDe('cansado').lectura);
  });

  it('el paso va corto a la agenda, y escribir se hace en el diario', async () => {
    const alApuntarPaso = jest.fn();
    const alEscribir = jest.fn();
    await abrir('ansioso', { alApuntarPaso, alEscribir });
    await seguir();
    await pulsar(recorrido.enElDiario);
    expect(alEscribir).toHaveBeenCalledTimes(1);
    await seguir();
    await pulsar(orar.ahoraNo);
    await pulsar(recorrido.escribirlo);
    expect(alEscribir).toHaveBeenCalledTimes(2);
    await pulsar(recorrido.apuntarlo);
    expect(alApuntarPaso).toHaveBeenCalledWith(acompanamiento.ansioso.paso);
  });

  it('lo que no es escribir solo se apunta', async () => {
    await abrir('cansado', { alApuntarPaso: jest.fn(), alEscribir: jest.fn() });
    await seguir();
    await seguir();
    await pulsar(orar.ahoraNo);
    expect(screen.getByText(recorrido.apuntarlo)).toBeOnTheScreen();
    expect(screen.queryByText(recorrido.escribirlo)).toBeNull();
  });

  it('el versículo se guarda entre los favoritos, se quita y se comparte', async () => {
    const compartir = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
    await abrir('ansioso');
    await pulsar(recorrido.todoJunto);
    await pulsar(etiquetas.memorizar);
    await screen.findByText('Texto t1 1PE 5 v7.');

    await pulsar(es.biblia.guardar.poner);
    expect(await screen.findByText(es.biblia.guardar.guardado)).toBeOnTheScreen();
    expect(
      (await sincronizacion.almacen.listar('bible_bookmarks')).map(({ metadatos }) => metadatos),
    ).toMatchObject([{ book_code: '1PE', chapter_number: 5, verse_number: 7 }]);
    await pulsar(es.biblia.guardar.quitar);
    expect(await screen.findByText(es.biblia.guardar.guardar)).toBeOnTheScreen();

    await pulsar(es.biblia.compartir.compartir);
    expect(compartir).toHaveBeenCalledWith({
      message: expect.stringContaining('Texto t1 1PE 5 v7.'),
    });
    compartir.mockRejectedValueOnce(new Error('sin menú'));
    await pulsar(es.biblia.compartir.compartir);
    expect(await screen.findByText(es.biblia.compartir.fallo)).toBeOnTheScreen();
  });

  it('sin conexión ni Biblia se dice, y todo lo demás sigue', async () => {
    fuera.hayRed = false;
    await abrir('ansioso', {});
    expect(await screen.findByRole('button', { name: es.comun.reintentar })).toBeOnTheScreen();
    expect(screen.getByText('Filipenses 4:6-7')).toBeOnTheScreen();
    await seguir();
    await seguir();
    await pulsar(orar.ahoraNo);
    await seguir();
    expect(await screen.findByText(recorrido.sinTexto)).toBeOnTheScreen();
    expect(screen.queryByText(es.biblia.compartir.compartir)).toBeNull();
    await pulsar(recorrido.enLaBiblia);
    expect(alLeer).toHaveBeenCalledWith(acompanamientoDe('ansioso').memorizar);
  });
});

describe('¿cómo estás ahora?', () => {
  it('se puede no decir, y no queda nada apuntado', async () => {
    await abrir('ansioso');
    await hastaElFinal();
    await pulsar(ahora.saltar);
    // Quien prefiere no decirlo también ha tenido ese rato: se avisa de con qué respuesta.
    expect(alTerminar.mock.calls).toEqual([['ansioso']]);
    expect(await guardado()).toBeNull();
  });

  it.each(['mejor', 'igual'] as const)('«%s» se guarda y se cierra sin más', async (despues) => {
    const alEscribir = jest.fn();
    await abrir('ansioso', { alEscribir }, 'Mañana hay examen');
    await hastaElFinal();
    await pulsar(ahora.opciones[despues], 'radio');

    expect(screen.getByText(ahora.respuesta[despues].titulo)).toBeOnTheScreen();
    expect(screen.queryByText(AYUDA.titulo)).toBeNull();
    await waitFor(async () => expect(await guardado()).toBe(despues));
    expect(await repositorio.deLaFecha(HOY)).toMatchObject({ nota: 'Mañana hay examen' });
    await pulsar(recorrido.enElDiario);
    expect(alEscribir).toHaveBeenCalled();
    await pulsar(ahora.terminar);
    expect(alTerminar.mock.calls).toEqual([['ansioso']]);
  });

  it('si pesa, una persona antes que otro pasaje', async () => {
    const alAbrirMiProceso = jest.fn();
    await conQuienAcompana(null);
    await abrir('ansioso', { alAbrirMiProceso, alEscribir: jest.fn() });
    await hastaElFinal();
    await pulsar(ahora.opciones.pesa, 'radio');

    expect(screen.getByText(ahora.respuesta.pesa.titulo)).toBeOnTheScreen();
    expect(screen.queryByText(recorrido.enElDiario)).toBeNull();
    await pulsar(ahora.miProceso);
    expect(alAbrirMiProceso).toHaveBeenCalled();
    await pulsar(AYUDA.titulo);
    expect(screen.getByText(AYUDA.peligro.titulo)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: AYUDA.escribir })).toBeOnTheScreen();
    await waitFor(async () => expect(await guardado()).toBe('pesa'));
  });

  it('a quien nadie acompaña no se le manda a donde no hay nadie', async () => {
    await conQuienAcompana({ dia: HOY, palabras: '' });
    await abrir('ansioso', { alAbrirMiProceso: jest.fn() });
    await hastaElFinal();
    await pulsar(ahora.opciones.pesa, 'radio');
    expect(screen.getByText(AYUDA.titulo)).toBeOnTheScreen();
    expect(screen.queryByText(ahora.miProceso)).toBeNull();
  });

  it('se cambia de idea, y vale lo último', async () => {
    await abrir('ansioso');
    await hastaElFinal();
    const mejor = screen.getByRole('radio', { name: ahora.opciones.mejor });
    const pesa = screen.getByRole('radio', { name: ahora.opciones.pesa });
    // Las dos seguidas, sin esperar a que se guarde la primera.
    await act(async () => {
      fireEvent.press(mejor);
      fireEvent.press(pesa);
    });
    expect(
      screen.getAllByRole('radio').map(({ props }) => props.accessibilityState?.checked),
    ).toEqual([false, false, true]);
    await waitFor(async () => expect(await guardado()).toBe('pesa'));
    await act(async () => new Promise((listo) => setTimeout(listo, 50)));
    expect(await guardado()).toBe('pesa');
    expect(await sincronizacion.motor.conflictosPendientes()).toEqual([]);
  });

  it('si no se pudo guardar se dice, y la ayuda no se quita', async () => {
    await abrir('ansioso');
    await hastaElFinal();
    jest
      .spyOn(sincronizacion.motor, 'registrarCambioLocal')
      .mockRejectedValueOnce(new Error('disco lleno'));
    await pulsar(ahora.opciones.pesa, 'radio');
    expect(await screen.findByText(es.errores.guardar)).toBeOnTheScreen();
    expect(screen.getByText(AYUDA.titulo)).toBeOnTheScreen();
  });

  it('al volver ese día se encuentra lo que se preparó, y se puede cambiar', async () => {
    await abrir('ansioso');
    await repositorio.anotarDespues(HOY, 'pesa');
    screen.unmount();
    renderizar(pantalla());

    expect(await screen.findByText(todo.pesa)).toBeOnTheScreen();
    expect(screen.getByText(AYUDA.titulo)).toBeOnTheScreen();
    await pulsar(ahora.pregunta);
    await pulsar(ahora.opciones.mejor, 'radio');
    await pulsar(ahora.terminar);
    expect(await screen.findByText(todo.mejor)).toBeOnTheScreen();
    expect(screen.queryByText(AYUDA.titulo)).toBeNull();
  });

  it('el servidor no sabe cómo se está, y nada lo cuenta ni lo compara', async () => {
    await abrir('ansioso');
    await repositorio.anotarDespues(HOY, 'pesa');
    await sincronizacion.motor.sincronizar();
    const crudo = JSON.stringify(servidor.filas());
    expect(crudo).toContain('ansioso');
    expect(crudo).not.toMatch(/pesa|despues|score|puntu/);
  });

  it('de otro día no se pregunta: se apuntaría en él lo que se siente ahora', async () => {
    await repositorio.guardar({ fecha: HOY, estado: 'triste' });
    renderizar(
      <ProveedorSincronizacion
        usuarioId={USUARIO}
        dispositivoId="dispositivo-1"
        construir={construir}
        sincronizarEnSegundoPlano={false}
      >
        <PulsoContenedor hoy={MANANA} porSeguir={{ clave: HOY }} alLeer={alLeer} />
      </ProveedorSincronizacion>,
    );
    await pulsar(es.comun.guardar);
    expect(await screen.findByText(es.pulso.eseDia.triste)).toBeOnTheScreen();
    expect(porCual()).toBe('Parte 1 de 5');
    await pulsar(recorrido.todoJunto);
    expect(screen.queryByText(ahora.pregunta)).toBeNull();
  });
});

describe('cuando lo que se contó lo pide', () => {
  it('hablar con alguien va delante del pasaje, y está en cada parte', async () => {
    await abrir('triste', {}, FRASE);
    const nombres = (): readonly string[] =>
      interactivosDe(screen.UNSAFE_root).map(({ nombre }) => nombre);
    expect(nombres().indexOf(AYUDA.titulo)).toBeGreaterThanOrEqual(0);
    expect(nombres().indexOf(AYUDA.titulo)).toBeLessThan(nombres().indexOf(recorrido.enLaBiblia));
    // Con eso ya no se añade la sugerencia de siempre, que diría que puede esperar.
    expect(screen.queryByText(es.pulso.hablarConAlguien)).toBeNull();

    await seguir();
    expect(screen.getByRole('button', { name: AYUDA.titulo })).toBeOnTheScreen();
    await seguir();
    await pulsar(AYUDA.titulo);
    expect(screen.getByText(AYUDA.peligro.titulo)).toBeOnTheScreen();
    await pulsar(es.comun.cerrar);
    await pulsar(orar.ahoraNo);
    await seguir();
    await seguir();
    expect(screen.getAllByRole('button', { name: AYUDA.titulo })).toHaveLength(1);
    await pulsar(ahora.opciones.pesa, 'radio');
    expect(screen.getAllByRole('button', { name: AYUDA.titulo })).toHaveLength(1);
    await pulsar(ahora.opciones.mejor, 'radio');
    expect(screen.getAllByRole('button', { name: AYUDA.titulo })).toHaveLength(1);
  });

  it('en un día difícil basta con una sugerencia tranquila, a un toque', async () => {
    await abrir('alejadoDeDios');
    expect(screen.getByText(es.pulso.hablarConAlguien)).toBeOnTheScreen();
    await pulsar(es.pulso.hablar);
    expect(screen.getByRole('button', { name: AYUDA.escribir })).toBeOnTheScreen();
    // La otra es la de la pantalla que hay debajo.
    const [cerrar] = screen.getAllByRole('button', { name: es.comun.cerrar });
    if (cerrar === undefined) throw new Error('No hay cómo cerrar la hoja');
    await act(async () => void fireEvent.press(cerrar));
    expect(screen.queryByRole('button', { name: AYUDA.escribir })).toBeNull();
    await pulsar(recorrido.todoJunto);
    expect(screen.getByText(es.pulso.hablarConAlguien)).toBeOnTheScreen();
  });
});

it('lo que no se abre se queda como está, y aun así se acompaña', async () => {
  await repositorio.guardar({ fecha: HOY, estado: 'ansioso', nota: 'Algo' });
  const [registro] = await sincronizacion.almacen.listar('spiritual_pulses');
  if (registro === undefined) throw new Error('No se guardó');
  const sobre = { ...registro.sobre, keyId: 'una-clave-de-antes' };
  await sincronizacion.almacen.guardar({ ...registro, sobre });
  renderizar(pantalla());
  await screen.findByText(es.pulso.hoy.ansioso);
  await hastaElFinal();
  await pulsar(ahora.opciones.pesa, 'radio');
  expect(screen.getByText(AYUDA.titulo)).toBeOnTheScreen();
  expect(screen.queryByText(es.errores.guardar)).toBeNull();
  const [despues] = await sincronizacion.almacen.listar('spiritual_pulses');
  expect(despues?.sobre).toEqual(sobre);
});

describe('para todo el mundo', () => {
  it.each([
    ['un teléfono corriente', 390, 844, 1],
    ['uno estrecho con la letra grande', 320, 568, 1.6],
  ])('en %s, todo tiene nombre, papel y tamaño', async (_cual, ancho, alto, letra) => {
    enUnTelefono(ancho, alto, letra);
    await abrir('ansioso', {
      alApuntarPaso: jest.fn(),
      alEscribir: jest.fn(),
      alAbrirMiProceso: jest.fn(),
    });
    const revisar = (): void => {
      const todos = interactivosDe(screen.UNSAFE_root);
      expect(todos.length).toBeGreaterThan(0);
      expect(sinNombre(todos)).toEqual([]);
      expect(sinRol(todos)).toEqual([]);
      expect(demasiadoPequenos(todos)).toEqual([]);
    };
    for (const siguiente of [seguir, seguir, seguir, seguir, () => pulsar(orar.amen), seguir]) {
      revisar();
      await siguiente();
    }
    revisar();
    await seguir();
    await pulsar(ahora.opciones.pesa, 'radio');
    revisar();
    await pulsar(ahora.terminar);
    revisar();
  });

  it('en inglés', async () => {
    await usarIdioma('en');
    try {
      await repositorio.guardar({ fecha: HOY, estado: 'ansioso' });
      renderizar(pantalla());
      expect(await screen.findByText(en.pulso.hoy.ansioso)).toBeOnTheScreen();
      await pulsar(en.pulso.recorrido.seguir);
      expect(screen.getByText(en.pulso.acompanamiento.ansioso.reflexion)).toBeOnTheScreen();
      await pulsar(en.pulso.recorrido.seguir);
      expect(screen.getByText(en.pulso.orar.quietud.titulo)).toBeOnTheScreen();
    } finally {
      screen.unmount();
      await usarIdioma('es');
    }
  });

  it('nada puntúa, ni diagnostica, ni manda', () => {
    const dichos = (nodo: unknown): readonly string[] =>
      typeof nodo === 'string' ? [nodo] : Object.values(nodo as object).flatMap(dichos);
    const NO_SE_DICE = {
      es: /diagn[oó]stic(?!o\.$)|s[ií]ntoma|trastorno|terapia|nivel de|puntuaci|racha|debes|tienes que orar|felicidades|enhorabuena/i,
      en: /diagnos(?!is\.$)|symptom|disorder|therapy|score|streak|you must|you should|congratulations/i,
    };
    for (const texto of dichos(es.pulso)) expect(texto).not.toMatch(NO_SE_DICE.es);
    for (const texto of dichos(en.pulso)) expect(texto).not.toMatch(NO_SE_DICE.en);
  });
});

describe('por dónde se va', () => {
  it('cada una lleva a la de al lado, y la última a todas juntas', () => {
    expect(alLado({ en: 'lectura' }, -1, PASOS_DEL_PULSO)).toBeNull();
    expect(alLado({ en: 'lectura' }, 1, PASOS_DEL_PULSO)).toEqual({ en: 'reflexion' });
    expect(alLado({ en: 'despues' }, 1, PASOS_DEL_PULSO)).toEqual(TODO);
    expect(alLado({ en: 'memorizar' }, 1, pasosDelPulso(true))).toEqual(TODO);
    expect(alLado({ en: 'oracion', suelto: true }, -1, PASOS_DEL_PULSO)).toEqual(TODO);
    expect(alLado(TODO, 1, PASOS_DEL_PULSO)).toBeNull();
  });
});

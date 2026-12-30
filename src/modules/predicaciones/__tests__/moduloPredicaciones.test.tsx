// Recorrido del módulo completo, con el cifrado real: pantalla → hook → caso de uso →
// repositorio → base local → motor.
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';
import { AppState, useColorScheme, useWindowDimensions, type AppStateStatus } from 'react-native';

import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import es from '@shared/i18n/locales/es.json';
import type { PorSeguir } from '@shared/navigation/tipos';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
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
import { tocarDia } from '@shared/testing/calendario';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import type { ContenidoPredicacion } from '../models/predicacion';
import { crearRepositorioPredicaciones } from '../repositories/repositorioPredicaciones';
import { PredicacionesContenedor } from '../screens/PredicacionesContenedor';

const mockAjustes = AJUSTES_POR_DEFECTO;
const mockCambiarAjustes = jest.fn();
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => ({ data: mockAjustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: mockCambiarAjustes }),
}));

jest.mock('react-native/Libraries/Utilities/useWindowDimensions');
jest.mock('react-native/Libraries/Utilities/useColorScheme');
const enUnTelefono = (width: number, fontScale: number, tema: 'light' | 'dark'): void => {
  jest.mocked(useWindowDimensions).mockReturnValue({ width, height: 844, scale: 2, fontScale });
  jest.mocked(useColorScheme).mockReturnValue(tema);
};

const { predicaciones, agenda, recordatorio, comun, errores, borradores, notificaciones } = es;
const { pasos, bosquejo, idea, formulario, otraVez, grupos } = predicaciones;
const USUARIO = 'usuario-1';
let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;
let telefono: ReturnType<typeof puertoDePrueba>;
const oyentes = new Set<(estado: AppStateStatus) => void>();
const alLeer = jest.fn();
const alBuscar = jest.fn();
const alRegresar = jest.fn();

beforeEach(async () => {
  // Martes, a las diez de la mañana en Bogotá.
  fingirHoy('2026-12-29T15:00:00.000Z');
  jest.clearAllMocks();
  enUnTelefono(390, 1, 'light');
  oyentes.clear();
  jest.mocked(AppState.addEventListener).mockImplementation((_tipo, oyente) => {
    oyentes.add(oyente);
    return { remove: () => oyentes.delete(oyente) } as ReturnType<typeof AppState.addEventListener>;
  });
  telefono = puertoDePrueba('sinDecidir');
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({
    almacen: crearAlmacenEnMemoria(),
    usuarioId: USUARIO,
    remoto: servidor,
    dispositivoId: 'dispositivo-1',
  });
});
afterEach(async () => {
  jest.useRealTimers();
  await usarIdioma('es');
});

/** Para releerlo todo, como cuando llega algo de otro teléfono. */
let consultas: QueryClient;
function TomarConsultas() {
  const cliente = useQueryClient();
  useEffect(() => void (consultas = cliente), [cliente]);
  return null;
}
// Siempre la misma: con otra, el proveedor empezaría de cero.
const construir = async () => sincronizacion;
const modulo = (porSeguir?: PorSeguir) => (
  <ProveedorSincronizacion
    usuarioId={USUARIO}
    dispositivoId="dispositivo-1"
    construir={construir}
    sincronizarEnSegundoPlano={false}
  >
    <TomarConsultas />
    <ProveedorNotificaciones servicio={crearServicioNotificaciones(telefono.puerto)}>
      <PredicacionesContenedor
        porSeguir={porSeguir}
        alLeer={alLeer}
        alBuscar={alBuscar}
        alRegresar={alRegresar}
      />
    </ProveedorNotificaciones>
  </ProveedorSincronizacion>
);
let montada: ReturnType<typeof renderizar>;
const montar = (porSeguir?: PorSeguir) => (montada = renderizar(modulo(porSeguir)));
/** Lo que llega de fuera con el módulo ya delante: el «+», un aviso, el buscador. */
const llegar = (porSeguir: PorSeguir): Promise<void> =>
  act(async () => montada.rerender(modulo(porSeguir)));

const repositorio = () =>
  crearRepositorioPredicaciones({
    motor: sincronizacion.motor,
    almacen: sincronizacion.almacen,
    usuarioId: USUARIO,
    clave: () => claveDeDominio('agenda'),
    claveHash: () => clavesDerivadas().claveHash,
  });
const DOS_PASOS = [
  { id: 'a', texto: 'Elegir el pasaje', hecho: true },
  { id: 'b', texto: 'Repasarla', hecho: false },
];
const ya = (contenido: Partial<ContenidoPredicacion> = {}) =>
  repositorio().guardar({
    contenido: {
      titulo: 'El buen pastor',
      clase: 'predicacion',
      fecha: '2027-01-10',
      hora: '11:00',
      lugar: 'Salón de arriba',
      pasajes: [{ libro: 'JHN', capitulo: 10, versiculoInicio: 11, versiculoFin: null }],
      idea: 'Conoce a cada una por su nombre',
      bosquejo: 'I. Las llama\n\nII. Las guía',
      pasos: DOS_PASOS,
      aviso: null,
      ...contenido,
    },
  });
const guardadas = async () => (await repositorio().leer()).todos;

const boton = (name: string | RegExp) => screen.queryByRole('button', { name });
const pulsar = async (name: string | RegExp): Promise<void> => {
  const uno = (await screen.findAllByRole('button', { name }))[0]!;
  await act(async () => void fireEvent.press(uno));
};
const escribir = async (campo: string, texto: string): Promise<void> => {
  const caja = await screen.findByLabelText(campo);
  await act(async () => void fireEvent.changeText(caja, texto));
};
const delMenu = async (cual: string): Promise<void> => {
  await pulsar(comun.masOpciones);
  // En la que ya se dio, «Usarla otra vez» también está a la vista.
  const uno = (await screen.findAllByRole('button', { name: cual })).at(-1)!;
  await act(async () => void fireEvent.press(uno));
};
const casilla = (name: string) => screen.findByRole('checkbox', { name });
const marcar = async (name: string): Promise<void> => {
  const una = await casilla(name);
  await act(async () => void fireEvent.press(una));
};
const enLaLista = () => screen.findByRole('header', { name: predicaciones.titulo });
const abrirla = async (titulo = 'El buen pastor'): Promise<void> => {
  await pulsar(titulo);
  await screen.findByText(pasos.titulo);
};
const pasarA = (estado: AppStateStatus) =>
  act(async () => oyentes.forEach((oyente) => oyente(estado)));
/** Se cierra y se abre otra vez, con el mismo teléfono. */
const volverAEmpezar = (porSeguir?: PorSeguir) => {
  montada.unmount();
  return montar(porSeguir);
};
/** La primera escritura que falle; las demás salen. */
const sinSitio = () =>
  jest
    .spyOn(sincronizacion.motor, 'registrarCambioLocal')
    .mockRejectedValueOnce(new Error('SQLITE_FULL'));

describe('la lista', () => {
  it('sin ninguna, invita a preparar la primera', async () => {
    montar();
    expect(await screen.findByText(predicaciones.vacio.titulo)).toBeTruthy();
    expect(boton(predicaciones.buscar)).toBeNull();
    await pulsar(predicaciones.nueva);
    expect(await screen.findByLabelText(formulario.titulo)).toBeTruthy();
  });

  it('dice cuándo es y qué falta, sin meter prisa, y va por grupos', async () => {
    await ya();
    await ya({ titulo: 'La viña', fecha: '2026-12-30', hora: null, pasos: [DOS_PASOS[0]!] });
    await ya({ titulo: 'Una idea', fecha: null, hora: null, pasos: [] });
    await ya({ titulo: 'La siembra', clase: 'ensenanza', fecha: '2026-12-13' });
    montar();

    const buena = await screen.findByRole('button', { name: 'El buen pastor' });
    expect(buena.props.accessibilityHint).toBe('Domingo, 10 de enero, 11:00');
    expect(screen.getByText('Queda 1 paso')).toBeTruthy();
    expect(boton('La viña')?.props.accessibilityHint).toBe('Mañana');
    expect(screen.getByText('Lista')).toBeTruthy();
    expect(boton('Una idea')?.props.accessibilityHint).toBeUndefined();
    // De la que ya se dio, dónde fue: lo que faltara ya da igual.
    expect(boton('La siembra')?.props.accessibilityHint).toBe(
      'Domingo, 13 de diciembre, 11:00 · Salón de arriba',
    );
    expect(
      screen
        .getAllByRole('progressbar')
        .map(({ props }) => [props.accessibilityLabel, props.accessibilityValue.now]),
    ).toEqual([
      ['Preparación de La viña', 100],
      ['Preparación de El buen pastor', 50],
    ]);
    expect(screen.getAllByRole('header').map(({ props }) => props.children)).toEqual([
      predicaciones.titulo,
      grupos.vienen,
      grupos.sinFecha,
      grupos.yaDadas,
    ]);

    await pulsar(predicaciones.buscar);
    expect(alBuscar).toHaveBeenCalled();
  });

  it('de las que ya se dieron se ven unas pocas, y más si se piden', async () => {
    for (let dia = 1; dia <= 27; dia += 1) {
      await ya({ titulo: `Dada ${dia}`, fecha: `2026-11-${String(dia).padStart(2, '0')}` });
    }
    montar();
    const lasQueSeVen = () =>
      screen.getAllByRole('button', { name: /^Dada/ }).map(({ props }) => props.accessibilityLabel);
    await screen.findByRole('button', { name: 'Dada 27' });
    expect(lasQueSeVen()).toEqual(['Dada 27', 'Dada 26', 'Dada 25', 'Dada 24', 'Dada 23']);
    await pulsar('Ver más: Ya las diste');
    expect(lasQueSeVen()).toHaveLength(25);

    // Al volver de mirar una siguen estando las que se pidieron.
    await abrirla('Dada 10');
    await pulsar(comun.volver);
    await enLaLista();
    expect(lasQueSeVen()).toHaveLength(25);
    await pulsar('Ver más: Ya las diste');
    expect(lasQueSeVen()).toHaveLength(27);
    expect(boton(/^Ver más/)).toBeNull();
  });

  it('pasa de «lo que viene» a «ya las diste» sola, cuando llega su hora', async () => {
    await ya({ fecha: '2026-12-29', hora: '11:00' });
    await ya({ titulo: 'Todo el día', fecha: '2026-12-29', hora: null });
    montar();
    expect((await screen.findByRole('button', { name: 'El buen pastor' })).props).toMatchObject({
      accessibilityHint: 'Hoy, 11:00',
    });
    expect(screen.queryByText(grupos.yaDadas)).toBeNull();

    jest.setSystemTime(new Date('2026-12-29T16:01:00.000Z'));
    await pasarA('active');
    expect(screen.getByText(grupos.yaDadas)).toBeTruthy();
    expect(boton('Todo el día')?.props.accessibilityHint).toBe('Hoy');

    // Y a medianoche, la que no tenía hora.
    jest.setSystemTime(new Date('2026-12-30T05:00:00.000Z'));
    await pasarA('active');
    expect(screen.queryByText(grupos.vienen)).toBeNull();
  });

  it('lo que no se puede abrir se dice, no se toca, y lo demás se ve', async () => {
    await ya();
    const { id } = await ya({ titulo: 'La viña' });
    const rota = await sincronizacion.almacen.obtener('teachings', id);
    const sobre = { ...rota!.sobre, encryptedPayload: 'AAAA' };
    await sincronizacion.almacen.guardar({ ...rota!, sobre });
    montar();
    expect(await screen.findByRole('button', { name: 'El buen pastor' })).toBeTruthy();
    expect(screen.getByText(predicaciones.ilegibles_one.replace('{{count}}', '1'))).toBeTruthy();

    await llegar({ clave: id });
    expect(await screen.findByText(notificaciones.apertura.noExiste)).toBeTruthy();
    expect((await sincronizacion.almacen.obtener('teachings', id))?.sobre).toEqual(sobre);
  });

  it('si no se puede leer, se dice y se puede volver a pedir', async () => {
    await ya();
    jest.spyOn(sincronizacion.almacen, 'listar').mockRejectedValueOnce(new Error('SQLITE_IOERR'));
    montar();
    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    await pulsar(comun.reintentar);
    expect(await screen.findByRole('button', { name: 'El buen pastor' })).toBeTruthy();
  });
});

describe('crear', () => {
  it('con solo el título, y con los pasos de siempre por hacer', async () => {
    montar();
    await pulsar(predicaciones.nueva);
    await pulsar('Guardar');
    expect(await screen.findByText(predicaciones.errores.sinTitulo)).toBeTruthy();
    await escribir(formulario.titulo, 'La viña');
    await pulsar('Guardar');

    expect(await screen.findByRole('button', { name: 'La viña' })).toBeTruthy();
    expect(screen.getByText('Quedan 5 pasos')).toBeTruthy();
    const [guardada] = await guardadas();
    expect(guardada).toMatchObject({ clase: 'predicacion', fecha: null, hora: null, aviso: null });
    expect(guardada?.pasos.map(({ texto, hecho }) => [texto, hecho])).toEqual(
      Object.values(pasos.porDefecto).map((texto) => [texto, false]),
    );
    expect(telefono.telefono.preguntas).toBe(0);
  });

  it('en inglés, los pasos se guardan en inglés', async () => {
    await usarIdioma('en');
    montar();
    await pulsar('Prepare a new one');
    await escribir('Title', 'The vineyard');
    await pulsar('Save');
    await screen.findByRole('button', { name: 'The vineyard' });
    expect((await guardadas())[0]?.pasos[1]?.texto).toBe('Study it');
  });

  it('con todo: día, hora, aviso, lugar, pasaje, idea, bosquejo y pasos', async () => {
    montar();
    await pulsar(predicaciones.nueva);
    await escribir(formulario.titulo, 'La viña');
    await act(
      async () =>
        void fireEvent.press(screen.getByRole('radio', { name: predicaciones.clases.ensenanza })),
    );
    // Sin día no se ofrece ni la hora ni el aviso.
    expect(boton(new RegExp(`^${agenda.escribir.aviso}`))).toBeNull();
    await pulsar(`${agenda.escribir.dia}: ${grupos.sinFecha}`);
    tocarDia('2027-01-10');
    await pulsar(`${agenda.escribir.hora}: ${agenda.sinHora}`);
    await escribir(agenda.escribir.empieza, '19:30');
    await pulsar(`${agenda.escribir.aviso}: ${agenda.escribir.sinAviso}`);
    await pulsar('1 hora antes');
    // Antes de guardar se dice para qué se pedirá el permiso, y qué no se verá.
    expect(screen.getByText(recordatorio.situacion.porPedir)).toBeTruthy();
    expect(screen.getByText(formulario.avisoPrivado)).toBeTruthy();
    await pulsar(`${agenda.escribir.lugar}: ${agenda.escribir.sinLugar}`);
    await escribir(agenda.escribir.lugar, 'Patio');
    await pulsar(es.biblia.enlazar.campo);
    await escribir(es.biblia.enlazar.campo, 'Juan 15:5');
    await escribir(idea.titulo, 'Permanecer');
    await escribir(bosquejo.titulo, 'I. La vid\n\nII. Las ramas');
    // Un paso se corrige, otro se quita y se añade uno.
    const lineas = () => screen.getAllByLabelText(pasos.uno);
    await act(async () => void fireEvent.changeText(lineas()[0]!, 'Leer Juan 15 entero'));
    await act(async () => void fireEvent(lineas()[1]!, 'focus'));
    await pulsar('Quitar Estudiarlo');
    await pulsar(pasos.anadir);
    await act(
      async () => void fireEvent.changeText(lineas().at(-1)!, 'Pedirle a Rosa el proyector'),
    );
    expect(telefono.telefono.preguntas).toBe(0);
    await pulsar('Guardar');

    expect((await screen.findByRole('button', { name: 'La viña' })).props.accessibilityHint).toBe(
      'Domingo, 10 de enero, 19:30',
    );
    expect(screen.getByText('Quedan 5 pasos')).toBeTruthy();
    // El permiso, después de guardar.
    expect(telefono.telefono.preguntas).toBe(1);
    const [guardada] = await guardadas();
    expect(guardada).toMatchObject({
      titulo: 'La viña',
      clase: 'ensenanza',
      fecha: '2027-01-10',
      hora: '19:30',
      aviso: 60,
      lugar: 'Patio',
      pasajes: [{ libro: 'JHN', capitulo: 15, versiculoInicio: 5 }],
      idea: 'Permanecer',
      bosquejo: 'I. La vid\n\nII. Las ramas',
    });
    expect(guardada?.pasos.map(({ texto }) => texto)).toEqual([
      'Leer Juan 15 entero',
      pasos.porDefecto.idea,
      pasos.porDefecto.bosquejo,
      pasos.porDefecto.repaso,
      'Pedirle a Rosa el proyector',
    ]);
  });

  it('una hora o un pasaje que no se entienden se dicen, y no se pierde nada', async () => {
    montar({ clave: 'nuevo', dia: '2027-01-10' });
    await escribir(formulario.titulo, 'La viña');
    await pulsar(`${agenda.escribir.hora}: ${agenda.sinHora}`);
    await escribir(agenda.escribir.empieza, '99');
    await pulsar('Guardar');
    expect(await screen.findByText(agenda.errores.hora)).toBeTruthy();
    await escribir(agenda.escribir.empieza, '9');
    await pulsar(es.biblia.enlazar.campo);
    await escribir(es.biblia.enlazar.campo, 'no sé cuál');
    await pulsar('Guardar');
    expect(await screen.findByText(es.biblia.enlazar.sinReconocer)).toBeTruthy();
    expect(await guardadas()).toEqual([]);
    await escribir(es.biblia.enlazar.campo, '');
    await pulsar('Guardar');
    await waitFor(async () => expect((await guardadas())[0]?.hora).toBe('09:00'));
  });

  it('si no se puede guardar, se dice, lo escrito sigue y a la segunda sale', async () => {
    montar();
    await pulsar(predicaciones.nueva);
    await escribir(formulario.titulo, 'La viña');
    sinSitio();
    await pulsar('Guardar');
    expect(await screen.findByText(errores.guardar)).toBeTruthy();
    expect(screen.getByLabelText(formulario.titulo).props.value).toBe('La viña');
    expect(await guardadas()).toEqual([]);
    await pulsar('Guardar');
    expect(await screen.findByRole('button', { name: 'La viña' })).toBeTruthy();
    expect(await guardadas()).toHaveLength(1);
  });

  it('sin conexión se guarda igual, y sube cuando vuelve', async () => {
    servidor.desconectar();
    montar();
    await pulsar(predicaciones.nueva);
    await escribir(formulario.titulo, 'La viña');
    await pulsar('Guardar');
    expect(await screen.findByRole('button', { name: 'La viña' })).toBeTruthy();
    expect(servidor.filas()).toEqual([]);
    servidor.conectar();
    await act(async () => void (await sincronizacion.motor.sincronizar()));
    expect(servidor.filas()).toHaveLength(1);
  });
});

describe('cambiarla', () => {
  it('se cambia lo que se toca, y lo demás sigue igual', async () => {
    const antes = await ya();
    montar();
    await abrirla();
    await pulsar(predicaciones.editar);
    await escribir(formulario.titulo, 'Un buen pastor');
    await pulsar('Guardar');
    // Se vuelve a ella, ya cambiada.
    expect(await screen.findByRole('header', { name: 'Un buen pastor' })).toBeTruthy();
    const { actualizadoEn: _, ...ahora } = (await guardadas())[0]!;
    const { actualizadoEn: __, ...deAntes } = antes;
    expect(ahora).toEqual({ ...deAntes, titulo: 'Un buen pastor' });
  });

  it('quitar el día quita la hora y el aviso', async () => {
    await ya({ aviso: 60 });
    montar();
    await abrirla();
    expect(screen.getByText('Aviso: 1 hora antes')).toBeTruthy();
    await pulsar(predicaciones.editar);
    await pulsar(`${agenda.escribir.dia}: Domingo, 10 de enero`);
    await pulsar(formulario.quitarDia);
    expect(boton(new RegExp(`^${agenda.escribir.hora}`))).toBeNull();
    await pulsar('Guardar');
    expect(await screen.findByText(grupos.sinFecha)).toBeTruthy();
    expect((await guardadas())[0]).toMatchObject({ fecha: null, hora: null, aviso: null });
  });

  it('un paso recién marcado no se desmarca al guardar lo demás', async () => {
    await ya();
    montar();
    await abrirla();
    const linea = screen.getAllByLabelText(pasos.uno)[0]!;
    // A medio escribir, y sin haber dejado la línea, se pasa a cambiar lo demás.
    await act(async () => {
      fireEvent.press(screen.getByRole('checkbox', { name: 'Repasarla' }));
      fireEvent.changeText(linea, 'Elegir otro pasaje');
      fireEvent.press(screen.getByRole('button', { name: predicaciones.editar }));
    });
    await escribir(formulario.titulo, 'Un buen pastor');
    await pulsar('Guardar');
    await screen.findByRole('header', { name: 'Un buen pastor' });
    expect((await guardadas())[0]?.pasos).toEqual([
      { id: 'a', texto: 'Elegir otro pasaje', hecho: true },
      { id: 'b', texto: 'Repasarla', hecho: true },
    ]);
  });
});

describe('prepararla', () => {
  it('se ve cuándo es, cuánto falta, dónde y lo que se va a decir', async () => {
    await ya();
    montar();
    await abrirla();
    expect(screen.getByText('Domingo, 10 de enero, 11:00')).toBeTruthy();
    expect(screen.getByText('Dentro de 12 días')).toBeTruthy();
    expect(screen.getByText('Salón de arriba')).toBeTruthy();
    expect(screen.getByText('Queda 1 paso')).toBeTruthy();
    expect(screen.getByText('Conoce a cada una por su nombre')).toBeTruthy();
    expect(screen.getByText('II. Las guía')).toBeTruthy();
    await pulsar('Juan 10:11');
    expect(alLeer).toHaveBeenCalledWith(expect.objectContaining({ libro: 'JHN', capitulo: 10 }));
  });

  it('marcar un paso cambia solo ese paso, aunque lo demás cambiara en otro teléfono', async () => {
    const { id } = await ya();
    montar();
    await abrirla();
    // Llegan un bosquejo nuevo y otros pasos, y esta pantalla aún no los ha leído.
    const actual = (await repositorio().obtener(id))!;
    const deLaTableta = [
      { id: 'a', texto: 'Elegir otro pasaje', hecho: true },
      { id: 'b', texto: 'Repasarla', hecho: false },
      { id: 'c', texto: 'Imprimirla', hecho: false },
    ];
    await repositorio().guardar({
      id,
      contenido: { ...actual, bosquejo: 'Escrito en la tableta', pasos: deLaTableta },
    });
    await marcar('Repasarla');

    expect(await screen.findByText('Escrito en la tableta')).toBeTruthy();
    expect((await guardadas())[0]).toMatchObject({
      bosquejo: 'Escrito en la tableta',
      titulo: 'El buen pastor',
      hora: '11:00',
      pasos: deLaTableta.map((paso) => (paso.id === 'b' ? { ...paso, hecho: true } : paso)),
    });
    // Y aquí se ven como han quedado.
    expect((await casilla('Repasarla')).props.accessibilityState.checked).toBe(true);
    expect((await casilla('Imprimirla')).props.accessibilityState.checked).toBe(false);
    expect(screen.getByText('Queda 1 paso')).toBeTruthy();
  });

  it('se corrigen, se añaden y se quitan ahí mismo', async () => {
    await ya();
    montar();
    await abrirla();
    const lineas = () => screen.getAllByLabelText(pasos.uno);
    const terminar = async (cual: number, texto: string): Promise<void> => {
      await act(async () => void fireEvent.changeText(lineas().at(cual)!, texto));
      await act(async () => void fireEvent(lineas().at(cual)!, 'blur'));
    };
    await terminar(1, 'Repasarla con Julián');
    await pulsar(pasos.anadir);
    await terminar(-1, 'Imprimirla');
    await act(async () => void fireEvent(lineas()[0]!, 'focus'));
    await pulsar('Quitar Elegir el pasaje');
    await waitFor(async () =>
      expect((await guardadas())[0]?.pasos.map(({ texto }) => texto)).toEqual([
        'Repasarla con Julián',
        'Imprimirla',
      ]),
    );
    expect(screen.getByText('Quedan 2 pasos')).toBeTruthy();
  });

  it('si no se puede guardar el paso, no parece hecho', async () => {
    await ya();
    montar();
    await abrirla();
    sinSitio();
    await marcar('Repasarla');
    expect(await screen.findByText(errores.cambio)).toBeTruthy();
    expect((await casilla('Repasarla')).props.accessibilityState.checked).toBe(false);
    await marcar('Repasarla');
    expect(await screen.findByText(pasos.lista)).toBeTruthy();
    expect(screen.queryByText(errores.cambio)).toBeNull();
  });

  it('lo escrito en un paso que no se pudo guardar no se pierde al salir sin preguntarlo', async () => {
    await ya();
    montar();
    await abrirla();
    jest
      .spyOn(sincronizacion.motor, 'registrarCambioLocal')
      .mockRejectedValue(new Error('SQLITE_FULL'));
    const linea = screen.getAllByLabelText(pasos.uno)[1]!;
    await act(async () => void fireEvent.changeText(linea, 'Repasarla con Marta'));
    await act(async () => void fireEvent(linea, 'blur'));
    expect(await screen.findByText(errores.guardar)).toBeTruthy();
    // Pedir otra desde fuera no se la lleva por delante.
    await llegar({ clave: 'nuevo' });
    expect(screen.getByDisplayValue('Repasarla con Marta')).toBeTruthy();
    await pulsar(comun.volver);
    expect(await screen.findByText(es.salida.titulo)).toBeTruthy();
    await pulsar(es.salida.seguir);

    jest.mocked(sincronizacion.motor.registrarCambioLocal).mockRestore();
    await pulsar(comun.reintentar);
    await esperarQueSeVaya(() => screen.queryByText(errores.guardar));
    await pulsar(comun.volver);
    await enLaLista();
    expect((await guardadas())[0]?.pasos[1]?.texto).toBe('Repasarla con Marta');
  });

  it('si no hay forma, se puede salir dejándola como estaba', async () => {
    await ya();
    montar();
    await abrirla();
    jest
      .spyOn(sincronizacion.motor, 'registrarCambioLocal')
      .mockRejectedValue(new Error('SQLITE_FULL'));
    const linea = screen.getAllByLabelText(pasos.uno)[1]!;
    await act(async () => void fireEvent.changeText(linea, 'Repasarla con Marta'));
    await act(async () => void fireEvent(linea, 'blur'));
    await screen.findByText(errores.guardar);
    await pulsar(comun.volver);
    await pulsar(es.salida.salir);
    expect(await screen.findByRole('button', { name: 'El buen pastor' })).toBeTruthy();
    expect((await guardadas())[0]?.pasos[1]?.texto).toBe('Repasarla');
  });

  it('tocar dos veces no abre lo mismo dos veces, ni saca dos copias', async () => {
    await ya();
    montar();
    await abrirla();
    const dosVeces = (cual: string) =>
      act(async () => {
        const uno = screen.getAllByRole('button', { name: cual }).at(-1)!;
        fireEvent.press(uno);
        fireEvent.press(uno);
      });
    await dosVeces(predicaciones.editar);
    await screen.findByLabelText(formulario.titulo);
    await pulsar(comun.cerrar);
    expect(await screen.findByText(pasos.titulo)).toBeTruthy();
    await pulsar(comun.masOpciones);
    await dosVeces(otraVez.accion);
    expect(await screen.findByText(otraVez.hecha)).toBeTruthy();
    expect(await guardadas()).toHaveLength(2);
  });

  it('sin idea ni bosquejo, lleva a escribirlos', async () => {
    await ya({ idea: '', bosquejo: '', pasajes: [], pasos: [], lugar: '' });
    montar();
    await abrirla();
    expect(boton(bosquejo.leerSolo)).toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull();
    await pulsar(bosquejo.escribir);
    await escribir(bosquejo.titulo, 'I. Las llama');
    await pulsar('Guardar');
    expect(await screen.findByText('I. Las llama')).toBeTruthy();
  });
});

describe('leer el bosquejo', () => {
  /** Unas diez páginas. */
  const LARGO = Array.from(
    { length: 120 },
    (_, i) => `Punto ${i + 1}. ${'Lo que se dice aquí ocupa un par de líneas. '.repeat(5).trim()}`,
  );

  it('varias páginas se guardan y se leen enteras, sin nada más alrededor', async () => {
    montar();
    await pulsar(predicaciones.nueva);
    await escribir(formulario.titulo, 'Larga');
    await escribir(bosquejo.titulo, LARGO.join('\n\n'));
    await pulsar('Guardar');
    await abrirla('Larga');
    expect((await guardadas())[0]?.bosquejo).toBe(LARGO.join('\n\n'));

    await pulsar(bosquejo.leerSolo);
    await esperarQueSeVaya(() => screen.queryByText(pasos.titulo));
    expect(screen.getAllByText(/^Punto/).map(({ props }) => props.children)).toEqual(LARGO);
    // Con la misma letra con la que se lee la Biblia, y se cambia desde aquí.
    await pulsar(es.biblia.letra.titulo);
    await act(
      async () => void fireEvent.press(screen.getByRole('radio', { name: 'Letra al 130 %' })),
    );
    expect(mockCambiarAjustes).toHaveBeenCalledWith({ letraAlLeer: 1.3 });
    await pulsar(comun.cerrar);
    await pulsar(comun.volver);
    expect(await screen.findByText(pasos.titulo)).toBeTruthy();
  });

  it('demasiado largo no se recorta: se dice', async () => {
    montar();
    await pulsar(predicaciones.nueva);
    await escribir(formulario.titulo, 'Larga');
    await escribir(bosquejo.titulo, 'a'.repeat(50_001));
    await pulsar('Guardar');
    expect(await screen.findByText(predicaciones.errores.bosquejoLargo)).toBeTruthy();
    expect(screen.getByLabelText(bosquejo.titulo).props.value).toHaveLength(50_001);
  });

  it('se ofrece que no se apague, y elegido ya no se vuelve a ofrecer', async () => {
    const deLaLetra = es.biblia.letra;
    await ya();
    montar();
    await abrirla();
    await pulsar(bosquejo.leerSolo);
    const interruptor = await screen.findByLabelText(deLaLetra.sinApagarse);
    expect(interruptor.props.value).toBe(false);
    expect(activateKeepAwakeAsync).not.toHaveBeenCalled();

    await act(async () => void fireEvent(interruptor, 'valueChange', true));
    expect(activateKeepAwakeAsync).toHaveBeenCalledTimes(1);
    // Sigue en su sitio mientras se lee: quitarlo movería el texto bajo el dedo.
    expect(screen.getByLabelText(deLaLetra.sinApagarse).props.value).toBe(true);

    await pulsar(comun.volver);
    expect(deactivateKeepAwake).toHaveBeenCalledTimes(1);
    await pulsar(bosquejo.leerSolo);
    await esperarQueSeVaya(() => screen.queryByText(pasos.titulo));
    expect(screen.queryByLabelText(deLaLetra.sinApagarse)).toBeNull();
    // Se cambia donde la letra.
    await pulsar(deLaLetra.titulo);
    await act(
      async () =>
        void fireEvent(screen.getByLabelText(deLaLetra.sinApagarse), 'valueChange', false),
    );
    expect(deactivateKeepAwake).toHaveBeenCalledTimes(2);
  });

  it('los pasajes se abren desde ahí', async () => {
    await ya();
    montar();
    await abrirla();
    await pulsar(bosquejo.leerSolo);
    await esperarQueSeVaya(() => screen.queryByText(pasos.titulo));
    await pulsar('Juan 10:11');
    expect(alLeer).toHaveBeenCalledTimes(1);
  });
});

describe('usarla otra vez', () => {
  it('sale una nueva sin fecha ni pasos hechos, y la de antes no cambia', async () => {
    const antes = await ya({ fecha: '2026-12-13', aviso: 60 });
    montar();
    await abrirla();
    expect(screen.getByText(predicaciones.yaLaDiste)).toBeTruthy();
    await pulsar(otraVez.accion);

    expect(await screen.findByText(otraVez.hecha)).toBeTruthy();
    expect(screen.getByText('Quedan 2 pasos')).toBeTruthy();
    const todas = await guardadas();
    expect(todas).toHaveLength(2);
    expect(todas.find(({ id }) => id === antes.id)).toEqual(antes);
    expect(todas.find(({ id }) => id !== antes.id)).toMatchObject({
      titulo: antes.titulo,
      bosquejo: antes.bosquejo,
      pasajes: antes.pasajes,
      fecha: null,
      hora: null,
      aviso: null,
    });

    // Lo que se marque en ella es suyo.
    await marcar('Repasarla');
    await screen.findByText('Queda 1 paso');
    expect((await repositorio().obtener(antes.id))?.pasos).toEqual(DOS_PASOS);
    await pulsar(comun.volver);
    await enLaLista();
    expect(screen.getAllByRole('button', { name: 'El buen pastor' })).toHaveLength(2);
  });

  it('también antes de darla, desde el menú; y si no sale, se dice', async () => {
    await ya();
    montar();
    await abrirla();
    sinSitio();
    await delMenu(otraVez.accion);
    expect(await screen.findByText(errores.cambio)).toBeTruthy();
    expect(await guardadas()).toHaveLength(1);
    await delMenu(otraVez.accion);
    expect(await screen.findByText(otraVez.hecha)).toBeTruthy();
  });
});

describe('eliminarla', () => {
  const { eliminar } = predicaciones;

  it('pregunta, y va a la papelera con lo que hubiera a medias', async () => {
    const { id } = await ya();
    montar({ clave: id, escribir: true });
    await escribir(formulario.titulo, 'A medias');
    await pasarA('background');
    await waitFor(async () =>
      expect(await sincronizacion.almacen.listarBorradores()).toHaveLength(1),
    );
    volverAEmpezar();
    await abrirla();

    await delMenu(eliminar.accion);
    expect(await screen.findByText(eliminar.pregunta)).toBeTruthy();
    await pulsar(comun.cerrar);
    expect(screen.queryByText(eliminar.pregunta)).toBeNull();
    expect(await guardadas()).toHaveLength(1);

    await delMenu(eliminar.accion);
    await pulsar(eliminar.accion);
    expect(await screen.findByText(predicaciones.vacio.titulo)).toBeTruthy();
    const [quitada] = await sincronizacion.almacen.listar('teachings', { incluirEliminados: true });
    expect(quitada?.eliminadoEn).not.toBeNull();
    expect(await sincronizacion.almacen.listarBorradores()).toEqual([]);
  });

  it('si no sale, se dice y sigue ahí', async () => {
    await ya();
    montar();
    await abrirla();
    jest
      .spyOn(sincronizacion.motor, 'registrarEliminacionLocal')
      .mockRejectedValueOnce(new Error('SQLITE_FULL'));
    await delMenu(eliminar.accion);
    await pulsar(eliminar.accion);
    expect(await screen.findByText(errores.eliminar)).toBeTruthy();
    expect(screen.queryByText(eliminar.pregunta)).toBeNull();
    expect(await guardadas()).toHaveLength(1);
  });
});

describe('desde fuera', () => {
  it('por su identificador se abre para prepararla, y al cerrar se vuelve a donde se estaba', async () => {
    const { id } = await ya();
    montar({ clave: id, regresar: true });
    expect(await screen.findByText(pasos.titulo)).toBeTruthy();
    expect(alRegresar).not.toHaveBeenCalled();
    await pulsar(comun.volver);
    expect(alRegresar).toHaveBeenCalledTimes(1);
  });

  it('una nueva, con el día que se miraba', async () => {
    montar({ clave: 'nuevo', dia: '2027-01-03', regresar: true });
    await escribir(formulario.titulo, 'La viña');
    expect(boton(`${agenda.escribir.dia}: Domingo, 3 de enero`)).toBeTruthy();
    await pulsar('Guardar');
    await waitFor(() => expect(alRegresar).toHaveBeenCalledTimes(1));
    expect((await guardadas())[0]?.fecha).toBe('2027-01-03');
  });

  it('lo que se dejó a medias sigue ahí, entero y sin guardar', async () => {
    montar({ clave: 'nuevo' });
    await escribir(formulario.titulo, 'La viña');
    await escribir(bosquejo.titulo, 'I. La vid');
    await act(
      async () =>
        void fireEvent.changeText(screen.getAllByLabelText(pasos.uno)[0]!, 'Leer Juan 15'),
    );
    await pasarA('background');
    await waitFor(async () =>
      expect(await sincronizacion.almacen.listarBorradores()).toHaveLength(1),
    );
    expect(JSON.stringify(await sincronizacion.almacen.listarBorradores())).not.toMatch(
      /viña|vid|Juan/,
    );

    volverAEmpezar({ clave: 'nuevo', escribir: true });
    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
    expect(screen.getByLabelText(formulario.titulo).props.value).toBe('La viña');
    expect(screen.getByLabelText(bosquejo.titulo).props.value).toBe('I. La vid');
    expect(await guardadas()).toEqual([]);
    await pulsar('Guardar');
    await screen.findByRole('button', { name: 'La viña' });
    expect((await guardadas())[0]?.pasos[0]?.texto).toBe('Leer Juan 15');
    expect(await sincronizacion.almacen.listarBorradores()).toEqual([]);
  });

  it('salir de un formulario con algo escrito pregunta; sin nada escrito, no', async () => {
    montar();
    await pulsar(predicaciones.nueva);
    await screen.findByLabelText(formulario.titulo);
    // Pedir un paso más, sin escribirlo, no es haber cambiado nada.
    await pulsar(pasos.anadir);
    await pulsar(comun.cerrar);
    expect(await screen.findByText(predicaciones.vacio.titulo)).toBeTruthy();
    await pulsar(predicaciones.nueva);
    await escribir(idea.titulo, 'Permanecer');
    await pulsar(comun.cerrar);
    expect(await screen.findByText(es.salida.titulo)).toBeTruthy();
    await pulsar(es.salida.salir);
    expect(await screen.findByText(predicaciones.vacio.titulo)).toBeTruthy();
  });

  it('lo que ya no existe se dice, para verlo y para escribirlo', async () => {
    montar({ clave: 'no-esta' });
    expect(await screen.findByText(notificaciones.apertura.noExiste)).toBeTruthy();
    volverAEmpezar({ clave: 'no-esta', escribir: true });
    expect(await screen.findByText(notificaciones.apertura.noExiste)).toBeTruthy();
    expect(screen.queryByLabelText(formulario.titulo)).toBeNull();
  });

  it('si se borra en otro teléfono mientras se mira, se dice', async () => {
    const { id } = await ya();
    montar({ clave: id });
    await screen.findByText(pasos.titulo);
    await act(async () => {
      await sincronizacion.motor.registrarEliminacionLocal('teachings', id);
    });
    // Aún no se sabe aquí: marcar un paso no la trae de vuelta.
    await marcar('Repasarla');
    expect(await screen.findByText(notificaciones.apertura.noExiste)).toBeTruthy();
    expect(await guardadas()).toEqual([]);
    await act(async () => void (await consultas.invalidateQueries()));
    await esperarQueSeVaya(() => screen.queryByText(pasos.titulo));
    expect(screen.getByText(notificaciones.apertura.noExiste)).toBeTruthy();
  });
});

it('en lo que sube no hay nada que se pueda leer, tampoco cuándo es ni qué falta', async () => {
  montar({ clave: 'nuevo', dia: '2027-01-10' });
  await escribir(formulario.titulo, 'La viña verdadera');
  await escribir(idea.titulo, 'Permanecer en ella');
  await escribir(bosquejo.titulo, 'Las ramas secas');
  await pulsar('Guardar');
  await abrirla('La viña verdadera');
  await marcar(pasos.porDefecto.pasaje);
  await screen.findByText('Quedan 4 pasos');
  await act(async () => void (await sincronizacion.motor.sincronizar()));

  const [fila, ...otras] = servidor.filas();
  expect(otras).toEqual([]);
  expect(fila?.tipoEntidad).toBe('teachings');
  expect(fila?.metadatos).toEqual({});
  const loQueSeVe = JSON.stringify([
    servidor.filas(),
    await sincronizacion.almacen.listar('teachings'),
  ]);
  for (const escrito of ['viña', 'Permanecer', 'ramas', 'Elegir', 'predicacion', '2027-01-10']) {
    expect(loQueSeVe).not.toContain(escrito);
  }
});

it.each([
  ['de siempre', 390, 1, 'light'],
  ['estrecho, a oscuras y con la letra al doble', 320, 2, 'dark'],
] as const)(
  'en un teléfono %s, todo tiene nombre, papel y sitio',
  async (_, ancho, letra, tema) => {
    enUnTelefono(ancho, letra, tema);
    await ya({ aviso: 60 });
    montar();
    const revisar = (): void => {
      const todos = interactivosDe(screen.UNSAFE_root);
      expect(todos.length).toBeGreaterThan(0);
      expect(sinNombre(todos)).toEqual([]);
      expect(sinRol(todos)).toEqual([]);
      expect(demasiadoPequenos(todos)).toEqual([]);
    };
    await screen.findByRole('button', { name: 'El buen pastor' });
    revisar();
    await abrirla();
    revisar();
    await delMenu(predicaciones.eliminar.accion);
    revisar();
    await pulsar(comun.cerrar);
    await pulsar(predicaciones.editar);
    await screen.findByLabelText(formulario.titulo);
    revisar();
    await pulsar(comun.cerrar);
    await pulsar(bosquejo.leerSolo);
    await esperarQueSeVaya(() => screen.queryByText(pasos.titulo));
    revisar();
    // Lo que se va a leer no se corta ni se queda pequeño.
    const parrafo = screen.getByText('II. Las guía');
    expect(parrafo.props.numberOfLines).toBeUndefined();
    expect(parrafo.props.maxFontSizeMultiplier).toBe(2);
  },
);

// Recorrido del módulo completo, con el cifrado real: pantalla → hook → caso de uso →
// repositorio → base local → motor.
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';
import { AppState, useColorScheme, useWindowDimensions, type AppStateStatus } from 'react-native';

import { crearRepositorioBorradores } from '@modules/borradores/repositories/repositorioBorradores';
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

import { claveDeParte } from '../models/clave';
import type { ContenidoPredicacion } from '../models/predicacion';
import { crearRepositorioPredicaciones } from '../repositories/repositorioPredicaciones';
import { PredicacionesContenedor } from '../screens/PredicacionesContenedor';
import { bloque } from './predicacionDePrueba';

const mockAjustes = AJUSTES_POR_DEFECTO;
const mockCambiarAjustes = jest.fn();
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => ({ data: mockAjustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
  useSoloConWifi: () => false,
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: mockCambiarAjustes }),
}));

jest.mock('@shared/services/supabase/rest', () =>
  jest.requireActual('@modules/biblia/__tests__/servidorDeBiblias'),
);
jest.mock('react-native/Libraries/Utilities/useWindowDimensions');
jest.mock('react-native/Libraries/Utilities/useColorScheme');
const enUnTelefono = (width: number, fontScale: number, tema: 'light' | 'dark'): void => {
  jest.mocked(useWindowDimensions).mockReturnValue({ width, height: 844, scale: 2, fontScale });
  jest.mocked(useColorScheme).mockReturnValue(tema);
};

const { predicaciones, agenda, recordatorio, comun, errores, borradores, notificaciones } = es;
const { pasos, empezar, formulario, otraVez, grupos, camino, datos, serie, paradas } =
  predicaciones;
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
const enLaLista = () => screen.findByRole('header', { name: predicaciones.titulo });
/** El camino de una, en el que está todo lo suyo. */
const enElCamino = () => screen.findByText(camino.ademas);
/** La que toca está arriba, en su tarjeta; las demás, en su grupo. */
const deLaLista = (titulo: string): RegExp =>
  new RegExp(`^(${predicaciones.lista.seguir}: )?${titulo}$`);
const abrirla = async (titulo = 'El buen pastor'): Promise<void> => {
  await pulsar(deLaLista(titulo));
  await enElCamino();
};
/** Se guarda solo: se espera a que lo esté. */
const loGuardado = async (id?: string) => {
  const todas = await guardadas();
  return id === undefined ? todas[0] : todas.find((una) => una.id === id);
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
  it('sin ninguna, invita a preparar la primera, y no hay otro «+»', async () => {
    montar();
    expect(await screen.findByText(predicaciones.vacio.titulo)).toBeTruthy();
    expect(boton(predicaciones.buscar)).toBeNull();
    expect(screen.getAllByRole('button', { name: predicaciones.nueva })).toHaveLength(1);
    await pulsar(predicaciones.nueva);
    expect(await screen.findByLabelText(empezar.campo)).toBeTruthy();
  });

  it('arriba, la que toca: cuándo es, en cuántos días y por dónde se va', async () => {
    await ya();
    await ya({ titulo: 'La viña', fecha: '2027-02-07', hora: null });
    await ya({ titulo: 'Una idea', fecha: null, hora: null, pasos: [] });
    await ya({ titulo: 'La siembra', clase: 'ensenanza', fecha: '2026-12-13' });
    montar();

    const primera = await screen.findByRole('button', {
      name: `${predicaciones.lista.seguir}: El buen pastor`,
    });
    expect(primera.props.accessibilityHint).toBe(
      'Domingo, 10 de enero, 11:00\nDentro de 12 días\nPor aquí vas: El bosquejo',
    );
    // Está una vez, y no dos.
    expect(screen.getAllByText('El buen pastor')).toHaveLength(1);
    expect(boton('La viña')?.props.accessibilityHint).toBe(
      'Domingo, 7 de febrero · Salón de arriba',
    );
    expect(boton('Una idea')?.props.accessibilityHint).toBe('Salón de arriba');
    expect(boton('La siembra')?.props.accessibilityHint).toBe(
      'Domingo, 13 de diciembre, 11:00 · Salón de arriba',
    );
    expect(screen.getAllByRole('header').map(({ props }) => props.children)).toEqual([
      predicaciones.titulo,
      grupos.vienen,
      grupos.sinFecha,
      grupos.yaDadas,
    ]);
    // Ni barras, ni cuentas de lo que falta.
    expect(screen.queryByRole('progressbar')).toBeNull();
    // Preparar otra está en el «+» de la barra, y solo ahí.
    expect(boton(predicaciones.nueva)).toBeNull();

    await pulsar(predicaciones.buscar);
    expect(alBuscar).toHaveBeenCalled();
  });

  it('sin ninguna con fecha, arriba va la última en la que se escribió', async () => {
    await ya({ titulo: 'Una idea', fecha: null, hora: null });
    jest.setSystemTime(new Date('2026-12-29T15:05:00.000Z'));
    await ya({ titulo: 'Otra idea', fecha: null, hora: null });
    montar();
    expect(
      (await screen.findByRole('button', { name: `${predicaciones.lista.seguir}: Otra idea` }))
        .props.accessibilityHint,
    ).toMatch(new RegExp(`^${predicaciones.lista.sinFecha}`));
    expect(boton('Una idea')).toBeTruthy();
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
    await screen.findByRole('button', { name: deLaLista('Todo el día') });
    expect(boton('El buen pastor')?.props.accessibilityHint).toMatch(/^Hoy, 11:00/);
    expect(screen.queryByText(grupos.yaDadas)).toBeNull();

    jest.setSystemTime(new Date('2026-12-29T16:01:00.000Z'));
    await pasarA('active');
    expect(screen.getByText(grupos.yaDadas)).toBeTruthy();
    expect(boton(deLaLista('Todo el día'))?.props.accessibilityHint).toMatch(/^Hoy\n/);

    // Y a medianoche, la que no tenía hora.
    jest.setSystemTime(new Date('2026-12-30T05:00:00.000Z'));
    await pasarA('active');
    expect(boton(new RegExp(`^${predicaciones.lista.seguir}`))).toBeNull();
    expect(boton('Todo el día')).toBeTruthy();
  });

  it('lo que no se puede abrir se dice, no se toca, y lo demás se ve', async () => {
    await ya();
    const { id } = await ya({ titulo: 'La viña' });
    const rota = await sincronizacion.almacen.obtener('teachings', id);
    const sobre = { ...rota!.sobre, encryptedPayload: 'AAAA' };
    await sincronizacion.almacen.guardar({ ...rota!, sobre });
    montar();
    expect(await screen.findByRole('button', { name: deLaLista('El buen pastor') })).toBeTruthy();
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
    expect(await screen.findByRole('button', { name: deLaLista('El buen pastor') })).toBeTruthy();
  });

  it('al volver de tus ilustraciones, el bosquejo sigue abierto por donde se iba', async () => {
    await ya({
      bloques: [
        bloque('a', { titulo: 'Las llama', texto: 'No llama al rebaño.' }),
        bloque('b', { clase: 'ilustracion', texto: '' }),
      ],
    });
    montar();
    await abrirla();
    await pulsar(new RegExp(`^${paradas.bosquejo.nombre}\\.`));
    await pulsar(/^Abrir: Ilustración/);
    expect(await screen.findByLabelText('Texto: Ilustración')).toBeTruthy();
    await pulsar(predicaciones.porBloques.traerUnaMia);
    await pulsar(predicaciones.ilustraciones.irAEllas);
    await screen.findByRole('header', { name: predicaciones.ilustraciones.titulo });
    await pulsar(comun.volver);
    expect(await screen.findByLabelText('Texto: Ilustración')).toBeTruthy();
    expect(screen.queryByDisplayValue('No llama al rebaño.')).toBeNull();
  });

  it('las ilustraciones sueltas están a un toque', async () => {
    montar();
    await pulsar(predicaciones.ilustraciones.titulo);
    expect(
      await screen.findByRole('header', { name: predicaciones.ilustraciones.titulo }),
    ).toBeTruthy();
    await pulsar(comun.volver);
    await enLaLista();
  });
});

describe('las series', () => {
  it('se ven en orden, y otra nace con lo que comparten', async () => {
    await ya({ titulo: 'La segunda', serie: 'Las parábolas', minutos: 25 });
    await ya({ titulo: 'La primera', serie: 'Las parábolas', fecha: '2026-12-13' });
    montar();
    await pulsar('Las parábolas');
    expect(await screen.findByText(serie.cuantas_other.replace('{{count}}', '2'))).toBeTruthy();
    expect(
      screen
        .getAllByRole('button', { name: /^La (primera|segunda)$/ })
        .map(({ props }) => props.accessibilityLabel),
    ).toEqual(['La primera', 'La segunda']);

    await pulsar(serie.otra);
    await escribir(empezar.campo, 'La semilla');
    expect(boton(`${datos.duracion}: 25 min`)).toBeTruthy();
    await pulsar(empezar.accion);
    await enElCamino();
    expect((await guardadas()).find(({ titulo }) => titulo === 'La semilla')).toMatchObject({
      serie: 'Las parábolas',
      minutos: 25,
      fecha: null,
    });
    // De su camino se va a la serie, y al volver se está en él.
    await pulsar(serie.deCual.replace('{{serie}}', 'Las parábolas'));
    expect(await screen.findByRole('button', { name: 'La semilla' })).toBeTruthy();
    await pulsar(comun.volver);
    await enElCamino();
    await pulsar(comun.volver);
    // Y de ahí, a la serie de la que se venía.
    expect(await screen.findByRole('button', { name: serie.otra })).toBeTruthy();
  });

  it('empezar otra se puede sacar de la serie antes de guardarla', async () => {
    await ya({ serie: 'Las parábolas' });
    montar();
    await pulsar('Las parábolas');
    await pulsar(serie.otra);
    await pulsar(serie.quitarla.replace('{{serie}}', 'Las parábolas'));
    await escribir(empezar.campo, 'La semilla');
    await pulsar(empezar.accion);
    await enElCamino();
    expect((await guardadas()).find(({ titulo }) => titulo === 'La semilla')?.serie).toBe('');
  });
});

describe('empezar', () => {
  it('con un pasaje basta: se llama como él, lo lleva puesto y se entra a prepararla', async () => {
    montar();
    await pulsar(predicaciones.nueva);
    await pulsar(empezar.accion);
    expect(await screen.findByText(predicaciones.errores.sinTema)).toBeTruthy();
    await escribir(empezar.campo, 'juan 10');
    expect(screen.getByText('Se llamará «Sobre Juan 10».')).toBeTruthy();
    await pulsar(empezar.accion);

    expect(await screen.findByRole('header', { name: 'Sobre Juan 10' })).toBeTruthy();
    expect(boton(new RegExp(`^${paradas.pasaje.nombre}\\. Juan 10`))).toBeTruthy();
    // Con el pasaje puesto, lo siguiente es mirarlo despacio.
    expect(boton(paradas.estudio.seguir)).toBeTruthy();
    const guardada = await loGuardado();
    expect(guardada).toMatchObject({
      titulo: 'Sobre Juan 10',
      clase: 'predicacion',
      fecha: null,
      hora: null,
      aviso: null,
      pasajes: [{ libro: 'JHN', capitulo: 10 }],
    });
    expect(guardada?.pasos.map(({ texto, hecho }) => [texto, hecho])).toEqual(
      Object.values(pasos.porDefecto).map((texto) => [texto, texto === pasos.porDefecto.pasaje]),
    );
    expect(telefono.telefono.preguntas).toBe(0);
    // Al volver se está en la lista, y no otra vez en «¿De qué vas a hablar?».
    await pulsar(comun.volver);
    await enLaLista();
  });

  it('en inglés, todo se guarda en inglés', async () => {
    await usarIdioma('en');
    montar();
    await pulsar('Prepare a new one');
    await escribir('A passage or a topic', 'John 10');
    await pulsar('Start');
    await screen.findByRole('header', { name: 'On John 10' });
    expect((await loGuardado())?.pasos[1]?.texto).toBe('Study it');
  });

  it('si puede ser de varios libros, se elige cuál', async () => {
    montar();
    await pulsar(predicaciones.nueva);
    await escribir(empezar.campo, 'Ju 3');
    await pulsar('Juan 3');
    expect(screen.getByLabelText(empezar.campo).props.value).toBe('Juan 3');
  });

  it('con título, día, hora, aviso, lugar y minutos', async () => {
    montar();
    await pulsar(predicaciones.nueva);
    await escribir(empezar.campo, 'Juan 15:5');
    await pulsar(empezar.otroTitulo);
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
    await pulsar(`${datos.duracion}: ${datos.sinDuracion}`);
    await pulsar('30 min');
    expect(telefono.telefono.preguntas).toBe(0);
    await pulsar(empezar.accion);

    expect(await screen.findByRole('header', { name: 'La viña' })).toBeTruthy();
    expect(screen.getByText('Domingo, 10 de enero, 19:30 · Patio · 30 min')).toBeTruthy();
    // El permiso, después de guardar.
    expect(telefono.telefono.preguntas).toBe(1);
    expect(await loGuardado()).toMatchObject({
      titulo: 'La viña',
      clase: 'ensenanza',
      fecha: '2027-01-10',
      hora: '19:30',
      aviso: 60,
      lugar: 'Patio',
      minutos: 30,
      pasajes: [{ libro: 'JHN', capitulo: 15, versiculoInicio: 5 }],
    });
    // Una clase no se predica.
    expect(boton(predicaciones.pulpito.darla.ensenanza)).toBeTruthy();
  });

  it('una hora que no se entiende se dice, y no se pierde nada', async () => {
    montar({ clave: 'nuevo', dia: '2027-01-10' });
    await escribir(empezar.campo, 'La viña');
    await pulsar(`${agenda.escribir.hora}: ${agenda.sinHora}`);
    await escribir(agenda.escribir.empieza, '99');
    await pulsar(empezar.accion);
    expect(await screen.findByText(agenda.errores.hora)).toBeTruthy();
    expect(await guardadas()).toEqual([]);
    await escribir(agenda.escribir.empieza, '9');
    await pulsar(empezar.accion);
    await enElCamino();
    expect((await loGuardado())?.hora).toBe('09:00');
  });

  it('«Apuntar solo la idea»: se escribe, se guarda y se vuelve a lo de antes', async () => {
    montar({ clave: 'nuevo', regresar: true });
    await screen.findByLabelText(empezar.campo);
    await pulsar(empezar.soloLaIdea);
    await escribir(empezar.queSeTeOcurre, 'El que llama a la puerta\nno la tira');
    expect(boton(new RegExp(`^${agenda.escribir.dia}`))).toBeNull();
    await pulsar('Guardar');
    await waitFor(() => expect(alRegresar).toHaveBeenCalledTimes(1));
    expect(await loGuardado()).toMatchObject({
      titulo: 'El que llama a la puerta',
      idea: 'El que llama a la puerta\nno la tira',
      fecha: null,
    });
  });

  it('si no se puede guardar, se dice, lo escrito sigue y a la segunda sale', async () => {
    montar();
    await pulsar(predicaciones.nueva);
    await escribir(empezar.campo, 'La viña');
    sinSitio();
    await pulsar(empezar.accion);
    expect(await screen.findByText(errores.guardar)).toBeTruthy();
    expect(screen.getByLabelText(empezar.campo).props.value).toBe('La viña');
    expect(await guardadas()).toEqual([]);
    await pulsar(empezar.accion);
    await enElCamino();
    expect(await guardadas()).toHaveLength(1);
  });

  it('sin conexión se guarda igual, y sube cuando vuelve', async () => {
    servidor.desconectar();
    montar();
    await pulsar(predicaciones.nueva);
    await escribir(empezar.campo, 'La viña');
    await pulsar(empezar.accion);
    await enElCamino();
    expect(servidor.filas()).toEqual([]);
    servidor.conectar();
    await act(async () => void (await sincronizacion.motor.sincronizar()));
    expect(servidor.filas()).toHaveLength(1);
  });

  it('salir con algo escrito pregunta; sin nada escrito, no', async () => {
    montar();
    await pulsar(predicaciones.nueva);
    await screen.findByLabelText(empezar.campo);
    // Pasar de una forma de apuntarla a la otra no es haber escrito nada.
    await pulsar(empezar.soloLaIdea);
    await pulsar(comun.cerrar);
    expect(await screen.findByText(predicaciones.vacio.texto)).toBeTruthy();
    await pulsar(predicaciones.nueva);
    await escribir(empezar.campo, 'Permanecer');
    await pulsar(comun.cerrar);
    expect(await screen.findByText(es.salida.titulo)).toBeTruthy();
    await pulsar(es.salida.salir);
    expect(await screen.findByText(predicaciones.vacio.texto)).toBeTruthy();
    expect(await guardadas()).toEqual([]);
  });

  it('lo que se dejó a medias sigue ahí, entero, cifrado y sin guardar', async () => {
    montar({ clave: 'nuevo' });
    await escribir(empezar.campo, 'La viña');
    await pasarA('background');
    await waitFor(async () =>
      expect(await sincronizacion.almacen.listarBorradores()).toHaveLength(1),
    );
    expect(JSON.stringify(await sincronizacion.almacen.listarBorradores())).not.toMatch(/viña/);

    volverAEmpezar({ clave: 'nuevo', escribir: true });
    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
    expect(screen.getByLabelText(empezar.campo).props.value).toBe('La viña');
    expect(await guardadas()).toEqual([]);
    await pulsar(empezar.accion);
    await enElCamino();
    expect((await loGuardado())?.titulo).toBe('La viña');
    expect(await sincronizacion.almacen.listarBorradores()).toEqual([]);
  });
});

describe('el formulario de antes, a medias', () => {
  /** Como lo guardaba la versión anterior, con todos sus campos. */
  const DE_ANTES = {
    titulo: 'La viña',
    clase: 'ensenanza',
    fecha: '2027-01-10',
    hora: '19:3',
    aviso: null,
    lugar: 'Patio',
    pasajes: [{ libro: 'JHN', capitulo: 15, versiculoInicio: 5, versiculoFin: null }],
    pasaje: '',
    idea: 'Permanecer',
    bosquejo: 'I. La vid',
    pasos: [{ id: 'x', texto: 'Leer Juan 15', hecho: true }],
  };
  const dejar = <V,>(clave: string, contenido: { readonly partida: V; readonly valores: V }) =>
    crearRepositorioBorradores({
      almacen: sincronizacion.almacen,
      usuarioId: USUARIO,
      claveDeDominio,
      claveHash: () => clavesDerivadas().claveHash,
    }).guardar({ tipo: 'teachings', clave }, contenido);

  it('de una nueva: se sigue por donde iba, y se guarda todo', async () => {
    const partida = { ...DE_ANTES, titulo: '', lugar: '', idea: '', bosquejo: '', pasajes: [] };
    await dejar('nuevo', { partida, valores: { ...DE_ANTES, hora: '19:30' } });
    montar({ clave: 'nuevo', escribir: true });
    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
    // Lo que ya no tiene campo aquí se enseña.
    expect(screen.getByText('Permanecer')).toBeTruthy();
    expect(screen.getByText('I. La vid')).toBeTruthy();
    await pulsar(empezar.accion);
    await enElCamino();
    expect(await loGuardado()).toMatchObject({
      titulo: 'La viña',
      clase: 'ensenanza',
      fecha: '2027-01-10',
      hora: '19:30',
      lugar: 'Patio',
      pasajes: [{ libro: 'JHN', capitulo: 15, versiculoInicio: 5 }],
      idea: 'Permanecer',
      bosquejo: 'I. La vid',
      pasos: [{ texto: 'Leer Juan 15', hecho: true }],
    });
  });

  it('de una que ya estaba: lo que se cambió pasa al taller, y se dice', async () => {
    const { id } = await ya();
    const antes = (await loGuardado(id))!;
    const { titulo, clase, aviso, lugar, pasajes, idea, bosquejo } = antes;
    const partida = {
      ...{ titulo, clase, aviso, lugar, pasajes, idea, bosquejo },
      fecha: antes.fecha ?? '',
      hora: antes.hora ?? '',
      pasos: antes.pasos,
      pasaje: '',
    };
    await dejar(id, { partida, valores: { ...partida, idea: 'Otra idea, sin guardar' } });
    montar({ clave: id });
    expect(await screen.findByText(predicaciones.taller.recuperado)).toBeTruthy();
    await waitFor(async () => expect((await loGuardado(id))?.idea).toBe('Otra idea, sin guardar'));
    expect((await loGuardado(id))?.titulo).toBe('El buen pastor');
    expect(await sincronizacion.almacen.listarBorradores()).toEqual([]);
  });
});

describe('el camino', () => {
  it('arriba, cuándo es y dónde; en cada parada, lo que ya hay', async () => {
    await ya({ minutos: 30 });
    montar();
    await abrirla();
    expect(screen.getByText('Domingo, 10 de enero, 11:00 · Salón de arriba · 30 min')).toBeTruthy();
    expect(boton(`${paradas.pasaje.nombre}. Juan 10:11`)).toBeTruthy();
    expect(boton(`${paradas.idea.nombre}. Conoce a cada una por su nombre`)).toBeTruthy();
    expect(boton(`${paradas.estudio.nombre}. ${paradas.estudio.ayuda}`)).toBeTruthy();
    expect(boton(new RegExp(`^${paradas.bosquejo.nombre}\\. .*Las llama`))).toBeTruthy();
    // Una sola parada propuesta, y ninguna cuenta de lo que falta.
    expect(boton(paradas.bosquejo.seguir)).toBeTruthy();
    expect(boton(paradas.estudio.seguir)).toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(boton(pasos.tuyos)?.props.accessibilityHint).toBe('Lo siguiente: Repasarla');
  });

  it('se entra por cualquiera, y al volver se está en el camino', async () => {
    await ya();
    montar();
    await abrirla();
    for (const parada of ['idea', 'estudio', 'bosquejo', 'ensayo', 'pasaje'] as const) {
      await pulsar(new RegExp(`^${paradas[parada].nombre}\\.`));
      expect(await screen.findByRole('header', { name: paradas[parada].nombre })).toBeTruthy();
      await pulsar(comun.volver);
      await enElCamino();
    }
  });

  it('de una parada se pasa a la siguiente sin acumular pantallas detrás', async () => {
    await ya();
    montar();
    await abrirla();
    await pulsar(new RegExp(`^${paradas.pasaje.nombre}\\.`));
    await pulsar(paradas.estudio.seguir);
    await screen.findByRole('header', { name: paradas.estudio.nombre });
    await pulsar(paradas.idea.seguir);
    await screen.findByRole('header', { name: paradas.idea.nombre });
    await pulsar(comun.volver);
    await enElCamino();
  });

  it('el día que toca, lo primero es darla', async () => {
    await ya({ fecha: '2026-12-29', hora: null });
    montar();
    await abrirla();
    expect(
      screen.getAllByRole('button', { name: predicaciones.pulpito.darla.predicacion })[0]?.props
        .accessibilityHint,
    ).toBe(camino.esHoy);
    expect(boton(paradas.bosquejo.seguir)).toBeNull();
  });

  it('la que ya se dio pregunta cómo fue, sin más', async () => {
    await ya({ fecha: '2026-12-27' });
    montar();
    await abrirla();
    expect(boton(camino.comoFue)).toBeTruthy();
    expect(boton(/^Seguir/)).toBeNull();
    await pulsar(camino.comoFue);
    await esperarQueSeVaya(() => screen.queryByText(camino.ademas));
    await pulsar(comun.volver);
    await enElCamino();
  });

  it('al Memorial va lo de esa vez, y lo que hubiera allí a medias no se pisa', async () => {
    const contada = { comoFue: 'Una mujer se quedó a hablar.', cambiaria: '', minutos: 24 };
    const vez = { id: 'v1', fecha: '2026-12-27', lugar: '', ...contada };
    await ya({ fecha: '2026-12-27', veces: [vez, { ...vez, id: 'v2', comoFue: 'Otra tarde.' }] });
    const borradoresDeAqui = crearRepositorioBorradores({
      almacen: sincronizacion.almacen,
      usuarioId: USUARIO,
      claveDeDominio,
      claveHash: () => clavesDerivadas().claveHash,
    });
    const aMedias = { titulo: 'Otro recuerdo', relato: 'A medias' };
    await borradoresDeAqui.guardar(
      { tipo: 'memorials', clave: 'nuevo' },
      { partida: aMedias, valores: aMedias },
    );
    montar();
    await abrirla();
    await pulsar(camino.veces_other.replace('{{count}}', '2'));
    await pulsar(/^Domingo.*Una mujer|Una mujer se quedó/);
    await pulsar(predicaciones.despues.memorial);
    expect(await screen.findByDisplayValue('El buen pastor')).toBeTruthy();
    expect(screen.getByDisplayValue(contada.comoFue)).toBeTruthy();
    expect(screen.queryByDisplayValue('Otro recuerdo')).toBeNull();

    // Al cerrarlo se está en la misma vez, y el que estaba a medias sigue estándolo.
    await pulsar(comun.cerrar);
    expect(await screen.findByDisplayValue(contada.comoFue)).toBeTruthy();
    expect(await borradoresDeAqui.listar()).toEqual([{ tipo: 'memorials', clave: 'nuevo' }]);
  });

  it('la que se dio sin tener fecha ya está dada, y lo que se ofrece es usarla otra vez', async () => {
    const vez = {
      id: 'v1',
      fecha: '2026-12-27',
      lugar: '',
      minutos: 24,
      comoFue: '',
      cambiaria: 'Menos introducción.',
    };
    await ya({ fecha: null, hora: null, veces: [vez] });
    montar();
    await enLaLista();
    expect(screen.getByText(grupos.yaDadas)).toBeTruthy();
    expect(boton(new RegExp(`^${predicaciones.lista.seguir}`))).toBeNull();
    await abrirla();
    expect(screen.getByText(/^Domingo, 27 de diciembre/)).toBeTruthy();
    expect(boton(camino.veces_one.replace('{{count}}', '1'))).toBeTruthy();
    expect(boton(otraVez.accion)).toBeTruthy();
    expect(boton(/^Seguir/)).toBeNull();

    expect(screen.queryByText(camino.ultimaVez.titulo)).toBeNull();

    // La que se saca es otra, todavía por dar, y al volver de una parada ya no es nueva.
    await pulsar(otraVez.accion);
    expect(await screen.findByText(otraVez.hecha)).toBeTruthy();
    expect(screen.getByText(/^Domingo, 27 de diciembre · Duró 24 min/)).toBeTruthy();
    expect(screen.getByText('Menos introducción.')).toBeTruthy();
    expect(boton(paradas.bosquejo.seguir)).toBeTruthy();
    await pulsar(new RegExp(`^${paradas.idea.nombre}\\.`));
    await screen.findByRole('header', { name: paradas.idea.nombre });
    await pulsar(comun.volver);
    await enElCamino();
    expect(screen.queryByText(otraVez.hecha)).toBeNull();

    // Y en el bosquejo está plegado, a mano mientras se rehace.
    await pulsar(new RegExp(`^${paradas.bosquejo.nombre}\\.`));
    expect(screen.queryByText('Menos introducción.')).toBeNull();
    await pulsar(camino.ultimaVez.plegada);
    expect(await screen.findByText('Menos introducción.')).toBeTruthy();
  });

  it('si algo no se pudo guardar se dice antes de darla, y desde ahí se abre', async () => {
    const { id } = await ya();
    const partida = { idea: 'Conoce a cada una por su nombre' };
    await crearRepositorioBorradores({
      almacen: sincronizacion.almacen,
      usuarioId: USUARIO,
      claveDeDominio,
      claveHash: () => clavesDerivadas().claveHash,
    }).guardar(
      { tipo: 'teachings', clave: claveDeParte(id, 'idea') },
      { partida, valores: { idea: 'La que no se guardó' } },
    );
    montar();
    await abrirla();
    expect(await screen.findByText(camino.sinGuardar)).toBeTruthy();
    await pulsar(predicaciones.pulpito.darla.predicacion);
    expect(await screen.findByText(predicaciones.pulpito.antes.sinGuardar)).toBeTruthy();
    await pulsar(comun.volver);

    await pulsar(camino.verSinGuardar);
    expect(await screen.findByDisplayValue('La que no se guardó')).toBeTruthy();
    await waitFor(async () => expect((await loGuardado(id))?.idea).toBe('La que no se guardó'));
    await pulsar(comun.volver);
    await enElCamino();
    await esperarQueSeVaya(() => screen.queryByText(camino.sinGuardar));
  });

  it('todavía sin nada, se dice qué habrá y no se ofrece darla', async () => {
    await ya({ idea: '', bosquejo: '', pasajes: [], pasos: [], lugar: '' });
    montar();
    await abrirla();
    expect(boton(predicaciones.pasaje.elegir)).toBeTruthy();
    expect(screen.getByText(camino.pulpitoVacio)).toBeTruthy();
    expect(boton(predicaciones.pulpito.darla.predicacion)).toBeNull();
    expect(boton(pasos.tuyos)?.props.accessibilityHint).toBe(pasos.ayuda);
  });

  it('tocar dos veces no saca dos copias', async () => {
    await ya();
    montar();
    await abrirla();
    await pulsar(comun.masOpciones);
    await act(async () => {
      const uno = screen.getAllByRole('button', { name: otraVez.accion }).at(-1)!;
      fireEvent.press(uno);
      fireEvent.press(uno);
    });
    expect(await screen.findByText(otraVez.hecha)).toBeTruthy();
    expect(await guardadas()).toHaveLength(2);
  });
});

describe('leerla seguida', () => {
  it('se ofrece en el «…», y los pasajes se abren desde ahí', async () => {
    await ya();
    montar();
    await abrirla();
    await delMenu(predicaciones.bosquejo.leerSeguido);
    await esperarQueSeVaya(() => screen.queryByText(camino.ademas));
    expect(screen.getByText('II. Las guía')).toBeTruthy();
    // Con la misma letra con la que se lee la Biblia, y se cambia desde aquí.
    await pulsar(es.biblia.letra.titulo);
    await act(
      async () => void fireEvent.press(screen.getByRole('radio', { name: 'Letra al 130 %' })),
    );
    expect(mockCambiarAjustes).toHaveBeenCalledWith({ letraAlLeer: 1.3 });
    await pulsar(comun.cerrar);
    await pulsar('Juan 10:11');
    expect(alLeer).toHaveBeenCalledWith(expect.objectContaining({ libro: 'JHN', capitulo: 10 }));
    await pulsar(comun.volver);
    await enElCamino();
  });
});

describe('título, día y lugar', () => {
  it('se cambia lo que se toca, se guarda solo, y lo demás sigue igual', async () => {
    const antes = await ya();
    montar();
    await abrirla();
    await pulsar(datos.titulo);
    await escribir(formulario.titulo, 'Un buen pastor');
    await pulsar(comun.volver);
    expect(await screen.findByRole('header', { name: 'Un buen pastor' })).toBeTruthy();
    const { actualizadoEn: _, ...ahora } = (await loGuardado())!;
    const { actualizadoEn: __, ...deAntes } = antes;
    expect(ahora).toEqual({ ...deAntes, titulo: 'Un buen pastor' });
  });

  it('una hora se teclea letra a letra, y a medias no deja salir sin decirlo', async () => {
    await ya({ hora: null });
    montar();
    await abrirla();
    await pulsar(datos.titulo);
    await pulsar(`${agenda.escribir.hora}: ${agenda.sinHora}`);
    const caja = () => screen.getByLabelText(agenda.escribir.empieza);
    for (const escrito of ['1', '19', '19:', '19:3', '19:30']) {
      await escribir(agenda.escribir.empieza, escrito);
      expect(caja().props.value).toBe(escrito);
    }
    await escribir(agenda.escribir.empieza, '99');
    await pulsar(comun.volver);
    expect(await screen.findByText(agenda.errores.hora)).toBeTruthy();
    // Ni se ofrece repetir lo que no puede salir.
    expect(boton(comun.reintentar)).toBeNull();
    await escribir(agenda.escribir.empieza, '19:30');
    await pulsar(comun.volver);
    await enElCamino();
    expect((await loGuardado())?.hora).toBe('19:30');
  });

  it('quitar el día quita la hora y el aviso', async () => {
    await ya({ aviso: 60 });
    montar();
    await abrirla();
    await pulsar(datos.titulo);
    await pulsar(`${agenda.escribir.dia}: Domingo, 10 de enero`);
    await pulsar(formulario.quitarDia);
    expect(boton(new RegExp(`^${agenda.escribir.hora}`))).toBeNull();
    await pulsar(comun.volver);
    await enElCamino();
    expect(await loGuardado()).toMatchObject({ fecha: null, hora: null, aviso: null });
  });

  it('el permiso para avisar se pide al salir, y no antes', async () => {
    await ya();
    montar();
    await abrirla();
    await pulsar(datos.titulo);
    await pulsar(`${agenda.escribir.aviso}: ${agenda.escribir.sinAviso}`);
    await pulsar('1 hora antes');
    expect(telefono.telefono.preguntas).toBe(0);
    await pulsar(comun.volver);
    await enElCamino();
    expect(telefono.telefono.preguntas).toBe(1);
    expect((await loGuardado())?.aviso).toBe(60);
  });

  it('ponerla en una serie que ya hay es un toque', async () => {
    await ya({ titulo: 'Otra', serie: 'Las parábolas' });
    const { id } = await ya();
    montar({ clave: id });
    await enElCamino();
    await pulsar(datos.titulo);
    await pulsar(serie.ponerla.replace('{{serie}}', 'Las parábolas'));
    await pulsar(comun.volver);
    await enElCamino();
    expect((await loGuardado(id))?.serie).toBe('Las parábolas');
    expect(boton(serie.deCual.replace('{{serie}}', 'Las parábolas'))).toBeTruthy();
  });

  it('sin título no se guarda: se dice, y se puede salir dejándola como estaba', async () => {
    await ya();
    montar();
    await abrirla();
    await pulsar(datos.titulo);
    await escribir(formulario.titulo, '  ');
    await pulsar(comun.volver);
    expect(await screen.findByText(predicaciones.errores.sinTitulo)).toBeTruthy();
    await pulsar(comun.volver);
    await pulsar(es.salida.salir);
    await enElCamino();
    expect((await loGuardado())?.titulo).toBe('El buen pastor');
  });
});

describe('usarla otra vez', () => {
  it('sale una nueva sin fecha ni pasos hechos, y la de antes no cambia', async () => {
    const antes = await ya({ fecha: '2026-12-13', aviso: 60 });
    montar();
    await abrirla();
    await pulsar(otraVez.accion);

    expect(await screen.findByText(otraVez.hecha)).toBeTruthy();
    const todas = await guardadas();
    expect(todas).toHaveLength(2);
    expect(todas.find(({ id }) => id === antes.id)).toEqual(antes);
    const nueva = todas.find(({ id }) => id !== antes.id)!;
    expect(nueva).toMatchObject({
      titulo: antes.titulo,
      bosquejo: antes.bosquejo,
      pasajes: antes.pasajes,
      fecha: null,
      hora: null,
      aviso: null,
      // Con su historia: cuándo y dónde se dio.
      veces: [{ fecha: '2026-12-13', lugar: 'Salón de arriba' }],
    });
    expect(nueva.pasos.some(({ hecho }) => hecho)).toBe(false);
    await pulsar(comun.volver);
    await enLaLista();
    expect(screen.getAllByRole('button', { name: deLaLista('El buen pastor') })).toHaveLength(2);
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

  it('pregunta, y va a la papelera', async () => {
    await ya();
    montar();
    await abrirla();
    await delMenu(eliminar.accion);
    expect(await screen.findByText(eliminar.pregunta)).toBeTruthy();
    await pulsar(comun.cerrar);
    expect(screen.queryByText(eliminar.pregunta)).toBeNull();
    expect(await guardadas()).toHaveLength(1);

    await delMenu(eliminar.accion);
    await pulsar(eliminar.accion);
    expect(await screen.findByText(predicaciones.vacio.texto)).toBeTruthy();
    const [quitada] = await sincronizacion.almacen.listar('teachings', { incluirEliminados: true });
    expect(quitada?.eliminadoEn).not.toBeNull();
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
  it('por su identificador se abre su camino, y al cerrar se vuelve a donde se estaba', async () => {
    const { id } = await ya();
    montar({ clave: id, regresar: true });
    await enElCamino();
    expect(alRegresar).not.toHaveBeenCalled();
    await pulsar(comun.volver);
    expect(alRegresar).toHaveBeenCalledTimes(1);
  });

  it('una nueva, con el día que se miraba; al acabar de prepararla se vuelve allí', async () => {
    montar({ clave: 'nuevo', dia: '2027-01-03', regresar: true });
    await escribir(empezar.campo, 'La viña');
    expect(boton(`${agenda.escribir.dia}: Domingo, 3 de enero`)).toBeTruthy();
    await pulsar(empezar.accion);
    await enElCamino();
    expect((await loGuardado())?.fecha).toBe('2027-01-03');
    expect(alRegresar).not.toHaveBeenCalled();
    await pulsar(comun.volver);
    expect(alRegresar).toHaveBeenCalledTimes(1);
  });

  it('si se está escribiendo otra, se abre al dejarla', async () => {
    const { id } = await ya();
    montar();
    await llegar({ clave: 'nuevo' });
    await escribir(empezar.campo, 'Permanecer');
    await llegar({ clave: id });
    expect(screen.getByLabelText(empezar.campo).props.value).toBe('Permanecer');
    await pulsar(comun.cerrar);
    await pulsar(es.salida.salir);
    await enElCamino();
  });

  it('lo que ya no existe se dice', async () => {
    montar({ clave: 'no-esta' });
    expect(await screen.findByText(notificaciones.apertura.noExiste)).toBeTruthy();
    volverAEmpezar({ clave: 'no-esta', escribir: true });
    expect(await screen.findByText(notificaciones.apertura.noExiste)).toBeTruthy();
  });

  it('si se borra en otro teléfono mientras se mira, se dice', async () => {
    const { id } = await ya();
    montar({ clave: id });
    await enElCamino();
    await act(async () => {
      await sincronizacion.motor.registrarEliminacionLocal('teachings', id);
    });
    await act(async () => void (await consultas.invalidateQueries()));
    await esperarQueSeVaya(() => screen.queryByText(camino.ademas));
    expect(screen.getByText(notificaciones.apertura.noExiste)).toBeTruthy();
  });
});

it('en lo que sube no hay nada que se pueda leer, tampoco cuándo es ni qué falta', async () => {
  await ya({
    titulo: 'La viña verdadera',
    idea: 'Permanecer en ella',
    bosquejo: 'Las ramas secas',
    serie: 'Las parábolas',
    estudio: { respuestas: [], apuntes: 'La poda' },
  });
  await sincronizacion.motor.sincronizar();

  const [fila, ...otras] = servidor.filas();
  expect(otras).toEqual([]);
  expect(fila?.tipoEntidad).toBe('teachings');
  expect(fila?.metadatos).toEqual({});
  const loQueSeVe = JSON.stringify([
    servidor.filas(),
    await sincronizacion.almacen.listar('teachings'),
  ]);
  for (const escrito of [
    ...['viña', 'Permanecer', 'ramas', 'Elegir', 'parábolas', 'poda'],
    ...['predicacion', '2027-01-10'],
  ]) {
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
    await ya({ aviso: 60, serie: 'Las parábolas' });
    montar();
    const revisar = (): void => {
      const todos = interactivosDe(screen.UNSAFE_root);
      expect(todos.length).toBeGreaterThan(0);
      expect(sinNombre(todos)).toEqual([]);
      expect(sinRol(todos)).toEqual([]);
      expect(demasiadoPequenos(todos)).toEqual([]);
    };
    await screen.findByRole('button', { name: deLaLista('El buen pastor') });
    revisar();
    await pulsar('Las parábolas');
    await screen.findByRole('button', { name: serie.otra });
    revisar();
    await pulsar(serie.otra);
    await escribir(empezar.campo, 'Ju 3');
    revisar();
    await pulsar(comun.cerrar);
    await pulsar(es.salida.salir);
    await pulsar(comun.volver);
    await abrirla();
    revisar();
    await delMenu(predicaciones.eliminar.accion);
    revisar();
    await pulsar(comun.cerrar);
    await pulsar(datos.titulo);
    await screen.findByLabelText(formulario.titulo);
    revisar();
  },
);

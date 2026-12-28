// Compartir una oración, de punta a punta: se escribe en Oración, se envía y la lee
// otra persona. Con el cifrado y la sincronización de verdad.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { OracionContenedor } from '@modules/oracion/screens/OracionContenedor';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { configuracion } from '@shared/constants/configuracion';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { derivarParDeCompartir } from '@shared/services/crypto/comparticion';
import { generarClaveMaestra } from '@shared/services/crypto/servicioCriptografia';
import {
  bloquear,
  inicializarCuenta,
  olvidarDispositivo,
  parDeCompartir,
} from '@shared/services/keys/servicioClaves';
import type { RepositorioComparticion } from '@shared/services/supabase/repositorioComparticion';
import type { RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import {
  crearIglesiaEnMemoria,
  errorDeRed,
  type IglesiaEnMemoria,
} from '@shared/testing/iglesiaEnMemoria';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { ClaveDeCompartirAlDia } from '../services/ClaveDeCompartirAlDia';
import { recibidasDe } from '../use-cases/compartirPeticion';

const MARTA = 'usuario-marta';

const mockRepos: { iglesia?: RepositorioIglesia; comparticion?: RepositorioComparticion } = {};
jest.mock('@shared/services/supabase/repositorioIglesia', () => ({
  ...jest.requireActual('@shared/services/supabase/repositorioIglesia'),
  crearRepositorioIglesia: () => mockRepos.iglesia,
}));
jest.mock('@shared/services/supabase/repositorioComparticion', () => ({
  ...jest.requireActual('@shared/services/supabase/repositorioComparticion'),
  crearRepositorioComparticion: () => mockRepos.comparticion,
}));
const mockCopia = { encendida: true };
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  ...jest.requireActual('@modules/perfil/hooks/usePerfil'),
  useCopiaEnLaNube: () => ({ seSabe: true, soloConWifi: false, ...mockCopia }),
}));

const deAna = generarClaveMaestra();
const parDeAna = () => derivarParDeCompartir(deAna);

let iglesia: IglesiaEnMemoria;
let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo();
  await inicializarCuenta({ usuarioId: MARTA, llave: llaveDePrueba() });
  useEstadoSesion
    .getState()
    .abrirSesion({ id: MARTA, correo: 'marta@ejemplo.invalid' }, 'dispositivo-1');
  mockCopia.encendida = true;
  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({ usuarioId: MARTA, remoto: servidor });

  iglesia = crearIglesiaEnMemoria();
  iglesia.entra(MARTA, 'Marta');
  iglesia.entra('ana', 'Ana');
  iglesia.grupo('g1', 'Jóvenes', MARTA, 'ana');
  iglesia.datos.claves.set('ana', parDeAna().publicaBase64);
  // «Está en la nube» es lo que de verdad ha subido la sincronización.
  iglesia.datos.nube.has = (id) =>
    servidor.filas().some((fila) => fila.id === id && fila.eliminadoEn === null);
  Object.assign(mockRepos, iglesia.para(MARTA));
});

afterAll(() => useEstadoSesion.getState().cerrarSesion());

const pulsar = async (nombre: string | RegExp): Promise<void> => {
  const boton = await screen.findByRole('button', { name: nombre });
  await act(async () => void fireEvent.press(boton));
};
const elegir = async (nombre: string): Promise<void> =>
  void fireEvent.press(await screen.findByRole('button', { name: nombre }));
const escribir = async (etiqueta: string | RegExp, texto: string): Promise<void> =>
  void fireEvent.changeText(await screen.findByLabelText(etiqueta), texto);
const inactivo = (nombre: string): boolean =>
  screen.getByRole('button', { name: nombre }).props.accessibilityState?.disabled === true;
const loQueLeeAna = async () =>
  (await recibidasDe(iglesia.para('ana'), 'ana', parDeAna)).peticiones;

const montar = () =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={MARTA}
      dispositivoId="dispositivo-1"
      construir={async () => sincronizacion}
      sincronizarEnSegundoPlano={false}
    >
      <ProveedorNotificaciones servicio={crearServicioNotificaciones(puertoDePrueba().puerto)}>
        <OracionContenedor />
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );

/** Escribe una petición, la guarda, la vuelve a abrir y entra en «Compartir». */
async function llegarACompartir(): Promise<void> {
  montar();
  await pulsar('Nueva petición');
  await escribir(/Por qué quieres orar/, 'Por el viaje');
  await escribir('Detalles', 'Ana y yo salimos el martes.');
  await escribir('Personas', 'Ana Ruiz, Pablo');
  expect(screen.queryByRole('button', { name: 'Compartir esta oración' })).toBeNull();
  await pulsar('Guardar');
  await pulsar(/^Por el viaje/);
  await pulsar('Compartir esta oración');
  await screen.findByText('Lo que verán');
}

describe('compartir desde Oración', () => {
  it('se ve qué se envía y a cuántas personas, y le llega a quien se eligió', async () => {
    await llegarACompartir();

    // Nada viene elegido, y sin elegir no se puede enviar.
    const elegida = (nombre: string) =>
      screen.getByRole('button', { name: nombre }).props.accessibilityState.selected;
    expect(elegida('Grupo: Jóvenes')).toBe(false);
    expect(elegida('Toda la iglesia: Iglesia de prueba')).toBe(false);
    expect(inactivo('Compartir')).toBe(true);
    // De «Personas», solo quien sale en el texto.
    expect(screen.getByText(/En el texto nombras a Ana Ruiz\./)).toBeTruthy();

    await elegir('Grupo: Jóvenes');
    expect(await screen.findByText(/^La recibirá 1 persona\./)).toBeTruthy();
    await escribir('Detalles', 'Salimos el martes.');
    expect(screen.queryByText(/En el texto nombras a/)).toBeNull();
    await pulsar('Compartir');

    expect(await screen.findByText('Compartida con 1 persona.')).toBeTruthy();
    expect(screen.getByText('1 persona · Hasta que la retires')).toBeTruthy();
    expect(await loQueLeeAna()).toEqual([
      expect.objectContaining({
        titulo: 'Por el viaje',
        detalle: 'Salimos el martes.',
        de: 'Marta',
        via: 'group',
      }),
    ]);

    // Donde ya está no se ofrece otra vez; en lo demás, sí.
    expect(screen.queryByRole('button', { name: 'Grupo: Jóvenes' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Toda la iglesia: Iglesia de prueba' })).toBeTruthy();

    // Y la oración de Marta sigue como la escribió.
    await pulsar('Volver');
    expect(await screen.findByDisplayValue('Ana y yo salimos el martes.')).toBeTruthy();
  });

  it('se retira cuando se quiere, y deja de leerse', async () => {
    await llegarACompartir();
    await elegir('Grupo: Jóvenes');
    await elegir('Una semana');
    await screen.findByText(/^La recibirá 1 persona\./);
    await pulsar('Compartir');
    expect(await screen.findByText(/^1 persona · Hasta el /)).toBeTruthy();
    expect(await loQueLeeAna()).toHaveLength(1);

    await pulsar('Retirar');
    await esperarQueSeVaya(() => screen.queryByText('Dónde está compartida'));
    expect(await loQueLeeAna()).toEqual([]);
    expect(screen.getByRole('button', { name: 'Grupo: Jóvenes' })).toBeTruthy();
  });

  it('con la copia en la nube apagada no se sube nada, y se explica', async () => {
    mockCopia.encendida = false;
    await llegarACompartir();
    await elegir('Grupo: Jóvenes');
    await screen.findByText(/^La recibirá 1 persona\./);
    await pulsar('Compartir');

    expect(await screen.findByText(/todavía no está en tu copia en la nube/)).toBeTruthy();
    expect(servidor.filas()).toEqual([]);
    expect(iglesia.datos.copias).toEqual([]);
  });

  it('salir con el texto de la copia cambiado y sin enviar pregunta antes', async () => {
    await llegarACompartir();
    await escribir(/Por qué quieres orar/, 'Por un viaje largo');
    await pulsar('Volver');
    expect(await screen.findByRole('button', { name: 'Seguir editando' })).toBeTruthy();
    await pulsar('Seguir editando');
    expect(screen.getByDisplayValue('Por un viaje largo')).toBeTruthy();
  });

  it('un texto que no cabe se dice, y no se envía cortado', async () => {
    await llegarACompartir();
    await elegir('Grupo: Jóvenes');
    await screen.findByText(/^La recibirá 1 persona\./);
    await escribir('Detalles', 'a'.repeat(2001));

    expect(await screen.findByText(/Caben 2\.000 letras/)).toBeTruthy();
    expect(inactivo('Compartir')).toBe(true);
    await escribir('Detalles', 'a'.repeat(2000));
    expect(inactivo('Compartir')).toBe(false);
  });
});

it('compartida ya en todos los sitios, se dice que ha salido bien y que no queda ninguno', async () => {
  iglesia.datos.membresias.length = 0;
  iglesia.datos.mentorias.length = 0;
  await llegarACompartir();
  await elegir('Grupo: Jóvenes');
  await screen.findByText(/^La recibirá 1 persona\./);
  await pulsar('Compartir');

  expect(await screen.findByText(/^Ya la tienes compartida en todos los sitios/)).toBeTruthy();
  expect(screen.getByText('Compartida con 1 persona.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Compartir' })).toBeNull();
});

describe('cuando no se puede', () => {
  it('sin iglesia se dice qué hace falta', async () => {
    iglesia.datos.membresias.length = 0;
    iglesia.datos.deGrupo.length = 0;
    montar();
    await pulsar('Nueva petición');
    await escribir(/Por qué quieres orar/, 'Por el viaje');
    await pulsar('Guardar');
    await pulsar(/^Por el viaje/);
    await pulsar('Compartir esta oración');

    expect(await screen.findByText(/hace falta pertenecer a una iglesia/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Compartir' })).toBeNull();
  });

  it('si no se sabe dónde se está, no se dice que no se esté en ninguna', async () => {
    const { iglesia: repo } = iglesia.para(MARTA);
    let sinRed = true;
    mockRepos.iglesia = {
      ...repo,
      misMembresias: async (id) => {
        if (sinRed) throw errorDeRed();
        return repo.misMembresias(id);
      },
    };
    montar();
    await pulsar('Nueva petición');
    await escribir(/Por qué quieres orar/, 'Por el viaje');
    await pulsar('Guardar');
    await pulsar(/^Por el viaje/);
    await pulsar('Compartir esta oración');

    expect(await screen.findByText(/^Parece que no hay conexión/)).toBeTruthy();
    expect(screen.queryByText(/hace falta pertenecer/)).toBeNull();
    sinRed = false;
    await pulsar('Reintentar');
    expect(await screen.findByRole('button', { name: 'Grupo: Jóvenes' })).toBeTruthy();
  });

  it('si nadie tiene clave todavía, no se ofrece enviar', async () => {
    iglesia.datos.claves.clear();
    await llegarACompartir();
    await elegir('Grupo: Jóvenes');

    expect(await screen.findByText(/no hay nadie a quien le pueda llegar/)).toBeTruthy();
    expect(screen.getByText(/Hay 1 persona que no la recibirá/)).toBeTruthy();
    expect(inactivo('Compartir')).toBe(true);
  });

  it('a quien le falta la clave se cuenta también después de enviar', async () => {
    iglesia.entra('pablo', 'Pablo');
    await llegarACompartir();
    await elegir('Toda la iglesia: Iglesia de prueba');
    await screen.findByText(/^La recibirá 1 persona\..*Hay 1 persona que no la recibirá/);
    await pulsar('Compartir');

    expect(
      await screen.findByText(/^Compartida con 1 persona\. Hay 1 persona que no la recibirá/),
    ).toBeTruthy();
  });

  it('si alguien se va mientras se mira, no se envía y se vuelve a contar', async () => {
    await llegarACompartir();
    await elegir('Grupo: Jóvenes');
    await screen.findByText(/^La recibirá 1 persona\./);
    iglesia.datos.deGrupo.find((una) => una.user_id === 'ana')!.status = 'left';
    await pulsar('Compartir');

    expect(await screen.findByText(/Ha cambiado quién la recibiría/)).toBeTruthy();
    expect(await screen.findByText(/no hay nadie a quien le pueda llegar/)).toBeTruthy();
    expect(iglesia.datos.copias).toEqual([]);
  });

  it.each([
    ['compartir', 'Parece que no hay conexión'],
    ['retirar', 'No se ha podido retirar, y sigue compartida'],
  ] as const)('sin red, %s se avisa y no parece hecho', async (metodo, aviso) => {
    let sinRed = false;
    const { comparticion } = iglesia.para(MARTA);
    mockRepos.comparticion = {
      ...comparticion,
      [metodo]: async (con: never) => {
        if (sinRed) throw errorDeRed();
        return comparticion[metodo](con);
      },
    };
    await llegarACompartir();
    await elegir('Grupo: Jóvenes');
    await screen.findByText(/^La recibirá 1 persona\./);
    if (metodo === 'retirar') {
      await pulsar('Compartir');
      await screen.findByText('Dónde está compartida');
    }

    sinRed = true;
    const boton = metodo === 'retirar' ? 'Retirar' : 'Compartir';
    await pulsar(boton);
    expect(await screen.findByText(new RegExp(`^${aviso}`))).toBeTruthy();
    expect(screen.queryByText('Dónde está compartida') !== null).toBe(metodo === 'retirar');
    expect(await loQueLeeAna()).toHaveLength(metodo === 'retirar' ? 1 : 0);

    sinRed = false;
    await pulsar(boton);
    await esperarQueSeVaya(() => screen.queryByText(new RegExp(`^${aviso}`)));
    expect(await loQueLeeAna()).toHaveLength(metodo === 'retirar' ? 0 : 1);
  });
});

describe('la clave con la que le comparten', () => {
  afterEach(() => jest.useRealTimers());
  const pasa = (ms: number): Promise<void> => act(async () => jest.advanceTimersByTimeAsync(ms));

  it('se publica al entrar, una vez, y es la pública de esta cuenta', async () => {
    jest.useFakeTimers();
    const publicarClave = jest.spyOn(mockRepos.comparticion!, 'publicarClave');
    renderizar(<ClaveDeCompartirAlDia />);
    await pasa(0);
    expect(iglesia.datos.claves.get(MARTA)).toBe(parDeCompartir().publicaBase64);

    await pasa(configuracion.sincronizacion.intervaloMs * 3);
    expect(publicarClave).toHaveBeenCalledTimes(1);
  });

  it('si no llega, se vuelve a probar sola hasta que llegue', async () => {
    jest.useFakeTimers();
    let sinRed = true;
    const { comparticion } = iglesia.para(MARTA);
    mockRepos.comparticion = {
      ...comparticion,
      publicarClave: async (con) => {
        if (sinRed) throw errorDeRed();
        return comparticion.publicarClave(con);
      },
    };
    renderizar(<ClaveDeCompartirAlDia />);
    await pasa(configuracion.sincronizacion.intervaloMs);
    expect(iglesia.datos.claves.has(MARTA)).toBe(false);

    sinRed = false;
    await pasa(configuracion.sincronizacion.intervaloMs * 2);
    expect(iglesia.datos.claves.has(MARTA)).toBe(true);
  });

  it('con la aplicación bloqueada no se publica nada', async () => {
    bloquear();
    renderizar(<ClaveDeCompartirAlDia />);
    await waitFor(() => expect(() => parDeCompartir()).toThrow());
    await act(async () => undefined);
    expect(iglesia.datos.claves.has(MARTA)).toBe(false);
  });
});

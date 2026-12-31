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
import es from '@shared/i18n/locales/es.json';
import type { PorSeguir } from '@shared/navigation/tipos';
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
import { ponerPersonas } from '@shared/testing/fichas';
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
/** El nombre del perfil no lo ve nadie de la iglesia: aquí es otro, para que se note. */
const mockPerfil = { nombre: 'Marta María Ruiz Soto' };
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  ...jest.requireActual('@modules/perfil/hooks/usePerfil'),
  usePerfil: () => ({ data: mockPerfil }),
  useCopiaEnLaNube: () => ({ seSabe: true, soloConWifi: false, ...mockCopia }),
}));

const { compartir, oracion } = es;
const JOVENES = `Jóvenes, ${compartir.con.group}`;
const TODA = `${compartir.con.church}, Iglesia de prueba`;

const deAna = generarClaveMaestra();
const parDeAna = () => derivarParDeCompartir(deAna);

let iglesia: IglesiaEnMemoria;
let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;

beforeEach(async () => {
  bloquear();
  await olvidarDispositivo(MARTA);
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
  void fireEvent.press(await screen.findByRole('radio', { name: nombre }));
const escribir = async (etiqueta: string | RegExp, texto: string): Promise<void> =>
  void fireEvent.changeText(await screen.findByLabelText(etiqueta), texto);
const enviar = () => pulsar(compartir.enviar);
const inactivo = (nombre: string): boolean =>
  screen.getByRole('button', { name: nombre }).props.accessibilityState?.disabled === true;
const loQueLeeAna = async () =>
  (await recibidasDe(iglesia.para('ana'), 'ana', parDeAna)).peticiones;

const construir = async () => sincronizacion;
const modulo = (porSeguir?: PorSeguir) => (
  <ProveedorSincronizacion
    usuarioId={MARTA}
    dispositivoId="dispositivo-1"
    construir={construir}
    sincronizarEnSegundoPlano={false}
  >
    <ProveedorNotificaciones servicio={crearServicioNotificaciones(puertoDePrueba().puerto)}>
      <OracionContenedor porSeguir={porSeguir} />
    </ProveedorNotificaciones>
  </ProveedorSincronizacion>
);

const TITULO = 'Por el viaje';

/** Escribe una petición, la guarda, la abre y entra en «Compartir con mi iglesia». */
async function llegarACompartir(): Promise<void> {
  const { rerender } = renderizar(modulo());
  await screen.findByRole('header', { name: oracion.titulo });
  await act(async () => rerender(modulo({ clave: 'nuevo' })));
  await escribir(oracion.campoTitulo, TITULO);
  await escribir(oracion.campoDetalle, 'Ana y yo salimos el martes.');
  ponerPersonas('Ana Ruiz, Pablo');
  // Sin guardar todavía no hay nada que compartir.
  expect(screen.queryByRole('button', { name: oracion.compartir })).toBeNull();
  await pulsar(oracion.guardar);
  await pulsar(TITULO);
  await pulsar(oracion.compartir);
  await screen.findByRole('header', { name: compartir.titulo });
}
/** Con lo que se envía a la vista, y pudiendo cambiarlo. */
const cambiarLoQueVeran = async (): Promise<void> => {
  await llegarACompartir();
  await pulsar(compartir.cambiarTexto);
};
const conJovenes = async (): Promise<void> => {
  await elegir(JOVENES);
  await screen.findByText(/^La recibirá 1 persona\./);
};

describe('compartir desde Oración', () => {
  it('se ve qué se envía y a cuántas personas, y le llega a quien se eligió', async () => {
    await llegarACompartir();
    await screen.findByRole('radio', { name: JOVENES });
    // Sin nada compartido, qué pasa al cambiarla no viene a cuento.
    expect(screen.queryByText(compartir.siLaCambias)).toBeNull();

    // Nada viene elegido, y sin elegir no se puede enviar.
    const elegida = (nombre: string) =>
      screen.getByRole('radio', { name: nombre }).props.accessibilityState.checked;
    expect(elegida(JOVENES)).toBe(false);
    expect(elegida(TODA)).toBe(false);
    expect(inactivo(compartir.enviar)).toBe(true);
    // Tal como la verán: quién la manda y qué dice.
    expect(screen.getByText('Marta')).toBeTruthy();
    expect(screen.getByText('Ana y yo salimos el martes.')).toBeTruthy();
    expect(screen.getByText(compartir.soloEsto)).toBeTruthy();
    // De «Personas», solo quien sale en el texto.
    expect(screen.getByText(/En el texto nombras a Ana Ruiz\./)).toBeTruthy();

    await conJovenes();
    expect(elegida(JOVENES)).toBe(true);
    await pulsar(compartir.cambiarTexto);
    await escribir(oracion.campoDetalle, 'Salimos el martes.');
    expect(screen.queryByText(/En el texto nombras a/)).toBeNull();
    await enviar();

    expect(await screen.findByText('Compartida con 1 persona.')).toBeTruthy();
    expect(screen.getByText('1 persona · Hasta que la retires')).toBeTruthy();
    expect(screen.getByText(compartir.siLaCambias)).toBeTruthy();
    expect(await loQueLeeAna()).toEqual([
      expect.objectContaining({
        titulo: TITULO,
        detalle: 'Salimos el martes.',
        de: 'Marta',
        via: 'group',
      }),
    ]);

    // Donde ya está no se ofrece otra vez; en lo demás, sí.
    expect(screen.queryByRole('radio', { name: JOVENES })).toBeNull();
    expect(screen.getByRole('radio', { name: TODA })).toBeTruthy();

    // Y la oración de Marta sigue como la escribió.
    await pulsar(es.comun.cerrar);
    expect(await screen.findByText('Ana y yo salimos el martes.')).toBeTruthy();
  });

  it('se retira cuando se quiere, y deja de leerse', async () => {
    await llegarACompartir();
    await conJovenes();
    await pulsar(`${compartir.hastaCuando}: ${compartir.duraciones.semana}`);
    await enviar();
    expect(await screen.findByText(/^1 persona · Hasta el /)).toBeTruthy();
    expect(await loQueLeeAna()).toHaveLength(1);

    const retirar = screen.getByRole('button', { name: compartir.retirar });
    expect(retirar.props.accessibilityHint).toBe(JOVENES);
    await pulsar(compartir.retirar);
    await esperarQueSeVaya(() => screen.queryByText(compartir.donde));
    expect(await loQueLeeAna()).toEqual([]);
    expect(screen.getByRole('radio', { name: JOVENES })).toBeTruthy();
  });

  it('con la copia en la nube apagada no se sube nada, y se explica', async () => {
    mockCopia.encendida = false;
    await llegarACompartir();
    await conJovenes();
    await enviar();

    expect(await screen.findByText(compartir.errores.sinSubir)).toBeTruthy();
    expect(servidor.filas()).toEqual([]);
    expect(iglesia.datos.copias).toEqual([]);
  });

  it('salir con el texto de la copia cambiado y sin enviar pregunta antes', async () => {
    await cambiarLoQueVeran();
    await escribir(oracion.campoTitulo, 'Por un viaje largo');
    await pulsar(es.comun.cerrar);
    await pulsar(es.salida.seguir);
    expect(screen.getByDisplayValue('Por un viaje largo')).toBeTruthy();
  });

  it('un texto que no cabe se dice, y no se envía cortado', async () => {
    await cambiarLoQueVeran();
    await conJovenes();
    await escribir(oracion.campoDetalle, 'a'.repeat(2001));

    expect(await screen.findByText(compartir.errores.textoLargo)).toBeTruthy();
    expect(inactivo(compartir.enviar)).toBe(true);
    await escribir(oracion.campoDetalle, 'a'.repeat(2000));
    expect(inactivo(compartir.enviar)).toBe(false);
  });

  it('si puede herir se avisa antes, y se envía al volver a pulsar sin cambiarlo', async () => {
    const DURO = 'Hoy me han llamado puta. Oren por mí.';
    await cambiarLoQueVeran();
    await conJovenes();
    await escribir(oracion.campoDetalle, DURO);
    await enviar();
    expect(await screen.findByText(es.errores.loQueHiere.alEnviar)).toBeTruthy();
    expect(await loQueLeeAna()).toEqual([]);

    // Cambiado, es otro texto: se vuelve a avisar.
    await escribir(oracion.campoDetalle, `${DURO} Gracias.`);
    await enviar();
    expect(await screen.findByText(es.errores.loQueHiere.alEnviar)).toBeTruthy();
    expect(await loQueLeeAna()).toEqual([]);

    await enviar();
    await screen.findByText(/^Compartida con 1 persona/);
    expect(await loQueLeeAna()).toMatchObject([{ detalle: `${DURO} Gracias.` }]);
  });

  it('sin título no se puede enviar, y el campo sigue delante para ponerlo', async () => {
    await cambiarLoQueVeran();
    await conJovenes();
    await escribir(oracion.campoTitulo, ' ');
    expect(inactivo(compartir.enviar)).toBe(true);
    await escribir(oracion.campoTitulo, 'Por un viaje');
    expect(inactivo(compartir.enviar)).toBe(false);
  });

  it('quien no ha puesto su nombre lo ve antes de enviarla', async () => {
    iglesia.datos.membresias.find((una) => una.user_id === MARTA)!.display_name = null;
    await llegarACompartir();
    expect(await screen.findByText(compartir.sinNombre)).toBeTruthy();
  });

  it('con un nombre distinto en cada iglesia, se ve el de donde se envía', async () => {
    iglesia.datos.iglesias.push({
      ...iglesia.datos.iglesias[0]!,
      id: 'iglesia-2',
      name: 'La otra iglesia',
    });
    iglesia.entra(MARTA, 'Hna. Ruiz', 'member', 'iglesia-2');
    await llegarACompartir();
    await screen.findByRole('radio', { name: JOVENES });
    // Sin elegir dónde no se sabe con cuál: no se dice ninguno.
    for (const nombre of ['Marta', 'Hna. Ruiz', compartir.sinNombre]) {
      expect(screen.queryByText(nombre)).toBeNull();
    }

    await elegir(`${compartir.con.church}, La otra iglesia`);
    expect(await screen.findByText('Hna. Ruiz')).toBeTruthy();
    await conJovenes();
    expect(screen.getByText('Marta')).toBeTruthy();
    await enviar();
    await screen.findByText('Compartida con 1 persona.');
    expect((await loQueLeeAna())[0]?.de).toBe('Marta');
  });
});

it('compartida ya en todos los sitios, se dice que ha salido bien y que no queda ninguno', async () => {
  iglesia.datos.membresias.length = 0;
  iglesia.datos.mentorias.length = 0;
  await llegarACompartir();
  await conJovenes();
  await enviar();

  expect(await screen.findByText(compartir.enTodas)).toBeTruthy();
  expect(screen.getByText('Compartida con 1 persona.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: compartir.enviar })).toBeNull();
});

describe('cuando no se puede', () => {
  it('sin iglesia se dice qué hace falta', async () => {
    iglesia.datos.membresias.length = 0;
    iglesia.datos.deGrupo.length = 0;
    await llegarACompartir();

    expect(await screen.findByText(compartir.sinSitios)).toBeTruthy();
    expect(screen.queryByRole('button', { name: compartir.enviar })).toBeNull();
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
    await llegarACompartir();

    expect(await screen.findByText(es.errores.cuenta.sinConexion)).toBeTruthy();
    expect(screen.queryByText(compartir.sinSitios)).toBeNull();
    sinRed = false;
    await pulsar(es.comun.reintentar);
    expect(await screen.findByRole('radio', { name: JOVENES })).toBeTruthy();
  });

  it('si nadie tiene clave todavía, no se ofrece enviar', async () => {
    iglesia.datos.claves.clear();
    await llegarACompartir();
    await elegir(JOVENES);

    expect(
      await screen.findByText(/no hay nadie a quien le pueda llegar.*Hay 1 persona que no/),
    ).toBeTruthy();
    expect(inactivo(compartir.enviar)).toBe(true);
  });

  it('a quien le falta la clave se cuenta también después de enviar', async () => {
    iglesia.entra('pablo', 'Pablo');
    await llegarACompartir();
    await elegir(TODA);
    await screen.findByText(/^La recibirá 1 persona\..*Hay 1 persona que no la recibirá/);
    await enviar();

    expect(
      await screen.findByText(/^Compartida con 1 persona\. Hay 1 persona que no la recibirá/),
    ).toBeTruthy();
  });

  it('si alguien se va mientras se mira, no se envía y se vuelve a contar', async () => {
    await llegarACompartir();
    await conJovenes();
    iglesia.datos.deGrupo.find((una) => una.user_id === 'ana')!.status = 'left';
    await enviar();

    expect(await screen.findByText(compartir.errores.haCambiado)).toBeTruthy();
    expect(await screen.findByText(/no hay nadie a quien le pueda llegar/)).toBeTruthy();
    expect(iglesia.datos.copias).toEqual([]);
  });

  it.each([
    ['compartir', es.errores.cuenta.sinConexion],
    ['retirar', compartir.errores.noRetirada],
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
    await conJovenes();
    if (metodo === 'retirar') {
      await enviar();
      await screen.findByText(compartir.donde);
    }

    sinRed = true;
    const boton = metodo === 'retirar' ? compartir.retirar : compartir.enviar;
    await pulsar(boton);
    expect(await screen.findByText(aviso)).toBeTruthy();
    expect(screen.queryByText(compartir.donde) !== null).toBe(metodo === 'retirar');
    expect(await loQueLeeAna()).toHaveLength(metodo === 'retirar' ? 1 : 0);

    sinRed = false;
    await pulsar(boton);
    await esperarQueSeVaya(() => screen.queryByText(aviso));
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

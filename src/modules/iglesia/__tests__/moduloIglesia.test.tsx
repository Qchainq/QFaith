// Recorrido del módulo Iglesia por pantalla.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';

import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { configuracion } from '@shared/constants/configuracion';
import es from '@shared/i18n/locales/es.json';
import { derivarParDeCompartir } from '@shared/services/crypto/comparticion';
import { generarUuidDesde } from '@shared/services/crypto/aleatoriedad';
import { generarClaveMaestra } from '@shared/services/crypto/servicioCriptografia';
import {
  bloquear,
  inicializarCuenta,
  olvidarDispositivo,
  parDeCompartir,
} from '@shared/services/keys/servicioClaves';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import type { RepositorioComparticion } from '@shared/services/supabase/repositorioComparticion';
import type { FilaEvento, RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import {
  crearIglesiaEnMemoria,
  errorDeRed,
  type IglesiaEnMemoria,
} from '@shared/testing/iglesiaEnMemoria';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { useEventosDeMisIglesias } from '../hooks/useIglesia';
import type { PorDondeSigue } from '../components/Acompanamiento';
import { IglesiaContenedor } from '../screens/IglesiaContenedor';
import { compartirPeticion } from '../use-cases/compartirPeticion';

const MARTA = 'usuario-marta';
const CODIGO = 'iglesia-de-prueba';
const { iglesia: textos, compartir, comun } = es;
const { recibidas, sinRecibir } = compartir;

const mockPerfil: { nombre: string | null } = { nombre: null };
const mockAjustes = AJUSTES_POR_DEFECTO;
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  usePerfil: () => ({ data: mockPerfil }),
  useAjustes: () => ({ data: mockAjustes }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: () => undefined }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
}));

let iglesia: IglesiaEnMemoria;
let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;

beforeEach(async () => {
  fingirHoy('2026-08-30T17:00:00.000Z');
  iglesia = crearIglesiaEnMemoria();
  mockPerfil.nombre = 'Marta';
  bloquear();
  await olvidarDispositivo(MARTA);
  await inicializarCuenta({ usuarioId: MARTA, llave: llaveDePrueba() });
  useEstadoSesion
    .getState()
    .abrirSesion({ id: MARTA, correo: 'marta@ejemplo.invalid' }, 'dispositivo-1');
  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({ usuarioId: MARTA, remoto: servidor });
});

afterEach(() => jest.useRealTimers());
afterAll(() => {
  useEstadoSesion.getState().cerrarSesion();
});

const construir = async () => sincronizacion;
const repositorio = (): RepositorioIglesia => iglesia.para(MARTA).iglesia;
const montar = (
  cambios: Partial<RepositorioIglesia> = {},
  alCompartir: Partial<RepositorioComparticion> = {},
  porDonde: PorDondeSigue = {},
) => {
  const { iglesia: repo, comparticion, organizar } = iglesia.para(MARTA);
  const repositorioDeIglesia = { ...repo, ...cambios };
  const repositorioDeComparticion = { ...comparticion, ...alCompartir };
  return renderizar(
    <ProveedorSincronizacion
      usuarioId={MARTA}
      dispositivoId="dispositivo-1"
      construir={construir}
      sincronizarEnSegundoPlano={false}
    >
      <ProveedorNotificaciones servicio={crearServicioNotificaciones(puertoDePrueba().puerto)}>
        <IglesiaContenedor
          repositorio={repositorioDeIglesia}
          comparticion={repositorioDeComparticion}
          organizar={organizar}
          {...porDonde}
        />
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );
};
const boton = (name: string) => screen.queryByRole('button', { name });
const pulsar = async (nombre: string): Promise<void> => {
  const uno = await screen.findByRole('button', { name: nombre });
  // Entre una cosa y otra pasa un momento: de lo que se avisa es de lo último.
  jest.setSystemTime(Date.now() + 1000);
  await act(async () => void fireEvent.press(uno));
};
const delMenu = async (cual: string): Promise<void> => {
  await pulsar(comun.masOpciones);
  await pulsar(cual);
};
/** Peticiones, Grupos o Eventos. */
const ver = async (parte: 'peticiones' | 'grupos' | 'eventos'): Promise<void> => {
  const una = await screen.findByRole('tab', { name: textos.partes[parte] });
  await act(async () => void fireEvent.press(una));
};
const escribir = async (etiqueta: string, texto: string): Promise<void> =>
  void fireEvent.changeText(await screen.findByLabelText(etiqueta), texto);
const miMembresia = () => iglesia.datos.membresias.find((una) => una.user_id === MARTA);
const estaDentro = (role = 'member'): void => iglesia.entra(MARTA, 'Marta', role);
const conEvento = (extra: Partial<FilaEvento> = {}): void =>
  void iglesia.datos.eventos.push({
    id: 'evento-1',
    church_id: 'iglesia-1',
    title: 'Vigilia de oración',
    description: null,
    location: null,
    starts_at: '2026-09-01T19:00:00.000Z',
    ends_at: null,
    capacity: null,
    registration_required: true,
    status: 'scheduled',
    ...extra,
  });
const conMentora = (status = 'active'): void => {
  iglesia.entra('elisa', 'Elisa', 'mentor');
  iglesia.datos.mentorias.push({
    id: 'mentoria-1',
    church_id: 'iglesia-1',
    mentor_user_id: 'elisa',
    mentee_user_id: MARTA,
    status,
  });
};
/** Una segunda iglesia, y Marta en ella. */
const conOtra = (membership_status = 'active'): void => {
  iglesia.datos.iglesias.push({
    id: 'iglesia-2',
    name: 'La otra iglesia',
    slug: 'la-otra',
    description: null,
    city: null,
    country_code: 'ES',
  });
  iglesia.datos.membresias.push({
    id: 'en-la-otra',
    church_id: 'iglesia-2',
    user_id: MARTA,
    role: 'member',
    membership_status,
    joined_at: null,
    display_name: 'Marta R.',
  });
};
const laIglesia = () => screen.findByRole('header', { name: 'Iglesia de prueba' });
/** Desde las dos puertas: la de quien ya tiene un código. */
const conCodigo = (): Promise<void> => pulsar(textos.puertas.codigo.titulo);
const buscar = async (codigo: string): Promise<void> => {
  await escribir(textos.campoCodigo, codigo);
  await pulsar(textos.buscar);
};

describe('sin iglesia', () => {
  it('lo que ve y lo que nunca verá se lee antes de decidir nada', async () => {
    montar();

    expect(await screen.findByText(textos.queSeVe.no.texto)).toBeTruthy();
    expect(screen.getByText(textos.queSeVe.si.texto)).toBeTruthy();
  });

  it('con el Acompañante encendido, lo que se habla con él tampoco lo ve', async () => {
    const encendido = jest.replaceProperty(configuracion, 'acompanante', true);
    montar();

    expect(await screen.findByText(textos.queSeVe.no.texto_conAcompanante)).toBeTruthy();
    expect(screen.getByText(textos.queSeVe.si.texto)).toBeTruthy();
    encendido.restore();
  });

  it('no presiona para unirse a nada', async () => {
    montar();

    // «nada de lo tuyo depende de esto» es la frase que importa: sin iglesia
    // la aplicación sigue siendo entera.
    expect(await screen.findByText(/nada de lo tuyo depende de esto/)).toBeTruthy();
    // Y no hay nada que cerrar: es la pantalla de la iglesia.
    expect(boton(comun.volver)).toBeNull();
  });
});

describe('unirse', () => {
  it('un código que no existe lo dice, y no deja nada a medias', async () => {
    montar();
    await conCodigo();
    await buscar('no-existe');

    expect(await screen.findByText(textos.noEncontrada)).toBeTruthy();
    expect(boton(textos.unirse)).toBeNull();
  });

  it('se puede pegar la invitación entera, y se ve qué código se ha buscado', async () => {
    montar();
    await conCodigo();
    await buscar(textos.invitar.mensaje.replace('{{codigo}}', CODIGO));

    expect(await screen.findByRole('button', { name: textos.unirse })).toBeTruthy();
    expect(screen.getByLabelText(textos.campoCodigo).props.value).toBe(CODIGO);
  });

  it('mientras se espera se mira solo si han contestado, y se dice que ya se está dentro', async () => {
    const seguido = jest.replaceProperty(configuracion.iglesia, 'esperandoMs', 50);
    iglesia.entra(MARTA, 'Marta');
    miMembresia()!.membership_status = 'pending';
    montar();
    expect(await screen.findByText(textos.solicitudEnviada)).toBeTruthy();

    miMembresia()!.membership_status = 'active';

    expect(await screen.findByText(textos.yaDentro)).toBeTruthy();
    expect(screen.queryByText(textos.solicitudEnviada)).toBeNull();
    expect(screen.getByRole('tab', { name: textos.partes.grupos })).toBeTruthy();
    seguido.restore();
  });

  it('se pide con el nombre del perfil, y queda pendiente: no es un acto unilateral', async () => {
    montar();
    await conCodigo();
    await buscar(CODIGO);
    expect(await screen.findByDisplayValue('Marta')).toBeTruthy();
    expect(screen.getByText('Madrid')).toBeTruthy();
    await pulsar(textos.unirse);

    expect(await screen.findByText(textos.solicitudEnviada)).toBeTruthy();
    expect(await laIglesia()).toBeTruthy();
    expect(miMembresia()).toMatchObject({ display_name: 'Marta', membership_status: 'pending' });
    // Sin estar dentro no hay grupos, eventos ni nada que compartan.
    expect(screen.queryAllByRole('tab')).toEqual([]);
    expect(screen.queryByText(recibidas.ninguna)).toBeNull();
  });

  it('se puede pedir con otro nombre, pero no sin ninguno', async () => {
    mockPerfil.nombre = null;
    montar();
    await conCodigo();
    await buscar(CODIGO);

    const unirme = await screen.findByRole('button', { name: textos.unirse });
    expect(unirme.props.accessibilityState).toMatchObject({ disabled: true });
    await escribir(textos.campoNombre, 'Marta R.');
    await pulsar(textos.unirse);

    await waitFor(() => expect(miMembresia()?.display_name).toBe('Marta R.'));
  });

  it('escribir otro código descarta el resultado anterior', async () => {
    // Sin esto se podría acabar solicitando entrar en una iglesia distinta de
    // la que se acaba de teclear.
    montar();
    await conCodigo();
    await buscar(CODIGO);
    await screen.findByRole('button', { name: textos.unirse });

    await escribir(textos.campoCodigo, 'otra-cosa');

    expect(boton(textos.unirse)).toBeNull();
  });

  it('una solicitud se retira sin preguntas', async () => {
    estaDentro();
    miMembresia()!.membership_status = 'pending';
    montar();

    await pulsar(textos.retirarSolicitud);
    expect(await screen.findByText(textos.sinIglesia.texto)).toBeTruthy();
    expect(miMembresia()?.membership_status).toBe('left');
  });

  it('salir no necesita el permiso de nadie, y antes se cuenta qué pasa', async () => {
    estaDentro();
    montar();

    await delMenu(textos.abandonar);
    expect(await screen.findByText(textos.abandonarQuePasa)).toBeTruthy();
    expect(miMembresia()?.membership_status).toBe('active');
    await pulsar(comun.cerrar);
    expect(screen.queryByText(textos.abandonarQuePasa)).toBeNull();

    await delMenu(textos.abandonar);
    await pulsar(textos.abandonarSi);
    expect(await screen.findByText(textos.sinIglesia.texto)).toBeTruthy();
    expect(miMembresia()?.membership_status).toBe('left');
  });

  it('quien no fue aceptado lo ve, no parece dentro y puede quitarla de ahí', async () => {
    estaDentro();
    miMembresia()!.membership_status = 'inactive';
    montar();

    expect(await screen.findByText(textos.fuera)).toBeTruthy();
    expect(screen.queryAllByRole('tab')).toEqual([]);
    // Ni cómo te ven, ni salir: no hay nada en el menú.
    expect(boton(comun.masOpciones)).toBeNull();

    await pulsar(textos.quitarDeAqui);
    expect(await screen.findByText(textos.sinIglesia.texto)).toBeTruthy();
  });

  it('el nombre con el que le ven se cambia desde aquí', async () => {
    iglesia.entra(MARTA, null);
    montar();
    await delMenu(textos.comoTeVen);
    expect(await screen.findByText(textos.sinNombrePropio)).toBeTruthy();
    const guardar = () => screen.getByRole('button', { name: comun.guardar });
    expect(guardar().props.accessibilityState).toMatchObject({ disabled: true });

    // Salir con algo escrito pregunta antes, y descartar no lo guarda.
    await escribir(textos.campoNombre, 'Otra cosa');
    await pulsar(comun.cerrar);
    await pulsar(es.salida.salir);
    expect(await laIglesia()).toBeTruthy();
    expect(miMembresia()?.display_name).toBeNull();

    await delMenu(textos.comoTeVen);
    await escribir(textos.campoNombre, 'Marta R.');
    await pulsar(comun.guardar);

    expect(await laIglesia()).toBeTruthy();
    expect(miMembresia()?.display_name).toBe('Marta R.');
    await delMenu(textos.comoTeVen);
    expect(await screen.findByDisplayValue('Marta R.')).toBeTruthy();
    expect(screen.getByText(textos.ayudaNombre)).toBeTruthy();
  });
});

describe('más de una iglesia', () => {
  it('se pasa de una a otra, y cada una enseña lo suyo', async () => {
    estaDentro();
    conOtra();
    iglesia.grupo('g1', 'Jóvenes');
    conEvento();
    conEvento({ id: 'evento-2', church_id: 'iglesia-2', title: 'Comida de vecinos' });
    montar();

    expect(await laIglesia()).toBeTruthy();
    expect(await screen.findByText('Vigilia de oración')).toBeTruthy();
    expect(screen.queryByText('Comida de vecinos')).toBeNull();
    await ver('grupos');
    await pulsar('La otra iglesia');

    expect(await screen.findByRole('header', { name: 'La otra iglesia' })).toBeTruthy();
    expect(await screen.findByText('Comida de vecinos')).toBeTruthy();
    expect(screen.queryByText('Vigilia de oración')).toBeNull();
    expect(await screen.findByText(textos.grupos.ninguno)).toBeTruthy();
    expect(boton('Iglesia de prueba')).toBeTruthy();
  });

  it('se ve primero en la que se está de verdad, y la otra dice cómo va', async () => {
    conOtra('pending');
    estaDentro();
    montar();

    expect(await laIglesia()).toBeTruthy();
    await ver('grupos');
    const otra = await screen.findByRole('button', { name: 'La otra iglesia' });
    expect(otra.props.accessibilityHint).toBe(textos.esperando);
  });

  it('unirse a otra no saca de la que se está, y se puede dejar para luego', async () => {
    estaDentro();
    conOtra();
    iglesia.datos.membresias.pop();
    montar();
    await ver('grupos');
    await pulsar(textos.otra.titulo);
    expect(await screen.findByText(textos.otra.texto)).toBeTruthy();
    await conCodigo();
    await escribir(textos.campoCodigo, 'la-otra');
    await pulsar(comun.volver);
    await pulsar(comun.volver);
    expect(await laIglesia()).toBeTruthy();

    await pulsar(textos.otra.titulo);
    await conCodigo();
    // Lo que se dejó a medias no vuelve solo.
    expect((await screen.findByLabelText(textos.campoCodigo)).props.value).toBe('');
    await buscar('la-otra');
    await pulsar(textos.unirse);

    // Se queda viendo la que acaba de pedir.
    expect(await screen.findByRole('header', { name: 'La otra iglesia' })).toBeTruthy();
    expect(screen.getByText(textos.solicitudEnviada)).toBeTruthy();
    await pulsar('Iglesia de prueba');
    expect(await laIglesia()).toBeTruthy();
    expect(await screen.findByRole('tab', { name: textos.partes.grupos })).toBeTruthy();
  });

  it('con el código de una en la que ya se está se dice, y no se pide otra vez', async () => {
    estaDentro();
    montar();
    await ver('grupos');
    await pulsar(textos.otra.titulo);
    await conCodigo();
    await buscar(CODIGO);

    expect(await screen.findByText(textos.yaEstas)).toBeTruthy();
    expect(boton(textos.unirse)).toBeNull();
  });
});

describe('contestar a quien lo pide', () => {
  beforeEach(() => {
    estaDentro('leader');
    iglesia.entra('ana', 'Ana');
    iglesia.datos.membresias.push({
      id: 'de-pablo',
      church_id: 'iglesia-1',
      user_id: 'pablo',
      role: 'member',
      membership_status: 'pending',
      joined_at: null,
      display_name: 'Pablo',
    });
    iglesia.datos.mentorias.push({
      id: 'de-ana',
      church_id: 'iglesia-1',
      mentor_user_id: MARTA,
      mentee_user_id: 'ana',
      status: 'pending',
    });
  });
  const QUIERE_ENTRAR = 'Quiere entrar en Iglesia de prueba';
  const { solicitudes, mentorias } = textos;

  it('en la portada es un renglón: quiénes esperan y, si es una persona, qué pide', async () => {
    montar();
    await screen.findByText(solicitudes.titulo);
    expect(boton(solicitudes.titulo)?.props.accessibilityHint).toBe('Pablo y Ana');
    expect(boton(solicitudes.titulo)?.props.accessibilityValue?.text).toBe('2');
    expect(boton(solicitudes.aceptar)).toBeNull();

    await pulsar(solicitudes.titulo);
    fireEvent.press((await screen.findAllByRole('button', { name: solicitudes.aceptar }))[0]!);
    await esperarQueSeVaya(() => screen.queryByText(QUIERE_ENTRAR));
    await pulsar(comun.volver);
    await waitFor(() =>
      expect(boton(solicitudes.titulo)?.props.accessibilityHint).toBe(
        `Ana · ${solicitudes.pide.acompanamiento}`,
      ),
    );
  });

  it('se ve quién y qué, y cada respuesta es de una sola', async () => {
    montar();
    await pulsar(solicitudes.titulo);
    expect(await screen.findByText(QUIERE_ENTRAR)).toBeTruthy();
    expect(screen.getByText(solicitudes.pide.acompanamiento)).toBeTruthy();

    // Con el lector de pantalla, de quién es cada botón.
    const deQuien = (nombre: string) =>
      screen.getAllByRole('button', { name: nombre }).map((uno) => uno.props.accessibilityHint);
    expect(deQuien(solicitudes.aceptar)).toEqual(['Pablo', 'Ana']);

    fireEvent.press(screen.getAllByRole('button', { name: solicitudes.aceptar })[0]!);
    await esperarQueSeVaya(() => screen.queryByText(QUIERE_ENTRAR));
    await pulsar(solicitudes.noAceptar);
    await pulsar(solicitudes.noAceptarSi);
    await esperarQueSeVaya(() => screen.queryByText(solicitudes.titulo));
    // Contestada la última, se está otra vez en la iglesia, sin nada que esperar.
    expect(screen.getByRole('tab', { name: textos.partes.peticiones })).toBeTruthy();

    expect(iglesia.datos.membresias.find((una) => una.user_id === 'pablo')?.membership_status).toBe(
      'active',
    );
    expect(iglesia.datos.mentorias[0]?.status).toBe('rejected');
  });

  it('decir que no se pregunta antes: un dedo que se va no deja a nadie fuera', async () => {
    montar();
    await pulsar(solicitudes.titulo);
    await screen.findByText(QUIERE_ENTRAR);
    fireEvent.press(screen.getAllByRole('button', { name: solicitudes.noAceptar })[0]!);
    expect(await screen.findByText(solicitudes.noAceptarQuePasa)).toBeTruthy();
    // Solo en la suya: a la otra persona todavía se le puede contestar.
    expect(boton(solicitudes.aceptar)?.props.accessibilityHint).toBe('Ana');

    await pulsar(comun.cancelar);
    expect(screen.queryByText(solicitudes.noAceptarQuePasa)).toBeNull();
    expect(screen.getAllByRole('button', { name: solicitudes.aceptar })).toHaveLength(2);
    expect(iglesia.datos.membresias.find((una) => una.user_id === 'pablo')?.membership_status).toBe(
      'pending',
    );
  });

  it('un acompañamiento aceptado pasa a verse en «Grupos», y se puede terminar', async () => {
    const alLlevarSuProceso = jest.fn();
    montar({}, {}, { alLlevarSuProceso });
    await pulsar(solicitudes.titulo);
    await screen.findByText(solicitudes.pide.acompanamiento);
    fireEvent.press(screen.getAllByRole('button', { name: solicitudes.aceptar })[1]!);
    await esperarQueSeVaya(() => screen.queryByText(solicitudes.pide.acompanamiento));
    await pulsar(comun.volver);

    await ver('grupos');
    expect(await screen.findByText(mentorias.comoMentor)).toBeTruthy();
    await pulsar(mentorias.llevarSuProceso);
    expect(alLlevarSuProceso).toHaveBeenCalledWith('de-ana');
    await pulsar(mentorias.terminar);
    expect(await screen.findByText(mentorias.terminarComoMentor)).toBeTruthy();
    await pulsar(mentorias.terminarSi);
    await waitFor(() => expect(iglesia.datos.mentorias[0]?.status).toBe('ended'));
  });
});

describe('grupos', () => {
  const { grupos } = textos;
  beforeEach(() => {
    estaDentro();
    iglesia.grupo('g1', 'Jóvenes');
  });

  it('se pide entrar, se espera y se sale', async () => {
    montar();
    await ver('grupos');
    await pulsar(grupos.pedir);
    expect(await screen.findByText(textos.esperando)).toBeTruthy();

    iglesia.datos.deGrupo[0]!.status = 'active';
    screen.unmount();
    montar();
    await ver('grupos');
    expect(await screen.findByText(grupos.dentro)).toBeTruthy();
    await pulsar(grupos.salir);
    expect(await screen.findByText(grupos.salirQuePasa)).toBeTruthy();
    await pulsar(grupos.salirSi);

    expect(await screen.findByRole('button', { name: grupos.pedir })).toBeTruthy();
    expect(iglesia.datos.deGrupo[0]?.status).toBe('left');
  });

  it('lo que se ha pedido se puede retirar mientras no contesten', async () => {
    montar();
    await ver('grupos');
    await pulsar(grupos.pedir);
    await pulsar(textos.retirarSolicitud);
    expect(await screen.findByRole('button', { name: grupos.pedir })).toBeTruthy();
  });
});

describe('eventos', () => {
  const { eventos } = textos;
  const IR = `${eventos.ir}: Vigilia de oración`;
  const VAS = `${eventos.vas}: Vigilia de oración`;

  it('el próximo va arriba, se esté donde se esté, y apuntarse va en los dos sentidos', async () => {
    estaDentro();
    conEvento({ location: 'Salón principal' });
    montar();

    expect(await screen.findByText('Salón principal')).toBeTruthy();
    expect(screen.getByText('Martes, 14:00')).toBeTruthy();
    await pulsar(IR);
    await waitFor(() => expect(iglesia.datos.inscripciones).toHaveLength(1));
    const vas = await screen.findByRole('button', { name: VAS });
    expect(vas.props.accessibilityHint).toBe(eventos.anular);
    await ver('grupos');
    await pulsar(VAS);
    await waitFor(() => expect(iglesia.datos.inscripciones).toHaveLength(0));
  });

  it('los demás están en «Eventos», contando de qué van; los que ya pasaron, en ningún sitio', async () => {
    estaDentro();
    conEvento({ id: 'ayer', title: 'Retiro', starts_at: '2026-08-28T19:00:00.000Z' });
    conEvento();
    conEvento({
      id: 'evento-2',
      title: 'Comida de vecinos',
      description: 'Trae algo para compartir.',
      starts_at: '2026-09-12T17:00:00.000Z',
    });
    montar();
    await screen.findByText('Vigilia de oración');
    expect(screen.queryByText('Comida de vecinos')).toBeNull();
    await ver('eventos');

    expect(await screen.findByText('Trae algo para compartir.')).toBeTruthy();
    expect(screen.getByText(eventos.masAdelante)).toBeTruthy();
    expect(screen.getByText(eventos.enTuAgenda)).toBeTruthy();
    expect(screen.getAllByText('Vigilia de oración')).toHaveLength(1);
    expect(screen.queryByText('Retiro')).toBeNull();
  });

  it('antes de apuntarse se dice quién se entera', async () => {
    estaDentro();
    conEvento();
    montar();
    expect(await screen.findByText(eventos.quienLoVe)).toBeTruthy();
    expect(boton(IR)?.props.accessibilityHint).toBe(eventos.quienLoVe);
  });

  it('con aforo se dice cuántas plazas quedan, y si se llena mientras tanto, también', async () => {
    estaDentro();
    conEvento({ capacity: 1 });
    montar();
    expect(await screen.findByText('Queda 1 plaza')).toBeTruthy();
    // Alguien se adelanta con la pantalla ya abierta.
    iglesia.datos.inscripciones.push({
      id: 'de-ana',
      event_id: 'evento-1',
      user_id: 'ana',
      status: 'registered',
    });
    await pulsar(IR);

    expect(await screen.findByText(textos.errores.eventoLleno)).toBeTruthy();
    expect(await screen.findByText(eventos.sinPlazas)).toBeTruthy();
    const lleno = screen.getByRole('button', { name: `${eventos.lleno}: Vigilia de oración` });
    expect(lleno.props.accessibilityState?.disabled).toBe(true);
    expect(iglesia.datos.inscripciones).toHaveLength(1);
  });

  it('con la plaza ya ocupada, que esté lleno no impide dejarla', async () => {
    estaDentro();
    conEvento({ capacity: 1 });
    montar();
    await pulsar(IR);
    expect(await screen.findByText(eventos.sinPlazas)).toBeTruthy();
    await pulsar(VAS);
    expect(await screen.findByText('Queda 1 plaza')).toBeTruthy();
  });

  it('si no se sabe cuántas quedan, se dice para cuántas personas es', async () => {
    estaDentro();
    conEvento({ capacity: 40 });
    montar({ plazasLibres: async () => Promise.reject(errorDeRed()) });
    expect(await screen.findByText('Para 40 personas')).toBeTruthy();
    expect(boton(IR)).toBeTruthy();
  });

  it('si se cancela algo a lo que se iba, se dice, y se puede quitar', async () => {
    estaDentro();
    conEvento({ status: 'cancelled', capacity: 5 });
    iglesia.datos.inscripciones.push({
      id: 'mia',
      event_id: 'evento-1',
      user_id: MARTA,
      status: 'registered',
    });
    montar();
    expect(await screen.findByText(eventos.cancelado)).toBeTruthy();
    expect(screen.queryByText(/plaza/)).toBeNull();
    await pulsar(`${eventos.quitar}: Vigilia de oración`);
    await esperarQueSeVaya(() => screen.queryByText('Vigilia de oración'));
  });

  it('sin ninguno se dice dónde saldrán', async () => {
    estaDentro();
    montar();
    await ver('eventos');
    expect(await screen.findByText(eventos.sinEventos)).toBeTruthy();
  });
});

describe('acompañamiento', () => {
  const { mentorias } = textos;

  it('se le pide a alguien con un encargo, y espera a que conteste', async () => {
    estaDentro();
    iglesia.entra('elisa', 'Elisa', 'mentor');
    iglesia.entra('ana', 'Ana');
    montar();
    await ver('grupos');

    await pulsar(mentorias.pedir);
    const elisa = await screen.findByRole('button', { name: 'Elisa' });
    expect(elisa.props.accessibilityHint).toBe(textos.roles.mentor);
    expect(boton('Ana')).toBeNull();
    await pulsar('Elisa');

    expect(await screen.findByText(mentorias.pedida)).toBeTruthy();
    expect(iglesia.datos.mentorias[0]).toMatchObject({ status: 'pending', mentee_user_id: MARTA });

    // Ya se le ha pedido: no se ofrece otra vez.
    await pulsar(mentorias.pedir);
    expect(await screen.findByText(mentorias.nadie)).toBeTruthy();
  });

  it('terminarlo es cosa de una sola persona, y se cuenta qué deja de verse', async () => {
    estaDentro();
    conMentora();
    montar();
    await ver('grupos');

    expect(await screen.findByText(mentorias.comoAcompanado)).toBeTruthy();
    await pulsar(mentorias.terminar);
    expect(await screen.findByText(mentorias.terminarComoAcompanado)).toBeTruthy();
    await pulsar(mentorias.terminarSi);

    await waitFor(() => expect(iglesia.datos.mentorias[0]?.status).toBe('ended'));
  });

  it('desde ahí se sigue: quien es acompañado a lo suyo, y quien acompaña a su lista', async () => {
    estaDentro();
    conMentora();
    const alAbrirMiProceso = jest.fn();
    const alLlevarSuProceso = jest.fn();
    montar({}, {}, { alAbrirMiProceso, alLlevarSuProceso });
    await ver('grupos');
    await pulsar(mentorias.abrirMiProceso);
    expect(alAbrirMiProceso).toHaveBeenCalledWith(iglesia.datos.mentorias[0]?.id);
    // De las suyas no lleva ninguna: no se le ofrece llevar el proceso de quien le acompaña.
    expect(boton(mentorias.llevarSuProceso)).toBeNull();
  });

  it('fuera ya de la iglesia, el que quedara se ve y se puede terminar', async () => {
    estaDentro();
    miMembresia()!.membership_status = 'inactive';
    conMentora();
    montar();

    expect(await screen.findByText(mentorias.comoAcompanado)).toBeTruthy();
    expect(boton(mentorias.pedir)).toBeNull();
    await pulsar(mentorias.terminar);
    await pulsar(mentorias.terminarSi);
    await waitFor(() => expect(iglesia.datos.mentorias[0]?.status).toBe('ended'));
  });
});

/** Alguien comparte con Marta, con toda la iglesia. */
const comparte = async (quien: string, titulo: string): Promise<void> => {
  const peticionId = generarUuidDesde(titulo);
  iglesia.datos.nube.add(peticionId);
  await compartirPeticion(iglesia.para(quien).comparticion, {
    usuarioId: quien,
    peticionId,
    contenido: { titulo, detalle: 'Que lleguen bien.' },
    camino: { via: 'church', id: 'iglesia-1' },
    personas: [{ usuarioId: MARTA, publicaBase64: parDeCompartir().publicaBase64 }],
    caducaEn: null,
    subir: async () => undefined,
  });
};
/** Abre las opciones de una de las que se reciben, por su título. */
const abrir = (titulo: string): Promise<void> => pulsar(`${comun.masOpciones}: ${titulo}`);

describe('las peticiones que comparten otras personas', () => {
  const deAna = (titulo: string): Promise<void> => comparte('ana', titulo);

  beforeEach(() => {
    estaDentro();
    iglesia.entra('ana', 'Ana');
  });

  it('se leen aquí, con quién y por dónde', async () => {
    await deAna('Por el viaje');
    montar();

    expect(await screen.findByText('Por el viaje')).toBeTruthy();
    expect(screen.getByText('Que lleguen bien.')).toBeTruthy();
    expect(screen.getByText(/^Ana · /)).toBeTruthy();
    await abrir('Por el viaje');
    expect(await screen.findByText(recibidas.por.church)).toBeTruthy();
  });

  it('sin ninguna, se dice dónde aparecerán', async () => {
    montar();
    expect(await screen.findByText(recibidas.ninguna)).toBeTruthy();
  });

  it('las que no se abren se cuentan, y no parece que no haya ninguna', async () => {
    await deAna('Por el viaje');
    const [copia] = iglesia.datos.copias;
    const otra = derivarParDeCompartir(generarClaveMaestra()).publicaBase64;
    iglesia.datos.copias = [{ ...copia!, encrypted_content_key: otra }];
    montar();

    expect(await screen.findByText('Hay 1 que este dispositivo no puede abrir.')).toBeTruthy();
    expect(screen.queryByText(recibidas.ninguna)).toBeNull();
  });

  it('se apunta que se está orando por una, y no sale de este teléfono', async () => {
    await deAna('Por el viaje');
    const antes = JSON.stringify(iglesia.datos);
    montar();
    expect(await screen.findByText(recibidas.soloTuLoSabes)).toBeTruthy();
    await pulsar('Orar por Ana');

    const puesto = await screen.findByRole('button', { name: recibidas.orando });
    expect(puesto.props.accessibilityHint).toBe(recibidas.dejarDeOrar);
    expect(servidor.filas()).toEqual([]);
    expect(JSON.stringify(iglesia.datos)).toBe(antes);

    // Sigue puesto al volver, y se quita igual.
    screen.unmount();
    montar();
    await pulsar(recibidas.orando);
    expect(await screen.findByRole('button', { name: 'Orar por Ana' })).toBeTruthy();
  });
});

describe('no querer recibir', () => {
  beforeEach(async () => {
    estaDentro();
    iglesia.entra('ana', 'Ana', 'mentor');
    iglesia.entra('pablo', 'Pablo');
    iglesia.datos.claves.set('ana', parDeCompartir().publicaBase64);
    await comparte('ana', 'Por el viaje');
    await comparte('pablo', 'Por la mudanza');
    await comparte('ana', 'Por el examen');
  });
  const titulos = (): readonly string[] =>
    ['Por el examen', 'Por la mudanza', 'Por el viaje'].filter(
      (titulo) => screen.queryByText(titulo) !== null,
    );
  const quitar = async (titulo: string): Promise<void> => {
    await abrir(titulo);
    await pulsar(recibidas.quitar);
    await pulsar(recibidas.quitarSi);
  };
  const dejar = async (titulo: string): Promise<void> => {
    await abrir(titulo);
    await pulsar(recibidas.dejar);
    await pulsar(recibidas.dejarSi);
  };
  const MOTIVO = `${recibidas.motivo}: ${recibidas.motivos.other}`;

  it('las opciones están, pero no son lo primero que se ve', async () => {
    montar();
    expect(await screen.findByText('Por la mudanza')).toBeTruthy();
    expect(boton(recibidas.quitar)).toBeNull();
    await abrir('Por la mudanza');
    expect(await screen.findByRole('button', { name: recibidas.quitar })).toBeTruthy();
    await pulsar(comun.cerrar);
    expect(boton(recibidas.quitar)).toBeNull();
  });

  it('cerrar una pregunta vuelve a las opciones, sin hacer nada', async () => {
    montar();
    await abrir('Por la mudanza');
    await pulsar(recibidas.dejar);
    expect(await screen.findByText(recibidas.dejarPregunta)).toBeTruthy();
    await pulsar(comun.cerrar);
    expect(await screen.findByRole('button', { name: recibidas.quitar })).toBeTruthy();
    expect(iglesia.datos.bloqueos).toEqual([]);
  });

  it('quitar una se avisa antes, y no quita las demás de esa persona', async () => {
    montar();
    await abrir('Por el viaje');
    await pulsar(recibidas.quitar);
    expect(await screen.findByText(recibidas.quitarPregunta)).toBeTruthy();
    expect(iglesia.datos.quitadas.size).toBe(0);
    await pulsar(recibidas.quitarSi);

    expect(await screen.findByText(recibidas.hecho.quitar)).toBeTruthy();
    expect(titulos()).toEqual(['Por el examen', 'Por la mudanza']);
    await pulsar(comun.masOpciones);
    expect(boton(sinRecibir.titulo)).toBeNull();
  });

  it('dejar de recibir quita todo lo de esa persona, y se puede deshacer', async () => {
    const { mentorias } = textos;
    iglesia.datos.mentorias.push({
      id: 'mentoria-1',
      church_id: 'iglesia-1',
      mentor_user_id: 'ana',
      mentee_user_id: MARTA,
      status: 'active',
    });
    montar();
    await abrir('Por el viaje');
    await pulsar(recibidas.dejar);
    // Todo lo que va a pasar, antes de que pase.
    expect(await screen.findByText(recibidas.dejarPregunta)).toBeTruthy();
    await pulsar(recibidas.dejarSi);

    expect(await screen.findByText(recibidas.hecho.dejarDeRecibir)).toBeTruthy();
    expect(titulos()).toEqual(['Por la mudanza']);

    // El acompañamiento ha terminado, y no se propone pedírselo otra vez.
    await ver('grupos');
    expect(screen.queryByText(mentorias.comoAcompanado)).toBeNull();
    await pulsar(mentorias.pedir);
    expect(await screen.findByText(mentorias.nadie)).toBeTruthy();
    await ver('peticiones');

    await delMenu(sinRecibir.titulo);
    expect(await screen.findByText('Ana')).toBeTruthy();
    await pulsar(sinRecibir.volver);
    expect(await screen.findByText(sinRecibir.nadie)).toBeTruthy();
    await pulsar(comun.volver);
    expect(await screen.findByText(recibidas.hecho.volverARecibir)).toBeTruthy();
    expect(titulos()).toHaveLength(3);
    expect(iglesia.datos.bloqueos).toEqual([]);
  });

  it('quien envía no nota nada, y quien recibe no la ve', async () => {
    montar();
    await dejar('Por el viaje');
    await screen.findByText(recibidas.hecho.dejarDeRecibir);

    const { comparticion } = iglesia.para('ana');
    const aQuien = await comparticion.destinatarios({ via: 'church', id: 'iglesia-1' });
    expect(aQuien.map((una) => una.user_id)).toContain(MARTA);
    await comparte('ana', 'Por mi hermano');
    const suya = generarUuidDesde('Por mi hermano');
    expect(iglesia.datos.copias.some((una) => una.prayer_id === suya)).toBe(true);
    const mia = iglesia.para(MARTA).comparticion;
    expect((await mia.recibidas(MARTA)).map((una) => una.prayer_id)).toEqual([
      generarUuidDesde('Por la mudanza'),
    ]);
    // Y al revés: a Ana no se le envía.
    expect(
      (await mia.destinatarios({ via: 'church', id: 'iglesia-1' })).map((una) => una.user_id),
    ).toEqual(['pablo']);
  });

  it('avisar dice qué llega y qué no, y pide un motivo', async () => {
    montar();
    await abrir('Por el viaje');
    await pulsar(recibidas.avisar);

    expect(await screen.findByText(recibidas.avisarNota)).toBeTruthy();
    expect(screen.getByText(recibidas.avisarUrgencia)).toBeTruthy();
    const enviar = () => screen.getByRole('button', { name: recibidas.avisarSi });
    expect(enviar().props.accessibilityState).toMatchObject({ disabled: true });
    await pulsar(`${recibidas.motivo}: ${recibidas.motivos.fraud}`);
    await pulsar(recibidas.avisarSi);

    expect(await screen.findByText(recibidas.hecho.avisar)).toBeTruthy();
    expect(iglesia.datos.avisos).toEqual([{ de: MARTA, sobre: 'ana', motivo: 'fraud' }]);
    // De entrada se deja también de recibir.
    expect(titulos()).toEqual(['Por la mudanza']);
    await delMenu(sinRecibir.titulo);
    expect(await screen.findByText('Ana')).toBeTruthy();
  });

  it('se puede avisar de una y seguir recibiendo de esa persona', async () => {
    montar();
    await abrir('Por el viaje');
    await pulsar(recibidas.avisar);
    await pulsar(MOTIVO);
    fireEvent(screen.getByRole('switch', { name: recibidas.avisarDejar }), 'valueChange', false);
    await pulsar(recibidas.avisarSi);

    await screen.findByText(recibidas.hecho.avisar);
    expect(titulos()).toEqual(['Por el examen', 'Por la mudanza']);
    expect(iglesia.datos.bloqueos).toEqual([]);
  });

  it('la confirmación se va al hacer otra cosa: ya no habla de lo último', async () => {
    iglesia.grupo('g1', 'Jóvenes');
    montar();
    await quitar('Por la mudanza');
    await screen.findByText(recibidas.hecho.quitar);
    await ver('grupos');
    await esperarQueSeVaya(() => screen.queryByText(recibidas.hecho.quitar));

    await ver('peticiones');
    await quitar('Por el viaje');
    await screen.findByText(recibidas.hecho.quitar);
    // Lo que se hace, no solo cambiar de sitio.
    await delMenu(textos.comoTeVen);
    await escribir(textos.campoNombre, 'Marta R.');
    await pulsar(comun.guardar);
    expect(await laIglesia()).toBeTruthy();
    expect(screen.queryByText(recibidas.hecho.quitar)).toBeNull();
  });

  it('no se dice que está hecho con la oración todavía delante', async () => {
    const { recibidas: traer } = iglesia.para(MARTA).comparticion;
    let soltar: () => void = () => undefined;
    let veces = 0;
    montar(
      {},
      {
        recibidas: async (id) => {
          veces += 1;
          if (veces > 1) await new Promise<void>((seguir) => (soltar = seguir));
          return traer(id);
        },
      },
    );
    await quitar('Por el viaje');
    await waitFor(() => expect(veces).toBe(2));
    expect(screen.queryByText(recibidas.hecho.quitar)).toBeNull();

    await act(async () => soltar());
    expect(await screen.findByText(recibidas.hecho.quitar)).toBeTruthy();
    expect(titulos()).toEqual(['Por el examen', 'Por la mudanza']);
  });

  it('un fallo se dice ya, sin esperar a traerlo todo otra vez', async () => {
    const { recibidas: traer } = iglesia.para(MARTA).comparticion;
    let veces = 0;
    montar(
      {},
      {
        // Sin red, volver a preguntar tarda en rendirse.
        recibidas: (id) => ((veces += 1) === 1 ? traer(id) : new Promise(() => undefined)),
        dejarDeRecibir: () => Promise.reject(errorDeRed()),
      },
    );
    await dejar('Por el viaje');

    expect(await screen.findByText(es.errores.cuenta.sinConexion)).toBeTruthy();
    expect(veces).toBe(2);
  });

  it('si no sale, sigue ahí con lo elegido y no se dice que se ha hecho', async () => {
    montar({}, { avisarDeAbuso: () => Promise.reject(errorDeRed()) });
    await abrir('Por el viaje');
    await pulsar(recibidas.avisar);
    await pulsar(MOTIVO);
    await pulsar(recibidas.avisarSi);

    expect(await screen.findByText(es.errores.cuenta.sinConexion)).toBeTruthy();
    expect(screen.getByRole('button', { name: MOTIVO }).props.accessibilityState).toMatchObject({
      selected: true,
    });
    await pulsar(comun.cerrar);
    expect(await screen.findByText('Por el viaje')).toBeTruthy();
    expect(screen.queryByText(recibidas.hecho.avisar)).toBeNull();
    expect(titulos()).toHaveLength(3);
  });

  it('de quien ya no está en la iglesia no se sabe el nombre, y se puede volver a recibir', async () => {
    iglesia.datos.bloqueos.push({ de: MARTA, a: 'alguien-que-se-fue' });
    montar();
    await screen.findByText('Por el viaje');
    await delMenu(sinRecibir.titulo);
    expect(await screen.findByText(sinRecibir.sinNombre)).toBeTruthy();
    expect(screen.queryByText(/alguien-que-se-fue/)).toBeNull();
    await pulsar(sinRecibir.volver);
    await waitFor(() => expect(iglesia.datos.bloqueos).toEqual([]));
  });

  it('si no se sabe de quién no se recibe, se dice', async () => {
    montar({}, { sinRecibirDe: () => Promise.reject(errorDeRed()) });
    expect(await screen.findByText('Por el viaje')).toBeTruthy();
    expect(await screen.findByRole('button', { name: comun.reintentar })).toBeTruthy();
  });
});

describe('cuando no hay conexión', () => {
  const SIN_CONEXION = es.errores.cuenta.sinConexion;
  /** Falla mientras no se diga lo contrario. */
  const red = { caida: true };
  const conRed =
    <P extends readonly unknown[], R>(de: (...args: P) => Promise<R>) =>
    async (...args: P): Promise<R> => {
      if (red.caida) throw errorDeRed();
      return de(...args);
    };

  beforeEach(() => {
    red.caida = true;
    conEvento();
  });

  it('no poder buscar no es que no exista', async () => {
    montar({ buscarPorCodigo: conRed(repositorio().buscarPorCodigo) });
    await conCodigo();
    await buscar(CODIGO);

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    expect(screen.queryByText(textos.noEncontrada)).toBeNull();

    red.caida = false;
    await pulsar(textos.buscar);
    expect(await screen.findByRole('button', { name: textos.unirse })).toBeTruthy();
    expect(screen.queryByText(SIN_CONEXION)).toBeNull();
  });

  it('una búsqueda que falla no deja en pantalla lo que dio la anterior', async () => {
    red.caida = false;
    montar({ buscarPorCodigo: conRed(repositorio().buscarPorCodigo) });
    await conCodigo();
    await buscar('no-existe');
    await screen.findByText(textos.noEncontrada);

    red.caida = true;
    await pulsar(textos.buscar);

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    expect(screen.queryByText(textos.noEncontrada)).toBeNull();
  });

  it('escribir otro código quita el aviso', async () => {
    montar({ buscarPorCodigo: conRed(repositorio().buscarPorCodigo) });
    await conCodigo();
    await buscar(CODIGO);
    await screen.findByText(SIN_CONEXION);

    await escribir(textos.campoCodigo, 'otra');

    expect(screen.queryByText(SIN_CONEXION)).toBeNull();
  });

  it('un código mal escrito dice qué le pasa', async () => {
    montar();
    await conCodigo();
    await buscar('¿¡!?');

    expect(await screen.findByText(textos.errores.codigoInvalido)).toBeTruthy();
    expect(screen.queryByText(textos.noEncontrada)).toBeNull();
  });

  it('pedir unirse conserva la iglesia encontrada para repetirlo', async () => {
    montar({ solicitarIngreso: conRed(repositorio().solicitarIngreso) });
    await conCodigo();
    await buscar(CODIGO);
    await pulsar(textos.unirse);

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    red.caida = false;
    await pulsar(textos.unirse);
    expect(await screen.findByText(textos.solicitudEnviada)).toBeTruthy();
  });

  it.each([
    { que: textos.eventos.ir, si: null, en: 'peticiones', metodo: 'inscribirse' },
    { que: textos.grupos.pedir, si: null, en: 'grupos', metodo: 'pedirGrupo' },
    {
      que: textos.mentorias.terminar,
      si: textos.mentorias.terminarSi,
      en: 'grupos',
      metodo: 'terminarMentoria',
    },
  ] as const)('«$que» se avisa y no parece hecho', async ({ que, si, en, metodo }) => {
    estaDentro();
    conMentora();
    iglesia.grupo('g1', 'Jóvenes');
    montar({ [metodo]: conRed(repositorio()[metodo] as () => Promise<never>) });
    await ver(en);
    const nombre = metodo === 'inscribirse' ? `${que}: Vigilia de oración` : que;
    const hacerlo = async (): Promise<void> => {
      await pulsar(nombre);
      if (si !== null) await pulsar(si);
    };
    await hacerlo();

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    expect(boton(nombre)).toBeTruthy();

    red.caida = false;
    await hacerlo();
    await esperarQueSeVaya(() => boton(nombre));
    expect(screen.queryByText(SIN_CONEXION)).toBeNull();
  });

  it('salir que no sale deja la pregunta delante, con lo que ha pasado', async () => {
    estaDentro();
    montar({ abandonar: conRed(repositorio().abandonar) });
    await delMenu(textos.abandonar);
    await pulsar(textos.abandonarSi);

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    expect(screen.getByText(textos.abandonarQuePasa)).toBeTruthy();
    expect(miMembresia()?.membership_status).toBe('active');

    red.caida = false;
    await pulsar(textos.abandonarSi);
    expect(await screen.findByText(textos.sinIglesia.texto)).toBeTruthy();
  });

  it('sin iglesia también se puede volver a recibir de alguien', async () => {
    iglesia.datos.bloqueos.push({ de: MARTA, a: 'alguien' });
    montar();
    await pulsar(sinRecibir.titulo);
    // Se empezó con un código, y ninguna iglesia dice cómo se llama.
    expect(await screen.findByText(sinRecibir.sinNombre)).toBeTruthy();
    await pulsar(sinRecibir.volver);
    expect(await screen.findByText(sinRecibir.nadie)).toBeTruthy();
    expect(iglesia.datos.bloqueos).toEqual([]);
    await pulsar(comun.volver);
    expect(await screen.findByText(textos.sinIglesia.texto)).toBeTruthy();
    expect(boton(sinRecibir.titulo)).toBeNull();
  });

  it('un nombre que no se guarda sigue escrito', async () => {
    estaDentro();
    montar({ cambiarNombre: conRed(repositorio().cambiarNombre) });
    await delMenu(textos.comoTeVen);
    await escribir(textos.campoNombre, 'Marta R.');
    await pulsar(comun.guardar);

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    expect(screen.getByDisplayValue('Marta R.')).toBeTruthy();
  });

  it('no se le ofrece unirse, como si no tuviera iglesia, a quien no se ha podido preguntar', async () => {
    estaDentro();
    montar({ misMembresias: conRed(repositorio().misMembresias) });

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    expect(screen.queryByText(textos.sinIglesia.texto)).toBeNull();

    red.caida = false;
    await pulsar(comun.reintentar);
    expect(await laIglesia()).toBeTruthy();
  });

  it('al volver la conexión, reintentar una vez lo trae todo', async () => {
    estaDentro();
    montar({
      misMembresias: conRed(repositorio().misMembresias),
      mentorias: conRed(repositorio().mentorias),
    });
    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();

    red.caida = false;
    await pulsar(comun.reintentar);
    expect(await laIglesia()).toBeTruthy();
    expect(screen.queryByText(SIN_CONEXION)).toBeNull();
  });

  it.each([
    { que: 'los eventos', en: 'eventos', metodo: 'eventos', vacio: textos.eventos.sinEventos },
    { que: 'los grupos', en: 'grupos', metodo: 'grupos', vacio: textos.grupos.ninguno },
    {
      que: 'los acompañamientos',
      en: 'grupos',
      metodo: 'mentorias',
      vacio: textos.mentorias.aviso,
    },
  ] as const)('$que sin traer no son que no haya', async ({ en, metodo, vacio }) => {
    estaDentro();
    montar({ [metodo]: conRed(repositorio()[metodo] as () => Promise<never>) });
    await ver(en);

    expect(await screen.findByText(SIN_CONEXION)).toBeTruthy();
    expect(screen.queryByText(vacio)).toBeNull();
    // Lo demás sigue sirviendo.
    expect(await laIglesia()).toBeTruthy();

    red.caida = false;
    await pulsar(comun.reintentar);
    await esperarQueSeVaya(() => screen.queryByText(SIN_CONEXION));
  });
});

describe('los eventos para la agenda', () => {
  function Eventos({ repositorio: repo }: { readonly repositorio: RepositorioIglesia }) {
    const { eventos, sinCargar, buscando } = useEventosDeMisIglesias(repo);
    const titulos = eventos.map(({ titulo }) => titulo).join(', ');
    return (
      <>
        <Text>{`${sinCargar === null ? '' : 'faltan · '}${titulos}`}</Text>
        {buscando ? null : <Text>al día</Text>}
      </>
    );
  }
  const renderizarEventos = (repo: RepositorioIglesia = repositorio()) =>
    renderizar(
      <ProveedorSincronizacion
        usuarioId={MARTA}
        dispositivoId="dispositivo-1"
        construir={construir}
        sincronizarEnSegundoPlano={false}
      >
        <Eventos repositorio={repo} />
      </ProveedorSincronizacion>,
    );
  beforeEach(() => {
    conEvento();
    conEvento({ id: 'evento-2', church_id: 'iglesia-2', title: 'Comida de vecinos' });
  });

  it('son los de todas las iglesias en las que se está, y de las demás no', async () => {
    estaDentro();
    conOtra();
    const { unmount } = renderizarEventos();
    expect(await screen.findByText('Vigilia de oración, Comida de vecinos')).toBeTruthy();
    unmount();

    iglesia.datos.membresias.at(-1)!.membership_status = 'pending';
    renderizarEventos();
    expect(await screen.findByText('Vigilia de oración')).toBeTruthy();
  });

  it('si una no contesta, los de la otra salen igual y se sabe que faltan', async () => {
    estaDentro();
    conOtra();
    const { eventos } = repositorio();
    const repo: RepositorioIglesia = {
      ...repositorio(),
      eventos: (id) => (id === 'iglesia-2' ? Promise.reject(errorDeRed()) : eventos(id)),
    };
    renderizarEventos(repo);
    expect(await screen.findByText('faltan · Vigilia de oración')).toBeTruthy();
  });

  it('sin conexión siguen estando los de la última vez, y se dice que no están al día', async () => {
    estaDentro();
    renderizarEventos().unmount();
    renderizarEventos();
    expect(await screen.findByText('Vigilia de oración')).toBeTruthy();
    screen.unmount();

    // El teléfono se vuelve a abrir en el metro: no contesta nadie.
    const sinRed = () => Promise.reject(errorDeRed());
    renderizarEventos({ ...repositorio(), misMembresias: sinRed, eventos: sinRed });
    expect(await screen.findByText('faltan · Vigilia de oración')).toBeTruthy();
  });

  it('quien no está en ninguna iglesia no tiene de qué ser avisado sin conexión', async () => {
    const primera = renderizarEventos();
    await act(async () => undefined);
    primera.unmount();

    const sinRed = () => Promise.reject(errorDeRed());
    renderizarEventos({ ...repositorio(), misMembresias: sinRed, eventos: sinRed });
    await act(async () => undefined);
    expect(screen.queryByText(/faltan/)).toBeNull();
  });

  it('al salir de una iglesia, los suyos se olvidan también de este teléfono', async () => {
    estaDentro();
    renderizarEventos();
    expect(await screen.findByText('Vigilia de oración')).toBeTruthy();
    screen.unmount();

    miMembresia()!.membership_status = 'left';
    renderizarEventos();
    // Al principio tampoco están, porque aún no se han leído: no basta con no verlos.
    expect(await screen.findByText('al día')).toBeTruthy();
    expect(screen.queryByText('Vigilia de oración')).toBeNull();
    screen.unmount();

    const sinRed = () => Promise.reject(errorDeRed());
    renderizarEventos({ ...repositorio(), misMembresias: sinRed, eventos: sinRed });
    await act(async () => undefined);
    expect(screen.queryByText(/Vigilia de oración/)).toBeNull();
  });
});

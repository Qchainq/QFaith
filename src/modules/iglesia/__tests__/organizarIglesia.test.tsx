// Organizar la iglesia desde la aplicación, por pantalla: crearla, invitar y llevarla.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Share } from 'react-native';

import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import es from '@shared/i18n/locales/es.json';
import {
  bloquear,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import type { FilaEvento, RepositorioIglesia } from '@shared/services/supabase/repositorioIglesia';
import type { RepositorioOrganizarIglesia } from '@shared/services/supabase/repositorioOrganizarIglesia';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import {
  crearIglesiaEnMemoria,
  errorDeRed,
  type IglesiaEnMemoria,
} from '@shared/testing/iglesiaEnMemoria';
import { llaveDePrueba } from '@shared/testing/llave';
import { falloAlOrganizar, sinOrganizar } from '@shared/testing/organizarEnMemoria';
import { renderizar } from '@shared/testing/renderizar';

import { IglesiaContenedor, type PropsIglesiaContenedor } from '../screens/IglesiaContenedor';

const MARTA = 'usuario-marta';
const { iglesia: textos, comun, errores } = es;
const { organizar, persona, grupo: deGrupo, datos, evento: elEvento } = textos;
const { partes, evento: deEvento } = organizar;

const mockPerfil: { nombre: string | null } = { nombre: 'Marta' };
const mockAjustes = AJUSTES_POR_DEFECTO;
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  usePerfil: () => ({ data: mockPerfil }),
  useAjustes: () => ({ data: mockAjustes }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: () => undefined }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
}));

let iglesia: IglesiaEnMemoria;
let sincronizacion: Sincronizacion;

beforeEach(async () => {
  fingirHoy('2026-08-30T17:00:00.000Z');
  iglesia = crearIglesiaEnMemoria();
  bloquear();
  await olvidarDispositivo(MARTA);
  await inicializarCuenta({ usuarioId: MARTA, llave: llaveDePrueba() });
  useEstadoSesion
    .getState()
    .abrirSesion({ id: MARTA, correo: 'marta@ejemplo.invalid' }, 'dispositivo-1');
  sincronizacion = crearSincronizacionDePrueba({
    usuarioId: MARTA,
    remoto: crearServidorEnMemoria(),
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});
afterAll(() => useEstadoSesion.getState().cerrarSesion());

const construir = async () => sincronizacion;
const montar = ({
  repositorio = {},
  alOrganizar = {},
  servidor = (suyo) => suyo,
  ...props
}: {
  readonly repositorio?: Partial<RepositorioIglesia>;
  readonly alOrganizar?: Partial<RepositorioOrganizarIglesia>;
  readonly servidor?: (suyo: RepositorioOrganizarIglesia) => RepositorioOrganizarIglesia;
} & Pick<PropsIglesiaContenedor, 'porSeguir' | 'alRegresar'> = {}) => {
  const { iglesia: repo, comparticion, organizar: suyo } = iglesia.para(MARTA);
  return renderizar(
    <ProveedorSincronizacion
      usuarioId={MARTA}
      dispositivoId="dispositivo-1"
      construir={construir}
      sincronizarEnSegundoPlano={false}
    >
      <ProveedorNotificaciones servicio={crearServicioNotificaciones(puertoDePrueba().puerto)}>
        <IglesiaContenedor
          repositorio={{ ...repo, ...repositorio }}
          comparticion={comparticion}
          organizar={{ ...servidor(suyo), ...alOrganizar }}
          {...props}
        />
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );
};

const boton = (name: string | RegExp) => screen.queryByRole('button', { name });
const pulsar = async (name: string | RegExp): Promise<void> => {
  const uno = await screen.findByRole('button', { name });
  jest.setSystemTime(Date.now() + 1000);
  await act(async () => void fireEvent.press(uno));
};
const tocar = async (rol: 'tab' | 'radio' | 'switch' | 'checkbox', name: string | RegExp) => {
  const una = await screen.findByRole(rol, { name });
  jest.setSystemTime(Date.now() + 1000);
  await act(async () => void fireEvent.press(una));
};
const escribir = async (etiqueta: string | RegExp, texto: string): Promise<void> => {
  const campo = await screen.findByLabelText(etiqueta);
  await act(async () => void fireEvent.changeText(campo, texto));
};
const cabecera = (name: string) => screen.findByRole('header', { name });
/** Una fila: su nombre es el título, y a veces lleva detrás el detalle. */
const fila = (titulo: string): RegExp =>
  new RegExp(`^${titulo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
const enOrganizar = async (parte: keyof typeof partes): Promise<void> => {
  await pulsar(fila(organizar.titulo));
  await pulsar(fila(partes[parte].titulo));
};
const miembro = (id: string) => iglesia.datos.membresias.find((una) => una.user_id === id);
const conEvento = (extra: Partial<FilaEvento> & { readonly series_id?: string } = {}): void =>
  void iglesia.datos.eventos.push({
    id: 'evento-1',
    church_id: 'iglesia-1',
    title: 'Vigilia de oración',
    description: null,
    location: 'Salón 2',
    starts_at: '2026-09-01T19:00:00.000Z',
    ends_at: null,
    capacity: null,
    registration_required: true,
    status: 'scheduled',
    ...extra,
  });

describe('crear la iglesia', () => {
  const abrirla = async (nombre: string): Promise<void> => {
    await pulsar(fila(textos.puertas.crear.titulo));
    await escribir(textos.crear.nombre, nombre);
    await pulsar(textos.crear.boton);
  };

  it('son tres datos, y al acabar está el código en grande y por dónde seguir', async () => {
    montar();
    await pulsar(fila(textos.puertas.crear.titulo));
    // El nombre con el que le ven viene ya puesto.
    expect(await screen.findByDisplayValue('Marta')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: textos.crear.boton }).props.accessibilityState,
    ).toMatchObject({ disabled: true });
    await escribir(textos.crear.nombre, 'Iglesia Bíblica La Paz');
    await pulsar(textos.crear.boton);

    expect(await cabecera('Iglesia Bíblica La Paz')).toBeTruthy();
    expect(screen.getByText('iglesia-biblica-la-paz')).toBeTruthy();
    expect(miembro(MARTA)).toMatchObject({ role: 'administrator', display_name: 'Marta' });
    expect(boton(fila(textos.invitar.grupo))).toBeTruthy();
    expect(boton(fila(textos.invitar.evento))).toBeTruthy();

    await pulsar(textos.invitar.ir);
    expect(await screen.findByRole('tab', { name: textos.partes.grupos })).toBeTruthy();
  });

  it('la invitación dice qué aplicación es, de qué iglesia y qué hacer con el código', async () => {
    const compartir = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: Share.sharedAction, activityType: null });
    montar();
    await abrirla('El Olivo');
    await pulsar(textos.invitar.compartir);

    await waitFor(() => expect(compartir).toHaveBeenCalledTimes(1));
    const mensaje = JSON.stringify(compartir.mock.calls[0]?.[0]);
    for (const parte of ['El Olivo', 'Agenda de Líder', 'el-olivo', textos.puertas.codigo.titulo]) {
      expect(mensaje).toContain(parte);
    }
  });

  it('si el código está cogido se usa el que queda libre, sin preguntar nada', async () => {
    montar();
    await abrirla('Iglesia de prueba');
    expect(await screen.findByText('iglesia-de-prueba-2')).toBeTruthy();
  });

  it('sin conexión se dice, lo escrito se queda, y repetirlo no hace dos', async () => {
    const { crear } = iglesia.para(MARTA).organizar;
    let caidas = 1;
    montar({
      alOrganizar: {
        crear: async (nueva) => {
          // Se crea, y la respuesta se pierde por el camino.
          const creada = await crear(nueva);
          if (caidas > 0) {
            caidas -= 1;
            throw errorDeRed();
          }
          return creada;
        },
      },
    });
    await abrirla('El Olivo');
    expect(await screen.findByText(errores.cuenta.sinConexion)).toBeTruthy();
    expect(screen.getByDisplayValue('El Olivo')).toBeTruthy();

    await pulsar(textos.crear.boton);
    expect(await screen.findByText('el-olivo')).toBeTruthy();
    expect(iglesia.datos.iglesias.map(({ slug }) => slug)).toEqual([
      'iglesia-de-prueba',
      'el-olivo',
    ]);
  });

  it('con un servidor que todavía no sabe, se dice con calma y se puede entrar con un código', async () => {
    montar({ servidor: sinOrganizar });
    await pulsar(fila(textos.puertas.crear.titulo));
    expect(await screen.findByText(textos.todaviaNo.titulo)).toBeTruthy();

    await pulsar(comun.volver);
    await pulsar(fila(textos.puertas.codigo.titulo));
    expect(await screen.findByLabelText(textos.campoCodigo)).toBeTruthy();
  });

  it('desde el código se pasa directamente a crear el primer grupo', async () => {
    montar();
    await abrirla('El Olivo');
    await pulsar(fila(textos.invitar.grupo));
    await escribir(deGrupo.nombre, 'Jóvenes');
    await pulsar(comun.guardar);

    // Se ve el grupo, y de ahí se vuelve a todo lo que se puede organizar.
    expect(await cabecera('Jóvenes')).toBeTruthy();
    await pulsar(comun.volver);
    expect(await cabecera(organizar.titulo)).toBeTruthy();
    expect(iglesia.datos.grupos).toHaveLength(1);
  });
});

describe('quién ve «Organizar»', () => {
  it('un miembro no, y ve en su iglesia quién la lleva', async () => {
    iglesia.entra('elisa', 'Elisa', 'administrator');
    iglesia.entra(MARTA, 'Marta');
    montar();

    await pulsar(fila(textos.sobre.titulo));
    expect(await screen.findByText('Elisa')).toBeTruthy();
    expect(screen.getByText(textos.roles.administrator)).toBeTruthy();
    expect(screen.queryByText(textos.sobre.sinNadie)).toBeNull();
    await pulsar(comun.volver);
    expect(await cabecera('Iglesia de prueba')).toBeTruthy();
    expect(boton(fila(organizar.titulo))).toBeNull();
  });

  it('si no la administra nadie, se dice a quien está dentro', async () => {
    iglesia.entra('elisa', 'Elisa', 'leader');
    iglesia.entra(MARTA, 'Marta');
    montar();
    expect(await screen.findByText(new RegExp(textos.sobre.sinNadie))).toBeTruthy();
  });

  it('quien lleva un grupo ve lo de su grupo, y nada más', async () => {
    iglesia.entra(MARTA, 'Marta');
    iglesia.grupo('g1', 'Jóvenes', MARTA);
    Object.assign(iglesia.datos.grupos[0]!, { leader_user_id: MARTA });
    iglesia.grupo('g2', 'Alabanza');
    conEvento({ title: 'De toda la iglesia' });
    montar();
    await pulsar(fila(organizar.titulo));

    expect(await screen.findByRole('button', { name: fila(partes.grupos.titulo) })).toBeTruthy();
    for (const ajena of [partes.personas, partes.sermones, partes.datos]) {
      expect(boton(fila(ajena.titulo))).toBeNull();
    }
    await pulsar(fila(partes.grupos.titulo));
    expect(await screen.findByRole('button', { name: fila('Jóvenes') })).toBeTruthy();
    expect(boton(fila('Alabanza'))).toBeNull();
    expect(boton(deGrupo.nuevo)).toBeNull();

    await pulsar(comun.volver);
    await pulsar(fila(partes.eventos.titulo));
    expect(await screen.findByText(deEvento.vacio.titulo)).toBeTruthy();
  });

  it('con un servidor que todavía no sabe, lo de siempre funciona y lo nuevo se dice', async () => {
    iglesia.entra(MARTA, 'Marta', 'pastor');
    conEvento();
    montar({ servidor: sinOrganizar });
    expect(await screen.findByText('Vigilia de oración')).toBeTruthy();
    await pulsar(fila(organizar.titulo));
    expect(await screen.findByText(textos.todaviaNo.texto)).toBeTruthy();
    await pulsar(comun.volver);
    expect(await cabecera('Iglesia de prueba')).toBeTruthy();
  });
});

describe('personas', () => {
  beforeEach(() => {
    iglesia.entra(MARTA, 'Marta', 'administrator');
    iglesia.entra('ana', 'Ana');
    iglesia.entra('elisa', 'Elisa', 'pastor');
  });

  it('dar un encargo dice qué puede hacer, y lo que no verá nunca', async () => {
    montar();
    await enOrganizar('personas');
    await pulsar(fila('Ana'));

    expect(await screen.findByText(persona.nuncaVe)).toBeTruthy();
    expect(screen.getByText(persona.puede.leader)).toBeTruthy();
    await tocar('radio', fila(textos.roles.leader));
    await pulsar(persona.darEncargo.replace('{{encargo}}', textos.roles.leader));

    expect(await screen.findByText(persona.hecho)).toBeTruthy();
    expect(miembro('ana')?.role).toBe('leader');
  });

  it('quien administra sola no se queda la iglesia sin nadie sin querer', async () => {
    montar();
    await enOrganizar('personas');
    await pulsar(fila('Marta'));
    await tocar('radio', fila(persona.ninguno));
    await pulsar(persona.quitar);

    expect(await screen.findByText(organizar.errores.faltaQuienAdministre)).toBeTruthy();
    expect(miembro(MARTA)?.role).toBe('administrator');
  });

  it('sacar a alguien pregunta antes y cuenta qué pasa', async () => {
    montar();
    await enOrganizar('personas');
    await pulsar(fila('Ana'));
    await pulsar(persona.sacar);
    expect(await screen.findByText(persona.sacarQuePasa)).toBeTruthy();
    expect(miembro('ana')?.membership_status).toBe('active');
    await pulsar(persona.sacarSi);

    expect(await screen.findByRole('button', { name: fila('Elisa') })).toBeTruthy();
    await esperarQueSeVaya(() => boton(fila('Ana')));
    expect(miembro('ana')?.membership_status).toBe('inactive');
  });

  it('un pastor no da encargos a quien administra, ni le puede sacar', async () => {
    miembro(MARTA)!.role = 'pastor';
    miembro('elisa')!.role = 'administrator';
    montar();
    await enOrganizar('personas');
    await pulsar(fila('Elisa'));
    expect(await screen.findByText(persona.puede.administrator)).toBeTruthy();
    expect(screen.queryAllByRole('radio')).toEqual([]);
    expect(boton(persona.sacar)).toBeNull();
  });

  it('cualquiera deja su encargo desde «Sobre la iglesia»', async () => {
    miembro(MARTA)!.role = 'mentor';
    montar();
    await pulsar(fila(textos.sobre.titulo));
    expect(await screen.findByText(persona.puede.mentor)).toBeTruthy();
    await pulsar(textos.sobre.dejar);
    await pulsar(textos.sobre.dejarSi);
    await esperarQueSeVaya(() => screen.queryByText(persona.puede.mentor));
    expect(miembro(MARTA)?.role).toBe('member');
  });
});

describe('solicitudes', () => {
  it('se sabe cuántas esperan, y se contestan ahí mismo', async () => {
    iglesia.entra(MARTA, 'Marta', 'leader');
    iglesia.entra('pablo', 'Pablo');
    miembro('pablo')!.membership_status = 'pending';
    montar();
    await pulsar(fila(organizar.titulo));
    expect(await screen.findByText(organizar.esperan_one.replace('{{count}}', '1'))).toBeTruthy();
    await pulsar(fila(partes.solicitudes.titulo));
    await pulsar(textos.solicitudes.aceptar);

    expect(await screen.findByText(organizar.sinSolicitudes.titulo)).toBeTruthy();
    expect(miembro('pablo')?.membership_status).toBe('active');
  });
});

describe('grupos', () => {
  beforeEach(() => {
    iglesia.entra(MARTA, 'Marta', 'leader');
    iglesia.entra('ana', 'Ana');
  });

  it('con el nombre basta, y quien esté dentro ve cuándo se reúne y quién lo lleva', async () => {
    montar();
    await enOrganizar('grupos');
    expect(await screen.findByText(deGrupo.vacio.titulo)).toBeTruthy();
    await pulsar(deGrupo.nuevo);
    await escribir(deGrupo.nombre, 'Jóvenes');
    await pulsar(/viernes/i);
    await escribir(fila(deGrupo.hora), '20:00');
    await pulsar(fila(deGrupo.quienLoLleva));
    await pulsar(fila('Ana'));
    await pulsar(comun.guardar);

    expect(await cabecera('Jóvenes')).toBeTruthy();
    expect(iglesia.datos.grupos[0]).toMatchObject({
      name: 'Jóvenes',
      leader_user_id: 'ana',
      meeting_schedule: { dias: [5], hora: '20:00', lugar: null },
    });

    screen.unmount();
    montar();
    await tocar('tab', textos.partes.grupos);
    expect(
      await screen.findByText(textos.grupos.loLleva.replace('{{nombre}}', 'Ana')),
    ).toBeTruthy();
    expect(screen.getByText(/viernes/i)).toBeTruthy();
  });

  it('cerrar un grupo pregunta antes', async () => {
    iglesia.grupo('g1', 'Jóvenes');
    montar();
    await enOrganizar('grupos');
    await pulsar(fila('Jóvenes'));
    await pulsar(comun.masOpciones);
    await pulsar(deGrupo.cerrar);
    expect(await screen.findByText(deGrupo.cerrarQuePasa)).toBeTruthy();
    expect(iglesia.datos.grupos).toHaveLength(1);
    await pulsar(deGrupo.cerrarSi);
    expect(await screen.findByText(deGrupo.vacio.titulo)).toBeTruthy();
    expect(iglesia.datos.grupos).toHaveLength(0);
  });

  it('si otra persona ha cambiado lo mismo mientras tanto, se dice y no se pisa', async () => {
    iglesia.grupo('g1', 'Jóvenes');
    montar();
    await enOrganizar('grupos');
    await pulsar(fila('Jóvenes'));
    await pulsar(deGrupo.editar);
    await escribir(deGrupo.nombre, 'Jóvenes del viernes');
    Object.assign(iglesia.datos.grupos[0]!, { name: 'Jóvenes del sábado' });
    await pulsar(comun.guardar);

    expect((await screen.findAllByText(es.borradores.cambiado)).length).toBeGreaterThan(0);
    expect(iglesia.datos.grupos[0]?.name).toBe('Jóvenes del sábado');
  });
});

describe('eventos', () => {
  beforeEach(() => iglesia.entra(MARTA, 'Marta', 'leader'));

  it('con qué es, el día y la hora basta', async () => {
    montar();
    await enOrganizar('eventos');
    expect(await screen.findByText(deEvento.vacio.titulo)).toBeTruthy();
    await pulsar(deEvento.nuevo);
    await escribir(deEvento.titulo, 'Noche de alabanza');
    await pulsar(comun.guardar);
    // Falta el día: se dice, y no se manda nada.
    expect(await screen.findByText(organizar.errores.faltaDia)).toBeTruthy();
    expect(iglesia.datos.eventos).toHaveLength(0);

    await pulsar(fila(deEvento.dia));
    await pulsar(/31/);
    // Ya está puesto: seguir pidiéndolo confunde.
    expect(screen.queryByText(organizar.errores.faltaDia)).toBeNull();
    await escribir(fila(es.agenda.escribir.empieza), '19:30');
    await pulsar(comun.guardar);

    expect(await cabecera('Noche de alabanza')).toBeTruthy();
    expect(await screen.findByText(deEvento.lista.nadie)).toBeTruthy();
    expect(iglesia.datos.eventos).toHaveLength(1);
    const [puesto] = iglesia.datos.eventos;
    expect(new Date(puesto!.starts_at).getHours()).toBe(19);
    expect(new Date(puesto!.starts_at).getDate()).toBe(31);
  });

  it('se marca quién ha venido con un toque, y se ve antes de que conteste nadie', async () => {
    iglesia.entra('ana', 'Ana');
    conEvento({ starts_at: '2026-08-30T10:00:00.000Z' });
    iglesia.datos.inscripciones.push({
      id: 'de-ana',
      event_id: 'evento-1',
      user_id: 'ana',
      status: 'registered',
    });
    montar();
    await enOrganizar('eventos');
    await pulsar(fila('Vigilia de oración'));
    expect(await screen.findByText(deEvento.lista.abierta)).toBeTruthy();
    await tocar('checkbox', fila('Ana'));

    await waitFor(() => expect(iglesia.aparte.vinieron.has('de-ana')).toBe(true));
    expect(
      (await screen.findByRole('checkbox', { name: fila('Ana') })).props.accessibilityState,
    ).toMatchObject({ checked: true });
  });

  it('si marcarlo falla, vuelve a como estaba y se dice', async () => {
    iglesia.entra('ana', 'Ana');
    conEvento({ starts_at: '2026-08-30T10:00:00.000Z' });
    iglesia.datos.inscripciones.push({
      id: 'de-ana',
      event_id: 'evento-1',
      user_id: 'ana',
      status: 'registered',
    });
    montar({ alOrganizar: { marcarAsistencia: () => Promise.reject(errorDeRed()) } });
    await enOrganizar('eventos');
    await pulsar(fila('Vigilia de oración'));
    await tocar('checkbox', fila('Ana'));

    expect(await screen.findByText(errores.cuenta.sinConexion)).toBeTruthy();
    expect(
      screen.getByRole('checkbox', { name: fila('Ana') }).props.accessibilityState,
    ).toMatchObject({ checked: false });
  });

  it('cancelar explica que quien iba a ir lo verá cancelado', async () => {
    conEvento();
    montar();
    await enOrganizar('eventos');
    await pulsar(fila('Vigilia de oración'));
    await pulsar(comun.masOpciones);
    await pulsar(deEvento.cancelar);
    expect(await screen.findByText(deEvento.cancelarQuePasa)).toBeTruthy();
    expect(iglesia.datos.eventos[0]?.status).toBe('scheduled');
    await pulsar(deEvento.cancelarSi);

    expect(await screen.findByText(deEvento.canceladoTexto)).toBeTruthy();
    expect(iglesia.datos.eventos[0]?.status).toBe('cancelled');
    // Ya no se va a apuntar nadie: no se promete que aparecerán.
    expect(screen.queryByText(deEvento.lista.nadie)).toBeNull();
    expect(await screen.findByText(deEvento.lista.nadieSeApunto)).toBeTruthy();
  });

  it('de los que se repiten se pregunta a cuántos afecta', async () => {
    conEvento({ series_id: 'evento-1' });
    conEvento({ id: 'evento-2', series_id: 'evento-1', starts_at: '2026-09-08T19:00:00.000Z' });
    montar();
    await enOrganizar('eventos');
    await waitFor(() => expect(screen.getAllByText('Vigilia de oración')).toHaveLength(2));
    const [primero] = screen.getAllByRole('button', { name: fila('Vigilia de oración') });
    await act(async () => void fireEvent.press(primero!));
    await pulsar(deEvento.editar);
    await escribir(deEvento.titulo, 'Vigilia');
    await pulsar(comun.guardar);
    await pulsar(fila(es.agenda.alcance.soloEste));

    expect(await cabecera('Vigilia')).toBeTruthy();
    expect(iglesia.datos.eventos.map(({ title }) => title)).toEqual([
      'Vigilia',
      'Vigilia de oración',
    ]);
  });
});

describe('datos y código', () => {
  beforeEach(() => iglesia.entra(MARTA, 'Marta', 'administrator'));

  it('los datos se cambian, y los ve quien esté dentro', async () => {
    montar();
    await enOrganizar('datos');
    await pulsar(datos.titulo);
    await escribir(fila(datos.direccion), 'Calle del Olivo, 3');
    await escribir(fila(textos.sobre.web), 'olivo.example');
    await pulsar(comun.guardar);

    expect(await screen.findByText('Calle del Olivo, 3, Madrid')).toBeTruthy();
    expect(iglesia.aparte.fichas.get('iglesia-1')).toMatchObject({
      direccion: 'Calle del Olivo, 3',
      web: 'https://olivo.example',
    });
  });

  it('un código que ya tiene otra no se pierde: se propone uno que está libre', async () => {
    iglesia.datos.iglesias.push({
      id: 'iglesia-2',
      name: 'La otra',
      slug: 'el-olivo',
      description: null,
      city: null,
      country_code: null,
    });
    montar();
    await enOrganizar('datos');
    await pulsar(datos.cambiarCodigo);
    await escribir(textos.campoCodigo, 'El-Olivo');
    await pulsar(comun.guardar);
    expect(await screen.findByDisplayValue('el-olivo-2')).toBeTruthy();
    await pulsar(comun.guardar);

    expect(await screen.findByText('el-olivo-2')).toBeTruthy();
    expect(iglesia.datos.iglesias[0]?.slug).toBe('el-olivo-2');
  });

  it('cerrarla cuenta qué pasa, y se vuelve a estar sin iglesia', async () => {
    montar();
    await enOrganizar('datos');
    await pulsar(datos.cerrar);
    expect(
      await screen.findByText(datos.cerrarQuePasa.replace('{{nombre}}', 'Iglesia de prueba')),
    ).toBeTruthy();
    await pulsar(datos.cerrarSi);
    expect(await cabecera(textos.sinIglesia.titulo)).toBeTruthy();
  });

  it('un pastor cambia los datos y no puede cerrarla', async () => {
    miembro(MARTA)!.role = 'pastor';
    montar();
    await enOrganizar('datos');
    expect(await screen.findByRole('button', { name: datos.cambiarCodigo })).toBeTruthy();
    expect(boton(datos.cerrar)).toBeNull();
  });
});

describe('avisar de un abuso', () => {
  const { motivos } = es.compartir.recibidas;
  const enviar = async (): Promise<void> => {
    await pulsar(motivos.fraud);
    await pulsar(es.compartir.recibidas.avisarSi);
    expect(await screen.findByText(textos.avisar.hecho)).toBeTruthy();
  };

  it.each([
    [
      'de la iglesia',
      { sobre: 'church', id: 'iglesia-1' },
      async () => {
        await pulsar(fila(textos.sobre.titulo));
        await pulsar(comun.masOpciones);
        await pulsar(textos.avisar.titulo);
      },
    ],
    [
      'de un grupo',
      { sobre: 'church_group', id: 'g1' },
      async () => {
        await tocar('tab', textos.partes.grupos);
        await pulsar(textos.grupos.opciones.replace('{{nombre}}', 'Jóvenes'));
        await pulsar(fila(textos.avisar.titulo));
      },
    ],
    [
      'de un evento',
      { sobre: 'church_event', id: 'evento-1' },
      async () => {
        await tocar('tab', textos.partes.eventos);
        const [tarjeta] = await screen.findAllByRole('button', { name: /Vigilia de oración/ });
        await act(async () => void fireEvent.press(tarjeta!));
        await pulsar(comun.masOpciones);
        await pulsar(textos.avisar.titulo);
      },
    ],
  ])('%s, sin que la iglesia lo sepa', async (_, esperado, llegar) => {
    iglesia.entra(MARTA, 'Marta');
    iglesia.grupo('g1', 'Jóvenes');
    conEvento();
    montar();
    await llegar();
    await enviar();
    expect(iglesia.aparte.avisosDeIglesia).toEqual([
      expect.objectContaining({ de: MARTA, ...esperado }),
    ]);
  });

  it('si falla, se dice y se puede repetir', async () => {
    iglesia.entra(MARTA, 'Marta');
    montar({ alOrganizar: { avisarDeAbuso: () => falloAlOrganizar('noEsta') } });
    await pulsar(fila(textos.sobre.titulo));
    await pulsar(comun.masOpciones);
    await pulsar(textos.avisar.titulo);
    await pulsar(motivos.fraud);
    await pulsar(es.compartir.recibidas.avisarSi);
    expect(await screen.findByText(organizar.errores.noEsta)).toBeTruthy();
  });
});

describe('el evento que se toca en la agenda', () => {
  const llegar = (id: string): Pick<PropsIglesiaContenedor, 'porSeguir'> => ({
    porSeguir: { clave: id, regresar: true } as const,
  });

  it('se abre él, en su iglesia, y volver regresa a la agenda', async () => {
    iglesia.entra(MARTA, 'Marta');
    conEvento();
    const alRegresar = jest.fn();
    montar({ ...llegar('evento-1'), alRegresar });
    expect(await cabecera(elEvento.titulo)).toBeTruthy();
    expect(screen.getByText('Iglesia de prueba')).toBeTruthy();
    expect(screen.getByText('Vigilia de oración')).toBeTruthy();
    // De su iglesia no se ve nada más.
    expect(screen.queryAllByRole('tab')).toEqual([]);

    await pulsar(comun.volver);
    await waitFor(() => expect(alRegresar).toHaveBeenCalled());
  });

  it('sin conexión se ve el de la última vez, y se dice', async () => {
    iglesia.entra(MARTA, 'Marta');
    conEvento();
    montar(llegar('evento-1'));
    expect(await screen.findByText('Vigilia de oración')).toBeTruthy();
    await act(async () => undefined);
    screen.unmount();

    const sinRed = () => Promise.reject(errorDeRed());
    montar({
      ...llegar('evento-1'),
      repositorio: { misMembresias: sinRed, eventos: sinRed, iglesiasPorId: sinRed },
    });
    expect(await screen.findByText('Vigilia de oración')).toBeTruthy();
    expect(await screen.findByText(new RegExp(elEvento.deAntes.slice(0, 30)))).toBeTruthy();
  });

  it('si ya no está, se dice en vez de abrir otra cosa', async () => {
    iglesia.entra(MARTA, 'Marta');
    montar(llegar('no-existe'));
    expect(await screen.findByText(elEvento.noEsta)).toBeTruthy();
  });

  it('quien organiza llega a su lista desde él, y al cerrar vuelve al evento', async () => {
    iglesia.entra(MARTA, 'Marta', 'leader');
    conEvento();
    montar(llegar('evento-1'));
    await pulsar(elEvento.organizar);
    expect(await cabecera('Vigilia de oración')).toBeTruthy();
    expect(await screen.findByText(deEvento.lista.nadie)).toBeTruthy();
    await pulsar(comun.volver);
    expect(await cabecera(elEvento.titulo)).toBeTruthy();
  });
});

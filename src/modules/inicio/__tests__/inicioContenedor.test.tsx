// Lo que Inicio toma de la agenda, con el cifrado de verdad.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { crearRepositorioMarcasBiblicas } from '@modules/biblia/repositories/repositorioMarcasBiblicas';
import type { BorradorApunte } from '@modules/agenda/models/apunte';
import { MI_INICIO_SUPUESTO } from '@modules/agenda/models/organizacion';
import { crearRepositorioAgenda } from '@modules/agenda/repositories/repositorioAgenda';
import { crearRepositorioOrganizacion } from '@modules/agenda/repositories/repositorioOrganizacion';
import { guardarApunte } from '@modules/agenda/use-cases/gestionAgenda';
import type { BorradorEntrada } from '@modules/diario/models/entradaDiario';
import { crearRepositorioDiario } from '@modules/diario/repositories/repositorioDiario';
import { crearRepositorioHabitos } from '@modules/habitos/repositories/repositorioHabitos';
import { formularioDe } from '@modules/metas/models/meta';
import { crearRepositorioMetas, TIPO_META } from '@modules/metas/repositories/repositorioMetas';
import { guardarMeta } from '@modules/metas/use-cases/gestionMetas';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import { planPropioDePrueba } from '@modules/planes/__tests__/planesDePrueba';
import type { PlanPropio } from '@modules/planes/models/planPropio';
import { crearRepositorioSeguimiento } from '@modules/planes/repositories/repositorioSeguimiento';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import es from '@shared/i18n/locales/es.json';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import {
  notificacionesNoDisponibles,
  type Permiso,
} from '@shared/services/notificaciones/puertoNotificaciones';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { crearIglesiaEnMemoria } from '@shared/testing/iglesiaEnMemoria';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { InicioContenedor, type PropsInicioContenedor } from '../screens/InicioContenedor';

let mockAjustes = AJUSTES_POR_DEFECTO;
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  ...jest.requireActual<object>('@modules/perfil/hooks/usePerfil'),
  useAjustes: () => ({ data: mockAjustes }),
}));

const USUARIO = 'usuario-1';
const sinIglesia = { misIglesias: async () => [], misMembresias: async () => [] } as never;
const avisos = crearServicioNotificaciones(notificacionesNoDisponibles);
const nada = () => undefined;

let sincronizacion: Sincronizacion;
beforeEach(async () => {
  mockAjustes = AJUSTES_POR_DEFECTO;
  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'ana@ejemplo.invalid' }, 'dispositivo-1');
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  sincronizacion = crearSincronizacionDePrueba({
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
  });
});
afterEach(() => useEstadoSesion.getState().cerrarSesion());

const apuntar = (borrador: Partial<BorradorApunte>) =>
  guardarApunte(
    crearRepositorioAgenda({
      ...sincronizacion,
      claveAgenda: () => claveDeDominio('agenda'),
      claveHash: () => clavesDerivadas().claveHash,
    }),
    {
      clase: 'cita',
      titulo: '',
      fecha: null,
      hora: null,
      fechaFin: null,
      horaFin: null,
      lugar: '',
      personas: [],
      notas: '',
      aviso: null,
      repeticion: null,
      acuerdoDe: '',
      encargadaA: '',
      ...borrador,
    },
  );

// Siempre la misma: con una función nueva en cada render, la sincronización vuelve a empezar y
// por un momento no hay nada en la lista, tampoco la vigilia.
const construir = async (): Promise<Sincronizacion> => sincronizacion;

const inicioA = (
  cuando: string,
  servicio = avisos,
  acciones: Partial<PropsInicioContenedor> = {},
) => (
  <ProveedorSincronizacion
    usuarioId={USUARIO}
    dispositivoId="dispositivo-1"
    construir={construir}
    sincronizarEnSegundoPlano={false}
  >
    <ProveedorNotificaciones servicio={servicio}>
      <InicioContenedor
        ahora={new Date(`${cuando}:00`)}
        repositorioIglesia={sinIglesia}
        alAbrir={nada}
        alAbrirPerfil={nada}
        alAbrirPulso={nada}
        alBuscar={nada}
        alAbrirPorDecidir={nada}
        alAbrirDelDia={nada}
        alVerAgenda={nada}
        alAbrirPersona={nada}
        alOrganizar={nada}
        alSeguir={nada}
        alLeer={nada}
        alIrA={nada}
        alAbrirProgreso={nada}
        alAbrirMetas={nada}
        alExplorar={nada}
        alApuntar={nada}
        alCambiarAccesos={nada}
        alPersonalizar={nada}
        alComenzar={nada}
        alReflexionar={nada}
        {...acciones}
      />
    </ProveedorNotificaciones>
  </ProveedorSincronizacion>
);

it('la vigilia que empezó anoche sigue a la vista hasta que acaba', async () => {
  const vigilia = { fecha: '2026-12-29', hora: '22:00', horaFin: '02:00' };
  await apuntar({ ...vigilia, titulo: 'Vigilia' });
  await apuntar({ titulo: 'Ensayo', fecha: '2026-12-29', hora: '19:00', horaFin: '20:00' });
  await apuntar({ titulo: 'Café', fecha: '2026-12-30', hora: '17:00' });

  const { rerender } = renderizar(inicioA('2026-12-30T00:30'));
  expect(await screen.findByText('Café')).toBeTruthy();
  expect(screen.getByText('Vigilia')).toBeTruthy();
  expect(screen.queryByText('Ensayo')).toBeNull();

  await act(async () => rerender(inicioA('2026-12-30T02:01')));
  expect(await screen.findByText('Café')).toBeTruthy();
  expect(screen.queryByText('Vigilia')).toBeNull();
});

describe('en un teléfono estrenado, con las citas ya bajadas de la nube', () => {
  const nota = es.recordatorio.situacion.sinPreguntar;
  const dentroDeUnMes = () => moverDia(diaDe(new Date().toISOString()), 30);
  const montarCon = (permiso: Permiso) => {
    const telefono = puertoDePrueba(permiso);
    renderizar(inicioA(`${dentroDeUnMes()}T08:00`, crearServicioNotificaciones(telefono.puerto)));
    return telefono;
  };
  const cita = (aviso: number | null) =>
    apuntar({ titulo: 'Café', fecha: dentroDeUnMes(), hora: '17:00', aviso });

  it('dice que no van a sonar, pregunta al pulsarlo y se va', async () => {
    await cita(30);
    const { telefono } = montarCon('sinDecidir');
    expect(await screen.findByText(nota)).toBeTruthy();
    // El teléfono solo deja preguntar una vez: nunca sin que lo pidan.
    expect(telefono.preguntas).toBe(0);

    fireEvent.press(screen.getByRole('button', { name: es.recordatorio.permitir }));
    await waitFor(() => expect(screen.queryByText(nota)).toBeNull());
    expect(telefono.preguntas).toBe(1);
  });

  it('con los avisos apagados no dice nada: quien los apagó no los espera', async () => {
    mockAjustes = { ...AJUSTES_POR_DEFECTO, notificaciones: false };
    await cita(30);
    montarCon('sinDecidir');
    expect(await screen.findByText('Café')).toBeTruthy();
    expect(screen.queryByText(nota)).toBeNull();
  });

  it.each([
    ['nada que avisar', null, 'sinDecidir'],
    ['el permiso dado', 30, 'concedido'],
    ['un no ya dicho', 30, 'denegado'],
    // Android, la primera vez, deja volver a preguntar. Pero ya se contestó.
    ['un no que se puede cambiar', 30, 'aplazado'],
  ] as const)('con %s no dice nada', async (_caso, aviso, permiso) => {
    await cita(aviso);
    montarCon(permiso);
    expect(await screen.findByText('Café')).toBeTruthy();
    expect(screen.queryByText(nota)).toBeNull();
  });
});

describe('lo que se ofrece organizar', () => {
  const { toca } = es.agenda.organizar;
  const organizacion = () =>
    crearRepositorioOrganizacion({
      ...sincronizacion,
      clave: () => claveDeDominio('agenda'),
      claveHash: () => clavesDerivadas().claveHash,
    });
  // Con la experiencia elegida y alguna meta puesta: hasta entonces, lo que se pide es eso.
  beforeEach(async () => {
    await organizacion().cambiar(MI_INICIO_SUPUESTO, (mio) => ({
      ...mio,
      experiencia: 'espiritual',
    }));
    await guardarMeta(
      crearRepositorioMetas({
        ...sincronizacion,
        clave: () => claveDeDominio('habito'),
        claveHash: () => clavesDerivadas().claveHash,
      }),
      formularioDe({ clase: 'diario', cuanto: 2 }),
      '2026-12-30',
    );
  });
  const elDia = (dia: string) =>
    organizacion()
      .leer()
      .then(({ todos }) => todos.find((uno) => uno.clase === 'dia' && uno.dia === dia));

  it('por la noche, dejar mañana preparado; y con «Ahora no» se va y no vuelve', async () => {
    await apuntar({ titulo: 'Café', fecha: '2026-12-31', hora: '17:00' });
    const alOrganizar = jest.fn();
    renderizar(inicioA('2026-12-30T21:00', avisos, { alOrganizar }));
    fireEvent.press(await screen.findByRole('button', { name: toca.manana.titulo }));
    expect(alOrganizar).toHaveBeenCalledWith('manana');

    fireEvent.press(screen.getByRole('button', { name: toca.ahoraNo }));
    await waitFor(() => expect(screen.queryByText(toca.manana.titulo)).toBeNull());
    expect(await elDia('2026-12-31')).toMatchObject({ preparado: true, importantes: [] });
  });

  it('el domingo, la semana que viene', async () => {
    await apuntar({ titulo: 'Café', fecha: '2026-12-31', hora: '17:00' });
    const alOrganizar = jest.fn();
    renderizar(inicioA('2027-01-03T17:00', avisos, { alOrganizar }));
    fireEvent.press(await screen.findByRole('button', { name: toca.semana.titulo }));
    expect(alOrganizar).toHaveBeenCalledWith('semana/2027-01-04');
  });

  it('a quien no tiene nada en la agenda no se le ofrece', async () => {
    renderizar(inicioA('2026-12-30T21:00'));
    expect(await screen.findByText(es.pulso.pregunta)).toBeTruthy();
    await act(async () => undefined);
    expect(screen.queryByText(toca.manana.titulo)).toBeNull();
  });
});

describe('quien espera respuesta en la iglesia', () => {
  const conIglesia = (rol: 'administrator' | 'member') => {
    const iglesia = crearIglesiaEnMemoria();
    iglesia.entra(USUARIO, 'Ana', rol);
    for (const nombre of ['Tomás', 'Inés']) {
      iglesia.entra(nombre, nombre);
      iglesia.datos.membresias.at(-1)!.membership_status = 'pending';
    }
    return iglesia.para(USUARIO).iglesia;
  };

  it('a quien la lleva se le dice cuántas personas son, sin decir quiénes', async () => {
    renderizar(
      inicioA('2026-12-29T10:00', avisos, {
        repositorioIglesia: conIglesia('administrator'),
      }),
    );
    const aviso = es.inicio.esperanRespuesta_other.replace('{{count}}', '2');
    expect(await screen.findByRole('button', { name: aviso })).toBeTruthy();
    expect(screen.queryByText(/Tomás|Inés/)).toBeNull();
  });

  it('a quien solo está en ella no se le dice nada', async () => {
    const repositorioIglesia = conIglesia('member');
    const mias = jest.spyOn(repositorioIglesia, 'misMembresias');
    renderizar(inicioA('2026-12-29T10:00', avisos, { repositorioIglesia }));
    await waitFor(() => expect(mias.mock.calls.length).toBeGreaterThan(1));
    await act(async () => new Promise((ya) => setTimeout(ya, 20)));
    expect(screen.queryByText(/espera/)).toBeNull();
  });
});

describe('la lectura de hoy', () => {
  // Un martes.
  const HOY = '2026-12-29';
  beforeEach(() => void fingirHoy(`${HOY}T13:00:00.000Z`));
  afterEach(() => jest.useRealTimers());

  const planes = () =>
    crearRepositorioSeguimiento({
      ...sincronizacion,
      clavePlanes: () => claveDeDominio('planes'),
      claveHash: () => clavesDerivadas().claveHash,
    });
  const seguir = (extra: Partial<PlanPropio> = {}) =>
    planes().crearPropio(
      planPropioDePrueba({ lecturas: ['RUT 1-3', 'RUT 4'], empieza: '2026-12-01', ...extra }),
    );
  const { camino } = es;
  const paso = (que: keyof typeof camino.pasos) =>
    screen.findByRole('button', { name: new RegExp(`^${camino.pasos[que]}\\. `) });
  const abrir = async () => {
    const alComenzar = jest.fn();
    renderizar(inicioA(`${HOY}T08:00`, avisos, { alComenzar }));
    await paso('ora');
    return { alComenzar };
  };

  it('es el primer paso del camino, y con un toque se empieza por él', async () => {
    await seguir();
    const { alComenzar } = await abrir();
    const lee = await paso('lee');
    expect(lee.props.accessibilityLabel).toMatch(/Rut 1–3/);
    // Tiene su sitio: no sale otra vez en el día.
    expect(screen.queryByText(es.inicio.tuDia)).toBeNull();
    fireEvent.press(lee);
    expect(alComenzar).toHaveBeenLastCalledWith(0);
    fireEvent.press(screen.getByRole('button', { name: camino.comenzar }));
    expect(alComenzar).toHaveBeenLastCalledWith();
  });

  it('a medio leer, dice por dónde se sigue', async () => {
    const { id } = await seguir();
    await planes().marcarPasaje({ inscripcionId: id, numero: 1, pasaje: 'RUT 1', leido: true });
    await abrir();
    expect((await paso('lee')).props.accessibilityLabel).toContain(
      camino.detalle.sigueEn.replace('{{capitulo}}', 'Rut 2'),
    );
  });

  it('leída, el paso ya está hecho, y se puede seguir por lo demás', async () => {
    const { id } = await seguir();
    await planes().completarDia({ inscripcionId: id, numero: 1, totalDias: 2 });
    await abrir();
    expect((await paso('lee')).props.accessibilityValue).toEqual({ text: camino.hecho });
    expect(screen.getByRole('button', { name: camino.seguir })).toBeOnTheScreen();
  });

  it('mientras se averigua cuál es se prepara el camino, y no sale uno que luego cambie', async () => {
    await seguir();
    const { almacen } = sincronizacion;
    const listar = almacen.listar.bind(almacen);
    let llegar = (): void => undefined;
    const espera = new Promise<void>((listo) => (llegar = listo));
    jest.spyOn(almacen, 'listar').mockImplementation(async (tipo, ...resto) => {
      if (tipo === 'reading_progress') await espera;
      return listar(tipo, ...resto);
    });
    renderizar(inicioA(`${HOY}T08:00`));
    await act(async () => new Promise((ya) => setTimeout(ya, 60)));
    expect(screen.getByText(camino.llegando)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: camino.comenzar })).toBeNull();
    await act(async () => llegar());
    expect((await paso('lee')).props.accessibilityLabel).toMatch(/Rut 1–3/);
    expect(screen.queryByText(camino.llegando)).toBeNull();
  });

  it('sin plan al que le toque, se lee el pasaje del día', async () => {
    const { id } = await seguir();
    await planes().pausar(id);
    // Este solo se lee los domingos.
    await seguir({ dias: [7] });
    await abrir();
    const lee = await paso('lee');
    expect(lee.props.accessibilityLabel).not.toMatch(/Rut/);
    expect(lee.props.accessibilityValue?.text).toBeUndefined();
  });
});

describe('la semana y las metas, con lo que hay de verdad', () => {
  // Un martes.
  const HOY = '2026-12-29';
  const AHORA = `${HOY}T08:00`;
  beforeEach(() => void fingirHoy(new Date(`${AHORA}:00`).toISOString()));
  afterEach(() => jest.useRealTimers());

  const conClave = {
    clave: () => claveDeDominio('habito'),
    claveHabito: () => claveDeDominio('habito'),
    claveHash: () => clavesDerivadas().claveHash,
  };
  async function unHabito(...dias: readonly string[]): Promise<string> {
    const habitos = crearRepositorioHabitos({ ...sincronizacion, ...conClave });
    const { id } = await habitos.guardar({
      titulo: 'Orar temprano',
      descripcion: '',
      frecuencia: 'daily',
      categoria: null,
      fechaInicio: '2026-01-01',
    });
    for (const fecha of dias) await habitos.marcarCumplido({ habitoId: id, fecha });
    return id;
  }
  const poner = (cambio: Parameters<typeof formularioDe>[0]) =>
    guardarMeta(
      crearRepositorioMetas({ ...sincronizacion, ...conClave }),
      formularioDe(cambio),
      HOY,
    );
  const abrir = () => {
    const acciones = {
      alAbrir: jest.fn(),
      alVerAgenda: jest.fn(),
      alIrA: jest.fn(),
      alAbrirProgreso: jest.fn(),
      alAbrirMetas: jest.fn(),
      alReflexionar: jest.fn(),
    };
    renderizar(inicioA(AHORA, avisos, acciones));
    return acciones;
  };
  const pulsar = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
  const escribirEnElDiario = (entrada: Partial<BorradorEntrada>) =>
    crearRepositorioDiario({
      ...sincronizacion,
      claveDiario: () => claveDeDominio('diario'),
      claveHash: () => clavesDerivadas().claveHash,
    }).guardar({
      titulo: '',
      cuerpo: '',
      etiquetas: [],
      tipo: 'reflection',
      fecha: HOY,
      ...entrada,
    });
  const sinPoderLeer = (cual: string): void => {
    const deVerdad = sincronizacion.almacen.listar;
    jest.spyOn(sincronizacion.almacen, 'listar').mockImplementation(async (tipo, opciones) => {
      if (tipo === cual) throw new Error('no se puede leer');
      return deVerdad(tipo, opciones);
    });
  };

  it('sin nada de nada no hay ni un cero: se pregunta, y lo de abajo invita', async () => {
    abrir();
    expect(await screen.findByText(es.semana.vacia)).toBeTruthy();
    expect(screen.queryByText(/\b0\b/)).toBeNull();
    expect(screen.queryByRole('button', { name: es.semana.verMiSemana })).toBeNull();
  });

  it('dejada la pregunta, se ofrece qué cuidar, y tocarlo basta: ya está en su camino', async () => {
    const { alAbrirMetas } = abrir();
    // Las dos a la vez serían un cuestionario.
    await screen.findByText(es.miInicio.pregunta.titulo);
    expect(screen.queryByText(es.metas.invita.titulo)).toBeNull();
    pulsar(es.miInicio.pregunta.dejarlo);

    expect(await screen.findByText(es.metas.invita.titulo)).toBeTruthy();
    expect(screen.queryByText(es.miInicio.pregunta.titulo)).toBeNull();
    pulsar(es.metas.invita.otra);
    expect(alAbrirMetas).toHaveBeenLastCalledWith('nuevo');
    expect(screen.queryByText(es.camino.tuMeta)).toBeNull();

    pulsar('Meta: Escribir en el diario');
    expect(await screen.findByText(es.camino.tuMeta)).toBeTruthy();
    expect(screen.queryByText(es.metas.invita.titulo)).toBeNull();
    // No hay ningún formulario por medio, y se puede ajustar cuando se quiera.
    expect(alAbrirMetas).toHaveBeenCalledTimes(1);
  });

  it('si no se puede guardar lo que se eligió cuidar, se dice', async () => {
    abrir();
    fireEvent.press(await screen.findByRole('button', { name: es.miInicio.pregunta.dejarlo }));
    await screen.findByText(es.metas.invita.titulo);
    jest.spyOn(sincronizacion.almacen, 'guardar').mockRejectedValue(new Error('no cabe'));
    pulsar('Meta: Leer la Biblia');
    expect(await screen.findByText(es.errores.cambio)).toBeTruthy();
    expect(screen.getByText(es.metas.invita.titulo)).toBeTruthy();
  });

  it('lo hecho sube a la meta, y cada cosa lleva a lo suyo', async () => {
    const id = await unHabito(HOY, '2026-12-27');
    const { id: metaId } = await poner({
      clase: 'habito',
      titulo: 'Orar temprano',
      de: { tipo: 'habits', id },
      cuanto: 4,
    });
    const { alAbrirMetas, alAbrirProgreso } = abrir();
    expect(await screen.findByText('2 de 4')).toBeTruthy();
    pulsar(es.semana.verMiSemana);
    expect(alAbrirProgreso).toHaveBeenCalledTimes(1);
    pulsar(/^Orar temprano, 4 días por semana/);
    expect(alAbrirMetas).toHaveBeenLastCalledWith(metaId);
    // El de hoy ya está: no queda nada que marcar.
    expect(screen.getByText(es.semana.porMarcar.yaEsta)).toBeTruthy();
  });

  it('sin metas se cuenta lo hecho, y su número lleva a donde se hace', async () => {
    await unHabito(HOY, '2026-12-27');
    const { alAbrir } = abrir();
    await screen.findByText('hábitos marcados');
    pulsar('2 hábitos marcados en los últimos siete días');
    expect(alAbrir).toHaveBeenCalledWith('habitos');
  });

  it('un hábito de hoy se marca aquí mismo, y sube', async () => {
    await unHabito('2026-12-27');
    abrir();
    fireEvent.press(await screen.findByRole('checkbox', { name: 'Orar temprano' }));
    await waitFor(() =>
      expect(
        screen.getByRole('checkbox', { name: 'Orar temprano' }).props.accessibilityState.checked,
      ).toBe(true),
    );
    expect(
      await screen.findByRole('button', { name: '2 hábitos marcados en los últimos siete días' }),
    ).toBeTruthy();
  });

  it('un día de lectura fuera de un plan lleva a la Biblia', async () => {
    await crearRepositorioMarcasBiblicas({
      ...sincronizacion,
      claveNotas: () => claveDeDominio('notaBiblica'),
      claveHash: () => clavesDerivadas().claveHash,
    }).marcar({ traduccionId: 't1', libro: 'RUT', capitulo: 1 });
    const { alIrA } = abrir();
    await screen.findByText('día de lectura');
    pulsar('1 día de lectura en los últimos siete días');
    expect(alIrA).toHaveBeenCalledWith('Biblia');
  });

  /** Con ello en el camino, la meta se atiende allí. */
  const sinNadaQueAtender = () =>
    crearRepositorioOrganizacion({
      ...sincronizacion,
      clave: () => claveDeDominio('agenda'),
      claveHash: () => clavesDerivadas().claveHash,
    }).cambiar(MI_INICIO_SUPUESTO, (mio) => ({ ...mio, pasos: ['lee', 'ora', 'reflexiona'] }));

  it('la meta que hoy es un paso del camino no se pide otra vez más abajo', async () => {
    await poner({ clase: 'propia', titulo: 'Caminar', cuanto: 3 });
    abrir();
    expect(await screen.findByRole('button', { name: /«Caminar»/ })).toBeTruthy();
    expect(await screen.findByText('3 por semana')).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('el «Hoy sí» se guarda, se ve en la columna, y con otro toque se quita', async () => {
    await sinNadaQueAtender();
    await poner({ clase: 'propia', titulo: 'Caminar', cuanto: 3 });
    abrir();
    const casilla = () => screen.getByRole('checkbox', { name: 'Hoy sí: Caminar' });
    const puesta = () => casilla().props.accessibilityState.checked;
    expect(await screen.findByText('3 por semana')).toBeTruthy();
    expect(puesta()).toBe(false);

    fireEvent.press(casilla());
    // El doble toque de quien duda no apunta dos.
    fireEvent.press(casilla());
    expect(await screen.findByText('1 de 3')).toBeTruthy();
    expect(puesta()).toBe(true);
    fireEvent.press(casilla());
    await waitFor(() => expect(puesta()).toBe(false));
    expect(screen.queryByText('1 de 3')).toBeNull();
  });

  it('acompañar a alguien se cuenta por las citas, y también a mano', async () => {
    await sinNadaQueAtender();
    await apuntar({ titulo: 'Café', fecha: '2026-12-27', hora: '10:00', personas: ['Rosa'] });
    await poner({ clase: 'personas', cuanto: 3 });
    abrir();
    expect(await screen.findByText('1 de 3')).toBeTruthy();
    fireEvent.press(screen.getByRole('checkbox'));
    expect(await screen.findByText('2 de 3')).toBeTruthy();
  });

  it('si la cita de hoy ya cuenta, no se ofrece apuntarla otra vez', async () => {
    await apuntar({ titulo: 'Desayuno', fecha: HOY, hora: '07:00', personas: ['Rosa'] });
    const { id } = await poner({ clase: 'personas', cuanto: 3 });
    const { alAbrirMetas } = abrir();
    expect(await screen.findByText('1 de 3')).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
    pulsar(/^Acompañar a alguien/);
    expect(alAbrirMetas).toHaveBeenLastCalledWith(id);
  });

  it('la reflexión de la semana se pide, y escrita se dice', async () => {
    const { alReflexionar } = abrir();
    const { titulo, pregunta, escrita } = es.semana.reflexion;
    fireEvent.press(await screen.findByRole('button', { name: `${titulo}. ${pregunta}` }));
    expect(alReflexionar).toHaveBeenLastCalledWith({ de: 'semana' });

    screen.unmount();
    await escribirEnElDiario({ cuerpo: 'Pedir ayuda a tiempo', reflexion: { de: 'semana' } });
    abrir();
    expect(await screen.findByText(escrita)).toBeTruthy();
  });

  it('si no se pueden leer las metas, no salen, y de la semana no se da una cuenta a medias', async () => {
    await unHabito('2026-12-27');
    sinPoderLeer(TIPO_META);
    abrir();
    // Lo demás de Inicio se puede usar igual.
    expect(await screen.findByRole('checkbox', { name: 'Orar temprano' })).toBeTruthy();
    // En Progreso se dice que no se ha podido leer: aquí no puede salir una cifra.
    expect(screen.queryByText('hábito marcado')).toBeNull();
    expect(screen.queryByText(es.semana.vacia)).toBeNull();
    expect(screen.queryByText(es.metas.invita.titulo)).toBeNull();
  });

  it('si no se pueden leer los hábitos, no se dice que lo de hoy ya está', async () => {
    await unHabito(HOY);
    sinPoderLeer('habits');
    abrir();
    expect(await screen.findByText(es.semana.reflexion.pregunta)).toBeTruthy();
    await act(async () => new Promise((ya) => setTimeout(ya, 20)));
    expect(screen.queryByText(es.semana.porMarcar.yaEsta)).toBeNull();
  });

  it('lo hecho se lee una vez para la semana y las metas', async () => {
    const id = await unHabito(HOY);
    await poner({ clase: 'habito', titulo: 'Orar', de: { tipo: 'habits', id }, cuanto: 2 });
    const listar = jest.spyOn(sincronizacion.almacen, 'listar');
    abrir();
    await screen.findByText('1 de 2');
    const lecturas = listar.mock.calls.map(([tipo, opciones]) => JSON.stringify([tipo, opciones]));
    const repetidas = lecturas.filter((una, i) => lecturas.indexOf(una) !== i);
    // Los hábitos se leen para enseñarlos, y otra vez para saber de cuáles es cada marca. Los
    // propósitos y las oraciones, para el día y para lo suyo.
    expect(repetidas.sort()).toEqual([
      '["habits",null]',
      '["prayers",null]',
      '["sermon_actions",null]',
    ]);
  });
});

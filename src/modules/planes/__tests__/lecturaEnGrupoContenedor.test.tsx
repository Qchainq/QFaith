// La lectura en grupo de punta a punta: pantallas, casos de uso, cifrado y lo guardado en el
// teléfono, con un servidor en memoria que responde como la migración 0038.
//
// Lo que más importa: que nada se dé por enviado sin haber salido, que sin red se siga viendo lo
// último, y que el plan de cada persona siga siendo suyo pase lo que pase en el grupo.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { useState } from 'react';
import { Share } from 'react-native';

import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import es from '@shared/i18n/locales/es.json';
import type { PorSeguir } from '@shared/navigation/tipos';
import { TIPO_LECTURA_VISTA } from '@shared/services/contenido/loDeOtrasPersonas';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
  parDeCompartir,
} from '@shared/services/keys/servicioClaves';
import { notificacionesNoDisponibles } from '@shared/services/notificaciones/puertoNotificaciones';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { LecturaDeUnGrupo } from '../components/LecturaDeUnGrupo';
import { planDeLaCasa } from '../contenido/planesDeLaCasa';
import { claveDelGrupo } from '../models/clave';
import { escribirDestino } from '../models/loDelGrupo';
import { TIPO_LECTURAS_VISTAS } from '../repositories/repositorioGrupoGuardado';
import { crearRepositorioSeguimiento } from '../repositories/repositorioSeguimiento';
import { LecturaEnGrupoContenedor } from '../screens/LecturaEnGrupoContenedor';
import { PlanesContenedor } from '../screens/PlanesContenedor';
import { PlanesAlDia } from '../services/PlanesAlDia';
import { proponerLectura, unirseALectura, verLecturas } from '../use-cases/lecturaEnGrupo';
import { enviarPensamiento } from '../use-cases/pensamientosDelGrupo';
import { propioDeLaCasa } from '../use-cases/planGuiado';
import { crearGente, HOY, type Gente, type Telefono } from './grupoDePrueba';
import { planPropioDePrueba } from './planesDePrueba';

const { grupo } = es.planes;
const YO = 'ana';
const ID = '33333333-0000-4000-8000-000000000001';
const TITULO = 'Rut y Judas, sin prisa';

let mockGente: Gente;
jest.mock('@shared/services/supabase/repositorioLecturaEnGrupo', () => ({
  ...jest.requireActual<object>('@shared/services/supabase/repositorioLecturaEnGrupo'),
  crearRepositorioLecturaEnGrupo: () => mockGente.lecturas.para('ana'),
}));
jest.mock('@shared/services/supabase/repositorioIglesia', () => ({
  ...jest.requireActual<object>('@shared/services/supabase/repositorioIglesia'),
  crearRepositorioIglesia: () => mockGente.iglesia.para('ana').iglesia,
}));
jest.mock('@shared/services/supabase/rest', () => ({
  crearClienteRest: () => ({
    peticion: async () => ({ estado: 200, filas: [], codigo: null }),
    comoError: () => new Error('fallo del servidor'),
  }),
}));

let luis: Telefono;
let mio: Sincronizacion;
/** Lo que queda en mi teléfono, y no se pierde al cerrar la pantalla. */
let almacen: ReturnType<typeof crearAlmacenEnMemoria>;

beforeEach(async () => {
  fingirHoy(`${HOY}T12:00:00.000Z`);
  bloquear();
  await olvidarDispositivo(YO);
  await inicializarCuenta({ usuarioId: YO, llave: llaveDePrueba() });
  useEstadoSesion.getState().abrirSesion({ id: YO, correo: 'a@ejemplo.invalid' }, 'd-1');

  mockGente = crearGente();
  luis = mockGente.telefonoDe('luis');
  mockGente.conClave('luis', 'marta');
  mockGente.iglesia.datos.claves.set(YO, parDeCompartir().publicaBase64);
  almacen = crearAlmacenEnMemoria();
  mio = crearSincronizacionDePrueba({ almacen, usuarioId: YO, remoto: crearServidorEnMemoria() });
});

afterEach(() => act(() => useEstadoSesion.getState().cerrarSesion()));
afterAll(() => jest.useRealTimers());

const avisos = crearServicioNotificaciones(notificacionesNoDisponibles);
const envuelto = (dentro: React.ReactElement) => (
  <ProveedorSincronizacion
    usuarioId={YO}
    dispositivoId="dispositivo-1"
    construir={async () => mio}
    sincronizarEnSegundoPlano={false}
  >
    <ProveedorNotificaciones servicio={avisos}>{dentro}</ProveedorNotificaciones>
  </ProveedorSincronizacion>
);

const alVolver = jest.fn();
const alAbrirPlan = jest.fn();
const alIrALaIglesia = jest.fn();
const alAbrirEnLaAgenda = jest.fn();
beforeEach(() => jest.clearAllMocks());

const abrir = (destino = '') =>
  renderizar(
    envuelto(
      <LecturaEnGrupoContenedor
        destino={destino}
        alVolver={alVolver}
        alAbrirPlan={alAbrirPlan}
        alIrALaIglesia={alIrALaIglesia}
        alAbrirEnLaAgenda={alAbrirEnLaAgenda}
      />,
    ),
  );

/** Directa a la de Luis, o a la mía: la de la clave `ID`. */
const abrirla = () => abrir(escribirDestino({ que: 'lectura', id: ID }));

const tocar = async (nombre: string | RegExp) => {
  const cual = (await screen.findAllByRole('button', { name: nombre })).at(-1)!;
  await act(async () => void fireEvent.press(cual));
};
const escribirEn = async (campo: string, texto: string) => {
  const cual = await screen.findByLabelText(campo);
  await act(async () => void fireEvent.changeText(cual, texto));
};
const encender = async (si: boolean) => {
  await act(async () => void fireEvent(await screen.findByRole('switch'), 'valueChange', si));
};

/** Luis la propone a los jueves, y empezó el lunes: hoy van por Rut 3. */
const proponeLuis = (
  extra: Partial<Parameters<typeof proponerLectura>[1]> = {},
  empieza = '2026-12-28',
) =>
  proponerLectura(luis.fuentes, {
    id: ID,
    sitio: { alcance: 'group', id: 'jueves' },
    plan: planPropioDePrueba({ empieza }),
    comparto: true,
    ...extra,
  });
const miSeguimiento = () =>
  crearRepositorioSeguimiento({
    almacen,
    motor: mio.motor,
    usuarioId: YO,
    clavePlanes: () => claveDeDominio('planes'),
    claveHash: () => clavesDerivadas().claveHash,
  });
const misFuentes = () => ({
  grupo: mockGente.lecturas.para(YO),
  iglesia: mockGente.iglesia.para(YO).iglesia,
  seguimiento: miSeguimiento(),
});
/** Me uno antes de abrir la pantalla. */
async function yaParticipo({
  comparto = true,
  desde = 'conElGrupo' as 'conElGrupo' | 'principio',
} = {}) {
  const fuentes = misFuentes();
  const { lecturas } = await verLecturas(fuentes, YO);
  await unirseALectura(fuentes, { ficha: lecturas[0]!, comparto, desde, hoy: HOY });
}
const misPlanes = () => miSeguimiento().inscripciones();
const datos = () => mockGente.lecturas.datos;
const laFila = () => datos().lecturas[0]!;

describe('sin nada todavía', () => {
  it('sin iglesia se puede leer igual, y se sabe que con ella hay más', async () => {
    mockGente.iglesia.datos.membresias.splice(0);
    abrir();
    expect(await screen.findByText(grupo.vacia.titulo)).toBeTruthy();
    expect(screen.getByRole('button', { name: grupo.proponer.titulo })).toBeTruthy();
    await tocar(grupo.conMiIglesia.titulo);
    expect(alIrALaIglesia).toHaveBeenCalled();
  });

  it('si el servidor aún no admite leer sin iglesia, se explica, y se puede ir a ella', async () => {
    datos().red = 'soloDeIglesia';
    mockGente.iglesia.datos.membresias.splice(0);
    abrir();
    expect(await screen.findByText(grupo.sinIglesia.titulo)).toBeTruthy();
    await tocar(grupo.sinIglesia.ir);
    expect(alIrALaIglesia).toHaveBeenCalled();
  });

  it('con el servidor sin la migración se dice con calma', async () => {
    datos().red = 'sinMigracion';
    abrir();
    expect(await screen.findByText(grupo.noDisponible.titulo)).toBeTruthy();
  });

  it('sin red y sin nada guardado, el fallo se dice y se puede reintentar', async () => {
    datos().red = 'cortada';
    abrir();
    const otraVez = await screen.findByRole('button', { name: es.comun.reintentar });
    datos().red = 'bien';
    await act(async () => void fireEvent.press(otraVez));
    expect(await screen.findByText(grupo.vacia.titulo)).toBeTruthy();
  });
});

describe('proponer', () => {
  const hastaElResumen = async (conQuien: string | RegExp) => {
    abrir();
    await tocar(grupo.proponer.titulo);
    await tocar(conQuien);
    await tocar(/Los cuatro Evangelios/);
    await tocar(es.planes.propio.crear.continuar);
    expect(await screen.findByText(grupo.proponer.asiQueda)).toBeTruthy();
  };

  it('en cuánto tiempo también se pregunta por todos', async () => {
    abrir();
    await tocar(grupo.proponer.titulo);
    await tocar(/Los jueves en casa/);
    await tocar(/Los cuatro Evangelios/);
    fireEvent.press(await screen.findByRole('radio', { name: /^Otro/ }));
    fireEvent.press(await screen.findByText(es.planes.propio.crear.hastaUnaFecha));
    expect(await screen.findByText(es.planes.propio.crear.hastaCuando_grupo)).toBeTruthy();
  });

  it('a mi grupo: queda en el servidor sin lo mío, y en mis planes', async () => {
    await hastaElResumen(/Los jueves en casa/);
    // El lunes que viene, para que dé tiempo a unirse; y se habla de todos, no de quien propone.
    expect(screen.getByText('Empiezan el lunes')).toBeTruthy();
    expect(screen.getByText(/^Terminan hacia el/)).toBeTruthy();
    expect(screen.queryByText(es.planes.propio.crear.cuandoEmpiezas)).toBeNull();
    await tocar(grupo.proponer.enviar);

    expect(await screen.findByText(/Quienes están en Los jueves en casa/)).toBeTruthy();
    expect(laFila()).toMatchObject({
      alcance: 'group',
      grupoId: 'jueves',
      organizadorId: YO,
      empieza: '2027-01-04',
    });
    expect(datos().personas).toMatchObject([{ usuarioId: YO, comparto: false }]);
    expect(await misPlanes()).toMatchObject([{ propio: { grupo: { id: laFila().id } } }]);
  });

  it('a nadie le llega un aviso: se cuenta por donde suelen hablar, con un toque', async () => {
    const compartir = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
    await hastaElResumen(/Los jueves en casa/);
    await tocar(grupo.proponer.enviar);
    await screen.findByText(/Quienes están en Los jueves en casa/);
    // Junto a lo que se acaba de hacer, y también más abajo, para otro día.
    const contarselo = screen.getAllByText(grupo.contar.group);
    expect(contarselo).toHaveLength(2);
    await act(async () => void fireEvent.press(contarselo[0]!));
    const { message } = compartir.mock.calls[0]![0] as { readonly message: string };
    expect(message).toContain('Los cuatro Evangelios');
    expect(message).toContain('Los jueves en casa');
  });

  it('con quien yo invite: se enseña el código, y se comparte con la hoja del teléfono', async () => {
    const compartir = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
    await hastaElResumen(new RegExp(grupo.proponer.invited));
    await tocar(grupo.proponer.enviar);

    const { codigo } = laFila();
    expect(await screen.findByText(grupo.codigo.deLaLectura)).toBeTruthy();
    expect(screen.getAllByText(codigo!).length).toBeGreaterThan(0);
    await tocar(grupo.codigo.compartir);
    expect(compartir).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining(codigo!) as string }),
      ...compartir.mock.calls[0]!.slice(1),
    );
  });

  it('sin red no se da por propuesta, y no aparece un plan que nadie más ve', async () => {
    await hastaElResumen(/Los jueves en casa/);
    datos().red = 'cortada';
    await tocar(grupo.proponer.enviar);

    expect(await screen.findByText(es.errores.cuenta.sinConexion)).toBeTruthy();
    expect(await misPlanes()).toEqual([]);

    datos().red = 'bien';
    await tocar(grupo.proponer.enviar);
    expect(await screen.findByText(/Quienes están en Los jueves en casa/)).toBeTruthy();
    expect(datos().lecturas).toHaveLength(1);
  });
});

describe('con un código', () => {
  beforeEach(() => proponeLuis({ sitio: { alcance: 'invited', id: 'iglesia-1' } }));

  it('el que no está se dice en su sitio, y al corregirlo se borra lo dicho', async () => {
    abrir();
    await tocar(grupo.codigo.titulo);
    await escribirEn(grupo.codigo.campo, 'ZZZZ9999');
    await tocar(grupo.codigo.buscar);
    expect(await screen.findByText(grupo.codigo.noExiste)).toBeTruthy();
    await escribirEn(grupo.codigo.campo, 'ZZZZ999');
    expect(screen.queryByText(grupo.codigo.noExiste)).toBeNull();
  });

  it('el de otra iglesia dice cuál, y lleva a Iglesia', async () => {
    mockGente.iglesia.datos.iglesias.push({
      ...mockGente.iglesia.datos.iglesias[0]!,
      id: 'iglesia-2',
      name: 'La Viña',
      slug: 'la-vina',
    });
    laFila().iglesiaId = 'iglesia-2';
    abrir();
    await tocar(grupo.codigo.titulo);
    await escribirEn(grupo.codigo.campo, laFila().codigo!);
    await tocar(grupo.codigo.buscar);
    expect(await screen.findByText('Es de La Viña')).toBeTruthy();
    expect(screen.getByText(/Su código es la-vina/)).toBeTruthy();
    await tocar(grupo.sinIglesia.ir);
    expect(alIrALaIglesia).toHaveBeenCalled();
  });

  it('encontrarla no une: enseña la ficha, y al volver el código sigue escrito', async () => {
    const codigo = laFila().codigo!;
    abrir();
    await tocar(grupo.codigo.titulo);
    // Dictado, con su guion y en minúsculas.
    await escribirEn(grupo.codigo.campo, `${codigo.slice(0, 4)}-${codigo.slice(4)}`.toLowerCase());
    await tocar(grupo.codigo.buscar);
    expect(await screen.findByText(grupo.queVeran.titulo)).toBeTruthy();
    expect(datos().personas).toHaveLength(1);

    await tocar(es.comun.volver);
    expect(await screen.findByDisplayValue(codigo)).toBeTruthy();
    await tocar(grupo.codigo.buscar);
    await tocar(grupo.ficha.unirme);
    expect(await screen.findByText(grupo.ficha.hecha)).toBeTruthy();
    expect(datos().personas.map(({ usuarioId }) => usuarioId)).toEqual(['luis', YO]);
  });
});

describe('sin ninguna iglesia', () => {
  const ORACION = planDeLaCasa(19, 'es')!.plan;
  beforeEach(() => {
    mockGente.iglesia.datos.membresias.splice(0);
  });
  /** Luis invita a hacer con él el de orar, que empezó el lunes. */
  const invitaLuis = () =>
    proponeLuis({
      sitio: { alcance: 'invited', id: null },
      nombre: 'Luis',
      plan: { ...propioDeLaCasa({ guia: 19, idioma: 'es', hoy: HOY }), empieza: '2026-12-28' },
    });
  const abrirLaDelCodigo = async () => {
    abrir();
    await tocar(grupo.codigo.titulo);
    await escribirEn(grupo.codigo.campo, laFila().codigo!);
    await tocar(grupo.codigo.buscar);
  };

  it('un plan se propone sin elegir con quién, porque solo hay una manera, y se da un código', async () => {
    abrir(escribirDestino({ que: 'proponer', grupoId: null, guia: 19 }));
    expect(await screen.findByText(ORACION.titulo)).toBeTruthy();
    expect(screen.getByText(grupo.proponer.juntos)).toBeTruthy();
    await escribirEn(grupo.proponer.miNombre, ' Ana ');
    await tocar(grupo.proponer.enviar);
    expect(await screen.findByText(grupo.codigo.deLaLectura)).toBeTruthy();
    expect(screen.getByText(/Caben hasta 30 personas/)).toBeTruthy();
    expect(laFila()).toMatchObject({ iglesiaId: null, alcance: 'invited', guia: 19 });
    expect(datos().personas).toMatchObject([{ usuarioId: YO, nombre: 'Ana', comparto: false }]);
    expect(await misPlanes()).toMatchObject([{ propio: { grupo: { id: laFila().id } } }]);
  });

  it('sin decir cómo quiere que la vean no sale, y se dice qué falta', async () => {
    abrir(escribirDestino({ que: 'proponer', grupoId: null, guia: 19 }));
    await tocar(grupo.proponer.enviar);
    expect(await screen.findByText(grupo.errores.sinTuNombre)).toBeTruthy();
    expect(datos().lecturas).toEqual([]);
  });

  it('con el código se entra, con el nombre que se elija', async () => {
    await invitaLuis();
    await abrirLaDelCodigo();
    expect(await screen.findByText(grupo.queVeran.nombreElegido)).toBeTruthy();
    expect(screen.getByText('Luis')).toBeTruthy();
    await tocar(grupo.ficha.unirme);
    expect(await screen.findByText(grupo.errores.sinTuNombre)).toBeTruthy();
    await escribirEn(grupo.proponer.miNombre, 'Ana');
    await tocar(grupo.ficha.unirme);
    expect(await screen.findByText(grupo.ficha.hecha)).toBeTruthy();
    expect(screen.getByText(grupo.conQuien.juntos)).toBeTruthy();
    expect(datos().personas.at(-1)).toMatchObject({ usuarioId: YO, nombre: 'Ana' });
  });

  it('por dentro se ve a todos por su nombre, y se puede cambiar el de una', async () => {
    await invitaLuis();
    await abrirLaDelCodigo();
    await escribirEn(grupo.proponer.miNombre, 'Ana');
    await tocar(grupo.ficha.unirme);
    await screen.findByText(grupo.ficha.hecha);
    await tocar(/2 personas/);
    expect(await screen.findByText('Luis')).toBeTruthy();
    // A nadie saca quien no la organiza.
    expect(screen.queryByText(grupo.grupo.sacar)).toBeNull();
    await tocar(grupo.grupo.miNombre);
    expect(await screen.findByDisplayValue('Ana')).toBeTruthy();
    await escribirEn(grupo.proponer.miNombre, 'Anita');
    await tocar(es.comun.guardar);
    await waitFor(() => expect(datos().personas.at(-1)).toMatchObject({ nombre: 'Anita' }));
  });

  it('quien la organiza puede sacar a alguien, y el código cambia', async () => {
    abrir(escribirDestino({ que: 'proponer', grupoId: null, guia: 19 }));
    await escribirEn(grupo.proponer.miNombre, 'Ana');
    await tocar(grupo.proponer.enviar);
    await screen.findByText(grupo.codigo.deLaLectura);
    await tocar(es.comun.cerrar);
    const { id, codigo } = laFila();
    await luis.fuentes.grupo.unirse({ lecturaId: id, codigo, comparto: false, nombre: 'Luis' });
    screen.unmount();
    abrir(escribirDestino({ que: 'lectura', id }));
    await tocar(/2 personas/);
    await tocar('Sacar a Luis de la lectura');
    expect(await screen.findByText('¿Sacar a Luis?')).toBeTruthy();
    expect(screen.getByText(grupo.sacar.quePasa)).toBeTruthy();
    expect(datos().personas).toHaveLength(2);
    await tocar(grupo.sacar.si);
    expect(await screen.findByText(grupo.sacar.hecho)).toBeTruthy();
    expect(datos().personas).toMatchObject([{ usuarioId: YO }]);
    expect(laFila().codigo).not.toBe(codigo);
  });
});

describe('unirse', () => {
  beforeEach(() => proponeLuis());

  it('desde la lista: con el grupo, sin compartir, y se dice al entrar', async () => {
    abrir();
    await tocar(TITULO);
    await tocar(grupo.ficha.unirme);

    expect(await screen.findByText(grupo.ficha.hecha)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Hoy leen juntos: Rut 3/ })).toBeTruthy();
    // Ya se va por la misma: no hay nada que elegir.
    expect(screen.queryByText(grupo.miSitio.conElGrupo)).toBeNull();
    expect(datos().personas.at(-1)).toMatchObject({ usuarioId: YO, comparto: false });
    expect(await misPlanes()).toMatchObject([{ diaActual: 3 }]);
  });

  it('sin red no se une, y lo dice', async () => {
    abrir();
    await tocar(TITULO);
    await screen.findByText(grupo.queVeran.titulo);
    datos().red = 'cortada';
    await tocar(grupo.ficha.unirme);
    expect(await screen.findByText(es.errores.cuenta.sinConexion)).toBeTruthy();
    expect(await misPlanes()).toEqual([]);
  });

  it('desde el principio, se puede ir con el grupo más tarde: lo saltado no se da por leído', async () => {
    await yaParticipo({ desde: 'principio' });
    abrirla();
    await tocar(grupo.miSitio.conElGrupo);
    expect(await screen.findByText(grupo.miSitio.yaVas)).toBeTruthy();
    const [plan] = await misPlanes();
    expect(plan).toMatchObject({ diaActual: 3, estado: 'active' });
    expect(await miSeguimiento().diasDe(plan!.id)).toEqual([]);
  });

  it('seguir a mi ritmo se dice una vez, y otro día no se vuelve a preguntar', async () => {
    await yaParticipo();
    await miSeguimiento().saltarA((await misPlanes())[0]!.id, 1);
    const antes = abrirla();
    await tocar(grupo.miSitio.aMiRitmo);
    expect(await screen.findByText(grupo.miSitio.aTuRitmo)).toBeTruthy();
    expect(screen.queryByText(grupo.miSitio.nota)).toBeNull();
    expect(alAbrirPlan).not.toHaveBeenCalled();
    antes.unmount();

    abrirla();
    expect(await screen.findByText(grupo.miSitio.aTuRitmo)).toBeTruthy();
    expect(screen.queryByText(grupo.miSitio.nota)).toBeNull();
    expect(await misPlanes()).toMatchObject([{ diaActual: 1 }]);
  });

  it('si ya participo y el plan no está en este teléfono, se pone en marcha aquí', async () => {
    datos().personas.push({
      lecturaId: ID,
      usuarioId: YO,
      comparto: true,
      desde: '9',
      nombre: null,
    });
    abrirla();
    await tocar(grupo.sinPlan.poner);
    expect(await screen.findByText(grupo.ficha.yaEstas)).toBeTruthy();
    await tocar(grupo.ficha.ponerlaEnMarcha);
    await waitFor(async () => expect(await misPlanes()).toHaveLength(1));
    expect(datos().personas.filter(({ usuarioId }) => usuarioId === YO)).toHaveLength(1);
  });
});

describe('leer juntos', () => {
  beforeEach(() => proponeLuis());

  const leoLaDeHoy = async () => {
    const [plan] = await misPlanes();
    await miSeguimiento().completarDia({
      inscripcionId: plan!.id,
      numero: 3,
      totalDias: 5,
      reflexion: 'Solo para mí.',
    });
  };

  it('dice quién la ha leído y qué se lleva, y nada de quien no', async () => {
    await yaParticipo();
    datos().marcas.push({
      lecturaId: ID,
      usuarioId: 'luis',
      numero: 3,
      leida: HOY,
      animo: 'amen',
    });
    await enviarPensamiento(luis.fuentes, {
      lecturaId: ID,
      numero: 3,
      texto: 'Booz le habló con cariño.',
      usuarioId: 'luis',
    });
    abrirla();
    expect(await screen.findByText('Luis ya leyó la de hoy')).toBeTruthy();
    expect(screen.getByText('Booz le habló con cariño.')).toBeTruthy();
    // Sin haberla leído todavía no hay ánimo que dejar.
    expect(screen.queryByText(grupo.animo.titulo)).toBeNull();
  });

  it('la de hoy se abre en mi plan, y se vuelve aquí', async () => {
    await yaParticipo();
    abrirla();
    await tocar(/Hoy leen juntos: Rut 3/);
    const [plan] = await misPlanes();
    expect(alAbrirPlan).toHaveBeenCalledWith(plan!.id, 3, `lectura:${ID}`);
  });

  it('leída y compartida, se puede dejar un ánimo y quitarlo', async () => {
    await yaParticipo();
    await leoLaDeHoy();
    abrirla();
    await tocar(grupo.animo.amen);
    await waitFor(() =>
      expect(datos().marcas).toMatchObject([{ usuarioId: YO, numero: 3, animo: 'amen' }]),
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: grupo.animo.amen })).toBeSelected(),
    );
    await tocar(grupo.animo.amen);
    await waitFor(() => expect(datos().marcas).toMatchObject([{ animo: null }]));
  });

  it('sin compartir no sube nada; al encenderlo sube lo leído, y al apagarlo se borra', async () => {
    await yaParticipo({ comparto: false });
    await leoLaDeHoy();
    abrirla();
    await screen.findByText(grupo.compartir.etiqueta);
    expect(screen.queryByText(grupo.animo.titulo)).toBeNull();
    expect(datos().marcas).toEqual([]);

    await encender(true);
    await waitFor(() => expect(datos().marcas).toMatchObject([{ usuarioId: YO, numero: 3 }]));
    // Lo que escribí para mí no sale del plan.
    expect(JSON.stringify(datos())).not.toContain('Solo para mí');
    await encender(false);
    await waitFor(() => expect(datos().marcas).toEqual([]));
  });

  it('lo leído sin red sube solo al abrir la aplicación con conexión', async () => {
    await yaParticipo();
    datos().red = 'cortada';
    await leoLaDeHoy();
    datos().red = 'bien';
    renderizar(envuelto(<PlanesAlDia />));
    await waitFor(() => expect(datos().marcas).toMatchObject([{ usuarioId: YO, numero: 3 }]));
  });

  it('«Reintentar» manda también lo que se marcó sin red', async () => {
    const antes = await yaParticipo().then(abrirla);
    await screen.findByText(grupo.semana.titulo);
    antes.unmount();
    await leoLaDeHoy();
    datos().red = 'cortada';
    abrirla();
    const otraVez = await screen.findByRole('button', { name: es.comun.reintentar });
    await waitFor(() => expect(screen.getByText(grupo.deAntes)).toBeTruthy());
    datos().red = 'bien';
    await act(async () => void fireEvent.press(otraVez));
    await waitFor(() => expect(datos().marcas).toMatchObject([{ usuarioId: YO, numero: 3 }]));
  });

  it('se entra en la de otro día, y al volver se está en el grupo', async () => {
    await yaParticipo();
    abrirla();
    await tocar('Rut 2');
    expect(await screen.findByRole('button', { name: 'Leer Rut 2' })).toBeTruthy();
    expect(screen.getByText('Martes, 29 de diciembre')).toBeTruthy();
    await tocar(es.comun.volver);
    expect(await screen.findByText(grupo.semana.titulo)).toBeTruthy();
  });
});

describe('lo que me llevo', () => {
  beforeEach(async () => {
    await proponeLuis();
    await yaParticipo();
  });
  const FRASE = 'Rut se quedó cuando podía irse.';
  const escribo = async (texto: string) => {
    await escribirEn(grupo.llevo.campo, texto);
    await tocar(grupo.llevo.enviar);
  };

  it('si puede herir se avisa antes, y se envía al volver a pulsar sin cambiarlo', async () => {
    const DURO = 'También a ella la llamarían puta.';
    abrirla();
    await tocar(grupo.llevo.escribir);
    await escribo(DURO);
    expect(await screen.findByText(es.errores.loQueHiere.alEnviar)).toBeTruthy();
    expect(datos().copias).toHaveLength(0);
    await tocar(grupo.llevo.enviar);
    expect(await screen.findByText('Le ha llegado a 1 persona.')).toBeTruthy();
    expect(await screen.findByText(DURO)).toBeTruthy();
  });

  it('se escribe, llega sellado, se cambia y se quita para todos', async () => {
    abrirla();
    await tocar(grupo.llevo.escribir);
    await escribo(FRASE);
    expect(await screen.findByText('Le ha llegado a 1 persona.')).toBeTruthy();
    expect(await screen.findByText(FRASE)).toBeTruthy();
    expect(JSON.stringify(datos().copias)).not.toContain('se quedó');

    await tocar(grupo.llevo.misOpciones);
    await tocar(grupo.llevo.cambiar);
    expect(await screen.findByDisplayValue(FRASE)).toBeTruthy();
    await escribo('Y Noemí también.');
    expect(await screen.findByText('Y Noemí también.')).toBeTruthy();
    expect(screen.queryByText(FRASE)).toBeNull();

    await tocar(grupo.llevo.misOpciones);
    await tocar(grupo.llevo.retirar);
    expect(await screen.findByText(grupo.llevo.retirarPregunta)).toBeTruthy();
    await tocar(grupo.llevo.retirarSi);
    expect(await screen.findByText(grupo.llevo.hecho.retirar)).toBeTruthy();
    expect(datos().copias).toEqual([]);
  });

  it('sin red no se da por enviado, y lo escrito sigue ahí', async () => {
    abrirla();
    await tocar(grupo.llevo.escribir);
    datos().red = 'cortada';
    await escribo(FRASE);
    expect(await screen.findByText(es.errores.cuenta.sinConexion)).toBeTruthy();
    expect(screen.getByDisplayValue(FRASE)).toBeTruthy();
    expect(datos().copias).toEqual([]);
  });

  it('de una a la que tardarán en llegar todavía no se escribe, y se dice cuándo', async () => {
    // Los miércoles desde hoy: la última es dentro de un mes.
    laFila().dias = [3];
    laFila().empieza = HOY;
    abrirla();
    for (let semana = 0; semana < 4; semana += 1) await tocar(grupo.semana.siguiente);
    await tocar('Judas 1');
    expect(await screen.findByText(grupo.llevo.aunNo)).toBeTruthy();
    expect(screen.queryByRole('button', { name: grupo.llevo.escribir })).toBeNull();
  });

  const deLuis = async () => {
    await enviarPensamiento(luis.fuentes, {
      lecturaId: ID,
      numero: 3,
      texto: 'Booz le habló con cariño.',
      usuarioId: 'luis',
    });
    abrirla();
    await tocar('Más opciones: lo de Luis');
  };

  it('el de otra persona se quita de mi lista, sin que lo pierda nadie más', async () => {
    await deLuis();
    await tocar(grupo.llevo.quitar);
    await tocar(grupo.llevo.quitarSi);
    expect(await screen.findByText(grupo.llevo.hecho.quitar)).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('Booz le habló con cariño.')).toBeNull());
  });

  it('se deja de recibir de alguien, y se dice hasta dónde llega', async () => {
    await deLuis();
    await tocar(grupo.llevo.dejar);
    expect(await screen.findByText(grupo.llevo.dejarPregunta)).toBeTruthy();
    await tocar(grupo.llevo.dejarSi);
    expect(await screen.findByText(grupo.llevo.hecho.dejarDeRecibir)).toBeTruthy();
    expect(mockGente.iglesia.datos.bloqueos).toEqual([{ de: YO, a: 'luis' }]);
  });

  it('se avisa de un abuso con un motivo, sin que salga el texto', async () => {
    await deLuis();
    await tocar(grupo.llevo.avisar);
    expect(await screen.findByText(grupo.llevo.avisarNota)).toBeTruthy();
    await tocar(`${es.compartir.recibidas.motivo}: ${es.compartir.recibidas.motivos.other}`);
    await tocar(es.compartir.recibidas.avisarSi);
    expect(await screen.findByText(grupo.llevo.hecho.avisar)).toBeTruthy();
    expect(datos().avisos).toMatchObject([{ de: YO }]);
    expect(JSON.stringify(datos().avisos)).not.toContain('Booz');
  });
});

describe('quien la organiza', () => {
  beforeEach(async () => {
    await proponerLectura(misFuentes(), {
      id: ID,
      sitio: { alcance: 'group', id: 'jueves' },
      plan: planPropioDePrueba({ empieza: '2026-12-28' }),
      comparto: false,
    });
    const { lecturas } = await verLecturas(luis.fuentes, 'luis');
    await unirseALectura(luis.fuentes, {
      ficha: lecturas[0]!,
      comparto: false,
      desde: 'conElGrupo',
      hoy: HOY,
    });
  });
  const delMenu = async (cual: string) => {
    await tocar(es.comun.masOpciones);
    await tocar(cual);
  };

  it('pone una semana de descanso, y el calendario se corre también en mi plan', async () => {
    abrirla();
    await delMenu(grupo.menu.descansos);
    await tocar(grupo.descansos.poner);
    expect(await screen.findByText('Del 31 dic al 6 ene')).toBeTruthy();
    expect(laFila().descansos).toEqual([{ desde: '2026-12-31', hasta: '2027-01-06' }]);
    await waitFor(async () =>
      expect((await misPlanes())[0]!.propio!.grupo!.descansos).toHaveLength(1),
    );
    await tocar('Quitar el descanso: Del 31 dic al 6 ene');
    expect(await screen.findByText(grupo.descansos.ninguno)).toBeTruthy();
  });

  it('le cambia el nombre', async () => {
    abrirla();
    await delMenu(grupo.menu.renombrar);
    await escribirEn(grupo.renombrar.campo, 'Rut, entre amigos');
    await tocar(es.comun.guardar);
    expect(await screen.findByRole('header', { name: 'Rut, entre amigos' })).toBeTruthy();
  });

  it('ve quiénes participan por su nombre, y nada de lo que ha leído cada cual', async () => {
    abrirla();
    await tocar(grupo.grupo.quienes);
    expect(await screen.findByText('Luis')).toBeTruthy();
    expect(screen.getByText(grupo.grupo.organiza)).toBeTruthy();
    expect(screen.queryByText(/Luis.*(leyó|leído|falta)/)).toBeNull();
  });

  it('la termina para todo el grupo, y su plan sigue siendo suyo', async () => {
    abrirla();
    await delMenu(grupo.menu.terminar);
    expect(await screen.findByText(grupo.terminar.quePasa)).toBeTruthy();
    await tocar(grupo.terminar.si);
    expect(await screen.findByText(grupo.terminar.hecho)).toBeTruthy();
    // Iban por la tercera de cinco: lo leyeron juntos hasta ahí, y no entera.
    expect(screen.getByText(grupo.final.aMedias.titulo)).toBeTruthy();
    expect(laFila().cerrada).toBe(true);
    expect(await misPlanes()).toMatchObject([{ estado: 'active' }]);
  });

  it('al salir pasa a otra persona, y se dice en la lista', async () => {
    abrirla();
    await delMenu(grupo.menu.salir);
    expect(await screen.findByText(grupo.salir.quePasaSiOrganizas)).toBeTruthy();
    await tocar(grupo.salir.si);
    expect(await screen.findByText(grupo.salir.hecho)).toBeTruthy();
    expect(laFila().organizadorId).toBe('luis');
    expect(await misPlanes()).toMatchObject([{ propio: { grupo: null } }]);
  });

  it('la retira, y nadie la ve', async () => {
    abrirla();
    await delMenu(grupo.menu.retirar);
    await tocar(grupo.retirar.si);
    expect(await screen.findByText(grupo.retirar.hecho)).toBeTruthy();
    expect(datos().lecturas).toEqual([]);
  });

  it('prepara la reunión en su Agenda, y desde ahí la abre', async () => {
    abrirla();
    await tocar(grupo.grupo.reunion);
    expect(await screen.findByDisplayValue('Reunión: Los jueves en casa')).toBeTruthy();
    expect(screen.getByDisplayValue('Lo que leímos: Rut 1–3')).toBeTruthy();
    // De lo que se hablará no hay nada tratado todavía.
    expect(screen.queryByRole('checkbox')).toBeNull();
    await tocar(grupo.reunion.apuntar);
    expect(await screen.findByText(/Apuntada en tu Agenda para el miércoles/)).toBeTruthy();
    await tocar(grupo.reunion.abrir);
    expect(alAbrirEnLaAgenda).toHaveBeenCalledWith(expect.any(String), HOY);
  });
});

describe('si el grupo ha dicho cuándo se reúne', () => {
  it('la reunión se propone para ese día y a esa hora, con lo que se habrá leído', async () => {
    const jueves = mockGente.iglesia.datos.grupos.findIndex(({ id }) => id === 'jueves');
    mockGente.iglesia.datos.grupos[jueves] = {
      ...mockGente.iglesia.datos.grupos[jueves]!,
      meeting_schedule: { dias: [4], hora: '20:00', lugar: null },
    };
    await proponeLuis();
    await yaParticipo();
    abrirla();
    await tocar(grupo.grupo.reunion);
    // El jueves ya habrán leído también Rut 4.
    expect(await screen.findByDisplayValue('Lo que leímos: Rut 1–4')).toBeTruthy();
    await tocar(grupo.reunion.apuntar);
    expect(await screen.findByText(/Apuntada en tu Agenda para el jueves/)).toBeTruthy();
    await tocar(grupo.reunion.abrir);
    expect(alAbrirEnLaAgenda).toHaveBeenCalledWith(expect.any(String), '2026-12-31');
  });
});

describe('sin conexión', () => {
  it('se ve lo último, y se dice de cuándo es; en el teléfono está cifrado', async () => {
    await proponeLuis();
    await yaParticipo();
    datos().marcas.push({
      lecturaId: ID,
      usuarioId: 'luis',
      numero: 3,
      leida: HOY,
      animo: null,
    });
    await enviarPensamiento(luis.fuentes, {
      lecturaId: ID,
      numero: 3,
      texto: 'Booz le habló con cariño.',
      usuarioId: 'luis',
    });
    const conRed = abrirla();
    expect(await screen.findByText('Booz le habló con cariño.')).toBeTruthy();
    await waitFor(() => expect(screen.getByText('Luis ya leyó la de hoy')).toBeTruthy());
    conRed.unmount();

    datos().red = 'cortada';
    abrirla();
    expect(await screen.findByText('Booz le habló con cariño.')).toBeTruthy();
    expect(screen.getByText('Luis ya leyó la de hoy')).toBeTruthy();
    expect(await screen.findByText(grupo.deAntes)).toBeTruthy();
    // Ni el nombre ni lo que escribió están a la vista en la base del teléfono.
    const guardado = JSON.stringify([
      await almacen.listarDescargas(TIPO_LECTURAS_VISTAS),
      await almacen.listarDescargas(TIPO_LECTURA_VISTA),
    ]);
    expect(guardado).toContain(`${ID}:3`);
    expect(guardado).not.toMatch(/Booz|Luis/);
  });
});

describe('lo que se deja a medias', () => {
  const FRASE = 'Rut se quedó cuando podía irse.';
  const borradores = () => mio.almacen.listarBorradores();
  /** El sistema cierra la aplicación, y desde Inicio se sigue por donde se iba. */
  const seguirDesdeInicio = async (
    cerrar: () => void,
    recuperado: string = es.borradores.recuperado,
  ) => {
    cerrar();
    await waitFor(async () => expect(await borradores()).toHaveLength(1));
    const [borrador] = await borradores();
    const cerrado = await mio.almacen.obtenerBorrador(borrador!.tipo, borrador!.clave);
    expect(cerrado).not.toBeNull();
    renderizar(
      envuelto(<PlanesContenedor porSeguir={{ clave: borrador!.clave }} alLeer={alVolver} />),
    );
    expect(await screen.findByText(recuperado)).toBeTruthy();
    return JSON.stringify(cerrado);
  };
  const alAcabarNoQuedaNada = () => waitFor(async () => expect(await borradores()).toEqual([]));

  it('lo que me llevo: sigue ahí, cifrado, y al enviarlo ya no está pendiente', async () => {
    await proponeLuis();
    await yaParticipo();
    const antes = abrirla();
    await tocar(grupo.llevo.escribir);
    await escribirEn(grupo.llevo.campo, FRASE);
    expect(await seguirDesdeInicio(antes.unmount)).not.toContain('quedó');
    expect(screen.getByDisplayValue(FRASE)).toBeTruthy();
    await tocar(grupo.llevo.enviar);
    expect(await screen.findByText(FRASE)).toBeTruthy();
    await alAcabarNoQuedaNada();
  });

  it('una propuesta: se sigue por donde se iba, y con el mismo grupo', async () => {
    const antes = abrir('proponer:jueves');
    await tocar(/Los cuatro Evangelios/);
    const otro = await screen.findByRole('radio', { name: /^Otro/ });
    await act(async () => void fireEvent.press(otro));
    // Aquí se elige, no se escribe: se dice de otra manera.
    const { seguimos } = es.planes.propio.crear;
    expect(await seguirDesdeInicio(antes.unmount, seguimos)).not.toContain('MAT');
    expect(screen.getByText(grupo.proponer.asiQueda)).toBeTruthy();
    expect(screen.getByText('Los jueves en casa')).toBeTruthy();
    await tocar(grupo.proponer.enviar);
    expect(await screen.findByText(/Quienes están en Los jueves en casa/)).toBeTruthy();
    await alAcabarNoQuedaNada();
  });

  it('la reunión que se preparaba, con sus preguntas', async () => {
    await proponeLuis();
    await yaParticipo();
    const antes = abrirla();
    await tocar(grupo.grupo.reunion);
    await act(async () =>
      fireEvent.changeText(
        await screen.findByDisplayValue(grupo.reunion.pregunta1),
        '¿Por qué se quedó Rut?',
      ),
    );
    expect(await seguirDesdeInicio(antes.unmount)).not.toContain('quedó');
    expect(screen.getByDisplayValue('¿Por qué se quedó Rut?')).toBeTruthy();
    await tocar(grupo.reunion.apuntar);
    expect(await screen.findByText(/Apuntada en tu Agenda/)).toBeTruthy();
    await alAcabarNoQuedaNada();
  });

  it('si ya no se lee con ese grupo, se enseña para copiarlo, y se suelta cuando se diga', async () => {
    await proponeLuis();
    await yaParticipo();
    const antes = abrirla();
    await tocar(grupo.llevo.escribir);
    await escribirEn(grupo.llevo.campo, FRASE);
    datos().personas.splice(1);
    datos().personas[0] = { ...datos().personas[0]!, usuarioId: 'luis' };
    await seguirDesdeInicio(antes.unmount);
    expect(screen.getByText(FRASE)).toBeTruthy();
    expect(screen.getByText(grupo.aMedias.lectura)).toBeTruthy();
    expect(screen.queryByRole('button', { name: grupo.llevo.enviar })).toBeNull();
    await tocar(es.borradores.descartar);
    // Lo que queda es la ficha, por si se quiere volver.
    expect(await screen.findByRole('button', { name: grupo.ficha.unirme })).toBeTruthy();
    await alAcabarNoQuedaNada();
  });

  it('una propuesta de cuando se estaba en una iglesia no deja a nadie en un callejón', async () => {
    const antes = abrir('proponer:jueves');
    await tocar(/Los cuatro Evangelios/);
    const otro = await screen.findByRole('radio', { name: /^Otro/ });
    await act(async () => void fireEvent.press(otro));
    datos().red = 'soloDeIglesia';
    mockGente.iglesia.datos.membresias.splice(0);
    await seguirDesdeInicio(antes.unmount);
    expect(screen.getByText('Los cuatro Evangelios')).toBeTruthy();
    await tocar(es.borradores.descartar);
    expect(await screen.findByText(grupo.sinIglesia.titulo)).toBeTruthy();
    await alAcabarNoQuedaNada();
  });

  it('sin saber si ya se había escrito algo no se ofrece un campo vacío que lo pise', async () => {
    await proponeLuis();
    await yaParticipo();
    const { fuentes } = mockGente.telefonoDe(YO);
    await verLecturas(fuentes, YO);
    const antes = abrir();
    await screen.findByText(TITULO);
    antes.unmount();
    datos().red = 'cortada';
    abrir(escribirDestino({ que: 'escribir', id: ID, numero: 3 }));
    expect(await screen.findByRole('button', { name: es.comun.reintentar })).toBeTruthy();
    expect(screen.queryByLabelText(grupo.llevo.campo)).toBeNull();
  });
});

describe('si la lectura ya no está', () => {
  it('mi plan no se suelta solo: lo decido yo', async () => {
    await proponeLuis();
    await yaParticipo();
    datos().lecturas.splice(0);
    datos().personas.splice(0);
    abrirla();
    expect(await screen.findByText(grupo.yaNoEsta.texto)).toBeTruthy();
    expect(await misPlanes()).toMatchObject([{ propio: { grupo: { id: ID } } }]);
    await tocar(grupo.yaNoEsta.seguir);
    await waitFor(async () =>
      expect(await misPlanes()).toMatchObject([{ propio: { grupo: null }, estado: 'active' }]),
    );
  });
});

describe('un plan guiado con el grupo', () => {
  const ORACION = planDeLaCasa(19, 'es')!.plan;
  const objetivoDe = (semana: number): string => ORACION.guia.semanas[semana - 1]!.objetivo;
  /** Empezó el lunes: hoy van por el tercer día. */
  const delQueEmpezo = () => ({
    ...propioDeLaCasa({ guia: 19, idioma: 'es', hoy: HOY }),
    empieza: '2026-12-28',
  });
  const proponeLuisElGuiado = () => proponeLuis({ plan: delQueEmpezo() });
  const enPlanes = (clave: string) =>
    renderizar(envuelto(<PlanesContenedor porSeguir={{ clave }} alLeer={() => undefined} />));
  const casilla = (nombre: string) => screen.findByRole('checkbox', { name: new RegExp(nombre) });
  const marcar = async (nombre: string) => {
    const cual = await casilla(nombre);
    await act(async () => void fireEvent.press(cual));
  };

  it('desde su ficha se propone a mi grupo sin elegir nada más que cuándo', async () => {
    enPlanes('casa:19');
    await tocar(new RegExp(es.planes.ficha.enGrupo));
    await tocar(/Los jueves en casa/);
    expect(await screen.findByText(ORACION.titulo)).toBeTruthy();
    await tocar(grupo.proponer.enviar);
    expect(await screen.findByText(/Quienes están en Los jueves en casa/)).toBeTruthy();
    expect(laFila()).toMatchObject({ guia: 19, empieza: '2027-01-04', titulo: ORACION.titulo });
    expect(await misPlanes()).toMatchObject([
      { propio: { guia: 19, empieza: '2027-01-04', grupo: { id: laFila().id } } },
    ]);
  });

  it('uno para el matrimonio va directo a la pareja, y se puede cambiar', async () => {
    enPlanes('casa:33');
    await tocar(new RegExp(es.planes.ficha.enGrupo_matrimonio));
    expect(await screen.findByLabelText(grupo.proponer.miNombre)).toBeTruthy();
    await tocar(grupo.proponer.juntos);
    await tocar(/Los jueves en casa/);
    expect(await screen.findByText(planDeLaCasa(33, 'es')!.plan.titulo)).toBeTruthy();
    expect(screen.queryByLabelText(grupo.proponer.miNombre)).toBeNull();
  });

  it('también al proponer una lectura: se elige de la lista, y volver no obliga a empezar', async () => {
    abrir();
    await tocar(grupo.proponer.titulo);
    await tocar(/Los jueves en casa/);
    await tocar(new RegExp(grupo.proponer.guiado));
    await tocar(/^Una vida de oración/);
    // Viene de una lista, sin haber leído su ficha: se dice de qué va.
    expect(await screen.findByText(ORACION.descripcion)).toBeTruthy();
    await tocar(es.comun.volver);
    await tocar(/^Romanos/);
    await tocar(es.comun.volver);
    await tocar(es.comun.volver);
    expect(await screen.findByText(es.planes.propio.crear.que_grupo)).toBeTruthy();
    await tocar(new RegExp(grupo.proponer.guiado));
    await tocar(/^Una vida de oración/);
    await tocar(grupo.proponer.enviar);
    expect(await screen.findByText(/Quienes están en Los jueves en casa/)).toBeTruthy();
    expect(laFila()).toMatchObject({ guia: 19, grupoId: 'jueves', titulo: ORACION.titulo });
  });

  it('sin red no se da por propuesto, y al repetirlo sale una sola vez', async () => {
    abrir(escribirDestino({ que: 'proponer', grupoId: 'jueves', guia: 19 }));
    await screen.findByText(ORACION.titulo);
    datos().red = 'cortada';
    await tocar(grupo.proponer.enviar);
    expect(await screen.findByText(es.errores.cuenta.sinConexion)).toBeTruthy();
    expect(await misPlanes()).toEqual([]);
    datos().red = 'bien';
    await tocar(grupo.proponer.enviar);
    expect(await screen.findByText(/Quienes están en Los jueves en casa/)).toBeTruthy();
    expect(datos().lecturas).toHaveLength(1);
  });

  it('sin nadie con quien, se explica qué hace falta, y no un borrador que no existe', async () => {
    datos().red = 'soloDeIglesia';
    mockGente.iglesia.datos.membresias.splice(0);
    abrir(escribirDestino({ que: 'proponer', grupoId: null, guia: 19 }));
    expect(await screen.findByText(grupo.sinIglesia.titulo)).toBeTruthy();
  });

  it('quien se une sabe qué va a hacer, y hoy se abre su día guiado', async () => {
    await proponeLuisElGuiado();
    abrirla();
    expect(await screen.findByText('Un plan guiado de 21 días')).toBeTruthy();
    expect(screen.getByText(ORACION.descripcion!)).toBeTruthy();
    await tocar(grupo.ficha.unirme);
    await tocar(/Hoy leen juntos.*Aprender a agradecer/);
    const [plan] = await misPlanes();
    expect(alAbrirPlan).toHaveBeenCalledWith(
      plan!.id,
      3,
      escribirDestino({ que: 'lectura', id: ID }),
    );
  });

  it('el objetivo de la semana se marca, lo ve el grupo si comparto, y se puede quitar', async () => {
    await proponeLuisElGuiado();
    await yaParticipo();
    mockGente.lecturas.cumple('luis', ID, 1);
    abrirla();
    expect(await screen.findByText('Luis ya lo hizo')).toBeTruthy();
    await marcar(objetivoDe(1));
    await waitFor(() => expect(datos().cumplidos).toHaveLength(2));
    expect(await misPlanes()).toMatchObject([{ objetivos: [1] }]);
    expect(await screen.findByText(grupo.objetivo.hechoElGrupo)).toBeTruthy();
    await marcar(objetivoDe(1));
    await waitFor(() => expect(datos().cumplidos).toHaveLength(1));
  });

  it('sin red no se da por quitado de donde lo ve el grupo, y se dice', async () => {
    await proponeLuisElGuiado();
    await yaParticipo();
    abrirla();
    await marcar(objetivoDe(1));
    await waitFor(() => expect(datos().cumplidos).toHaveLength(1));
    datos().red = 'cortada';
    await marcar(objetivoDe(1));
    expect(await screen.findByText(es.errores.cuenta.sinConexion)).toBeTruthy();
    expect(await misPlanes()).toMatchObject([{ objetivos: [1] }]);
  });

  it('el que pone quien organiza sale también en mi plan', async () => {
    await proponeLuisElGuiado();
    await yaParticipo();
    datos().objetivos.push({
      id: 'o1',
      lecturaId: ID,
      semana: 1,
      texto: 'Orar por el barrio',
      de: 'luis',
    });
    enPlanes((await misPlanes())[0]!.id);
    await marcar('Orar por el barrio');
    await waitFor(() => expect(datos().cumplidos).toMatchObject([{ usuarioId: YO, semana: 1 }]));
    expect(screen.queryByText(objetivoDe(1))).toBeNull();
  });

  it('del de otra persona se puede avisar, y del que trae el plan no', async () => {
    await proponeLuisElGuiado();
    await yaParticipo();
    datos().objetivos.push({ id: 'o1', lecturaId: ID, semana: 1, texto: 'Algo feo', de: 'luis' });
    abrirla();
    await tocar(grupo.objetivo.todosNombre);
    await tocar(/Semana 1/);
    await tocar(grupo.menu.avisar);
    expect(await screen.findByText(grupo.avisar.objetivoNota)).toBeTruthy();
    await tocar(`${es.compartir.recibidas.motivo}: ${es.compartir.recibidas.motivos.other}`);
    await tocar(es.compartir.recibidas.avisarSi);
    expect(await screen.findByText(grupo.avisar.hecho)).toBeTruthy();
    expect(datos().avisos).toMatchObject([{ de: YO }]);
  });

  describe('si lo organizo', () => {
    beforeEach(async () => {
      await proponerLectura(misFuentes(), {
        id: ID,
        sitio: { alcance: 'group', id: 'jueves' },
        plan: delQueEmpezo(),
        comparto: false,
      });
    });

    it('cambio el de una semana, y puedo volver al del plan', async () => {
      abrirla();
      await tocar(es.comun.masOpciones);
      await tocar(grupo.menu.objetivos);
      await tocar(/Semana 2/);
      await tocar(grupo.objetivos.cambiar);
      await tocar(grupo.ponerObjetivo.idea.llamar);
      await tocar(es.comun.guardar);
      expect(await screen.findByText(grupo.objetivo.guardado)).toBeTruthy();
      expect(datos().objetivos).toMatchObject([
        { semana: 2, texto: grupo.ponerObjetivo.idea.llamar },
      ]);
      expect(screen.getByText(grupo.ponerObjetivo.idea.llamar)).toBeTruthy();

      await tocar(/Semana 2/);
      await tocar(grupo.objetivos.cambiar);
      await tocar(grupo.ponerObjetivo.volver);
      await tocar(grupo.ponerObjetivo.volver);
      expect(await screen.findByText(grupo.objetivo.devuelto)).toBeTruthy();
      expect(datos().objetivos).toEqual([]);
      expect(await screen.findByText(objetivoDe(2))).toBeTruthy();
    });

    it('la reunión se prepara con lo leído y con lo que se buscaba', async () => {
      abrirla();
      await tocar(grupo.grupo.reunion);
      expect(await screen.findByDisplayValue(new RegExp(objetivoDe(1).slice(0, 25)))).toBeTruthy();
    });
  });

  it('por capítulos también: quien organiza lo pone desde el grupo, y sin el servidor al día no se ofrece', async () => {
    await proponerLectura(misFuentes(), {
      id: ID,
      sitio: { alcance: 'group', id: 'jueves' },
      plan: planPropioDePrueba({ empieza: '2026-12-28' }),
      comparto: false,
    });
    datos().red = 'sinObjetivos';
    const antes = abrirla();
    await screen.findByText(grupo.semana.titulo);
    expect(screen.queryByText(grupo.objetivo.poner)).toBeNull();
    antes.unmount();

    datos().red = 'bien';
    abrirla();
    await tocar(new RegExp(grupo.objetivo.poner));
    await escribirEn(grupo.ponerObjetivo.campo, 'Leer juntos en voz alta');
    await tocar(es.comun.guardar);
    expect(await screen.findByText(grupo.objetivo.guardado)).toBeTruthy();
    expect(await casilla('Leer juntos en voz alta')).toBeTruthy();
  });
});

describe('por dónde se entra', () => {
  it('desde Planes, y al cerrar se vuelve a Planes', async () => {
    renderizar(envuelto(<PlanesContenedor alLeer={() => undefined} />));
    await tocar(new RegExp(`^${grupo.titulo}`));
    expect(await screen.findByText(grupo.vacia.titulo)).toBeTruthy();
    await tocar(es.comun.volver);
    expect(await screen.findByRole('header', { name: es.planes.titulo })).toBeTruthy();
  });

  it('en mi plan se ve qué lee hoy el grupo, y se abre el grupo', async () => {
    await proponeLuis();
    await yaParticipo({ desde: 'principio' });
    const [plan] = await misPlanes();
    renderizar(
      envuelto(<PlanesContenedor porSeguir={{ clave: plan!.id }} alLeer={() => undefined} />),
    );
    await tocar(/Hoy leen juntos: Rut 3/);
    expect(await screen.findByText(grupo.semana.titulo)).toBeTruthy();
    expect(screen.getByText('Los jueves en casa')).toBeTruthy();
  });

  const enMiPlan = async () => {
    const [plan] = await misPlanes();
    renderizar(
      envuelto(<PlanesContenedor porSeguir={{ clave: plan!.id }} alLeer={() => undefined} />),
    );
    await screen.findByRole('button', { name: /Hoy leen juntos: Rut 3/ });
    return plan!;
  };

  it('quien la marca en su plan deja ahí mismo su ánimo para el grupo', async () => {
    await proponeLuis();
    await yaParticipo();
    const plan = await enMiPlan();
    expect(screen.queryByText(grupo.animo.titulo)).toBeNull();
    await tocar(es.planes.propio.plan.marcar);
    await tocar(grupo.animo.amen);
    await waitFor(() =>
      expect(datos().marcas).toMatchObject([{ usuarioId: YO, numero: 3, animo: 'amen' }]),
    );
    expect(await miSeguimiento().diasDe(plan.id)).toMatchObject([{ numero: 3, animo: 'amen' }]);
  });

  it('sin compartir no hay ánimo que dejar: a nadie le llegaría', async () => {
    await proponeLuis();
    await yaParticipo({ comparto: false });
    await enMiPlan();
    await tocar(es.planes.propio.plan.marcar);
    await act(async () => undefined);
    expect(screen.queryByText(grupo.animo.titulo)).toBeNull();
  });

  it('el plan abierto desde el grupo vuelve al grupo al cerrarlo', async () => {
    await proponeLuis();
    await yaParticipo();
    renderizar(envuelto(<PlanesContenedor alLeer={() => undefined} />));
    await tocar(new RegExp(`^${grupo.titulo}`));
    await tocar(new RegExp(TITULO));
    await tocar(/Hoy leen juntos: Rut 3/);
    await tocar(es.comun.volver);
    expect(await screen.findByText(grupo.semana.titulo)).toBeTruthy();
  });

  it('y también si entre medias se ha ido a leer a la Biblia', async () => {
    await proponeLuis();
    await yaParticipo();
    const [plan] = await misPlanes();
    let alAcabarDeLeer = (_: PorSeguir): void => undefined;
    const Pestana = () => {
      const [porSeguir, setPorSeguir] = useState<PorSeguir>();
      alAcabarDeLeer = setPorSeguir;
      return <PlanesContenedor porSeguir={porSeguir} alLeer={() => undefined} />;
    };
    renderizar(envuelto(<Pestana />));
    await tocar(new RegExp(`^${grupo.titulo}`));
    await tocar(new RegExp(TITULO));
    await tocar(/Hoy leen juntos: Rut 3/);
    // Al dar por leído el último capítulo, la Biblia manda de vuelta a su plan.
    await act(async () => alAcabarDeLeer({ clave: plan!.id }));
    await tocar(es.comun.volver);
    expect(await screen.findByText(grupo.semana.titulo)).toBeTruthy();
  });

  it('en Planes se dice con quién es, y por qué hoy no toca nada', async () => {
    await proponeLuis();
    await yaParticipo();
    const descansos = [{ desde: '2026-12-29', hasta: '2027-01-02' }];
    laFila().descansos = descansos;
    renderizar(envuelto(<PlanesContenedor alLeer={() => undefined} />));
    expect(
      await screen.findByText('Con Los jueves en casa · De descanso hasta el sábado'),
    ).toBeTruthy();
  });

  it('desde fuera, con su clave, directa a proponer a ese grupo', async () => {
    renderizar(
      envuelto(
        <PlanesContenedor
          porSeguir={{ clave: claveDelGrupo('proponer:jueves') }}
          alLeer={() => undefined}
        />,
      ),
    );
    expect(await screen.findByText(es.planes.propio.crear.que_grupo)).toBeTruthy();
  });

  it('en la tarjeta de su grupo, en Iglesia: la que hay, o proponer', async () => {
    const alAbrir = jest.fn();
    const antes = renderizar(
      envuelto(<LecturaDeUnGrupo grupoId="jueves" enSuTarjeta alAbrir={alAbrir} />),
    );
    await tocar(new RegExp(grupo.enIglesia.ninguna));
    expect(alAbrir).toHaveBeenCalledWith({ que: 'proponer', grupoId: 'jueves' });
    antes.unmount();

    await proponeLuis();
    renderizar(envuelto(<LecturaDeUnGrupo grupoId="jueves" enSuTarjeta alAbrir={alAbrir} />));
    const fila = await screen.findByRole('button', { name: new RegExp(TITULO) });
    expect(within(fila).getByText(grupo.enIglesia.ver)).toBeTruthy();
    await act(async () => void fireEvent.press(fila));
    expect(alAbrir).toHaveBeenCalledWith({ que: 'lectura', id: ID });
  });

  it('en Iglesia no se enseña nada si no se puede saber: ni error ni hueco', async () => {
    datos().red = 'sinMigracion';
    renderizar(envuelto(<LecturaDeUnGrupo grupoId="jueves" enSuTarjeta alAbrir={alVolver} />));
    await act(async () => new Promise((listo) => setTimeout(listo, 50)));
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('borrar el plan con el que se lee', () => {
  const { borrar, borrarDelGrupo, borrarPregunta } = es.planes.propio.ajustar;
  const alIrABorrar = async () => {
    await proponeLuis();
    await yaParticipo();
    datos().marcas.push({ lecturaId: ID, usuarioId: YO, numero: 1, leida: HOY, animo: null });
    const [plan] = await misPlanes();
    renderizar(
      envuelto(<PlanesContenedor porSeguir={{ clave: plan!.id }} alLeer={() => undefined} />),
    );
    await tocar(new RegExp(`^${es.planes.propio.plan.ajustar}`));
    await tocar(borrar);
    // Lo que se compartió no está en este teléfono: se dice antes, y no después.
    expect(await screen.findByText(borrarDelGrupo.pregunta)).toBeTruthy();
    expect(screen.queryByText(borrarPregunta)).toBeNull();
  };
  const participo = () => datos().personas.some(({ usuarioId }) => usuarioId === YO);

  it('saliendo de la lectura no queda nada mío a la vista del grupo', async () => {
    await alIrABorrar();
    await tocar(borrarDelGrupo.salir);
    await waitFor(async () => expect(await misPlanes()).toEqual([]));
    expect(participo()).toBe(false);
    expect(datos().marcas).toEqual([]);
  });

  it('o solo el plan, y se sigue participando', async () => {
    await alIrABorrar();
    await tocar(borrarDelGrupo.solo);
    await waitFor(async () => expect(await misPlanes()).toEqual([]));
    expect(participo()).toBe(true);
  });

  it('sin red no se borra a medias: el plan sigue, y se dice', async () => {
    await alIrABorrar();
    datos().red = 'cortada';
    await tocar(borrarDelGrupo.salir);
    expect(await screen.findByText(es.errores.cuenta.sinConexion)).toBeTruthy();
    expect(await misPlanes()).toHaveLength(1);
    expect(participo()).toBe(true);
  });
});

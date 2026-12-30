// Publicar los sermones de una iglesia, y avisar de un abuso en uno.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { useCrearPredicacion } from '@modules/predicaciones/hooks/usePredicaciones';
import { paraEmpezar } from '@modules/predicaciones/use-cases/empezar';
import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import i18n from '@shared/i18n';
import es from '@shared/i18n/locales/es.json';
import type { Referencia } from '@shared/services/contenido/referencia';
import {
  bloquear,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import type { SermonDeIglesia } from '@shared/services/supabase/repositorioOrganizarIglesia';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import {
  crearIglesiaEnMemoria,
  errorDeRed,
  type IglesiaEnMemoria,
} from '@shared/testing/iglesiaEnMemoria';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { PublicarContenedor } from '../screens/PublicarContenedor';
import { SermonesContenedor } from '../screens/SermonesContenedor';
import {
  deUnaPredicacion,
  formularioDePublicacion,
  ordenarPublicaciones,
  sermonQueSeGuarda,
} from '../use-cases/publicarSermon';

const mockAjustes = {};
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => ({ data: mockAjustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: () => undefined }),
}));

const YO = 'usuario-1';
const { sermones: textos, comun, iglesia: deIglesia, errores, compartir } = es;
const { publicar } = textos;
const MATEO: Referencia = {
  libro: 'MAT',
  capitulo: 18,
  versiculoInicio: 21,
  versiculoFin: 35,
};
const SERMON: SermonDeIglesia = {
  id: 'sermon-1',
  iglesiaId: 'iglesia-1',
  titulo: 'Sobre el perdón',
  quienPredico: 'Pablo',
  fecha: '2026-08-30',
  pasajes: ['Mateo 18:21-35'],
  resumen: null,
  video: null,
  audio: null,
  estado: 'published',
};

let iglesia: IglesiaEnMemoria;
let sincronizacion: Sincronizacion;
beforeEach(async () => {
  fingirHoy('2026-08-31T14:00:00.000Z');
  bloquear();
  await olvidarDispositivo(YO);
  await inicializarCuenta({ usuarioId: YO, llave: llaveDePrueba() });
  useEstadoSesion.getState().abrirSesion({ id: YO, correo: 'uno@ejemplo.invalid' }, 'aparato-1');
  sincronizacion = crearSincronizacionDePrueba({ usuarioId: YO, remoto: crearServidorEnMemoria() });
  iglesia = crearIglesiaEnMemoria();
  iglesia.entra(YO, 'Marta', 'leader');
});
afterEach(() => jest.useRealTimers());
afterAll(() => useEstadoSesion.getState().cerrarSesion());

const construir = async () => sincronizacion;
const montar = (pantalla: React.ReactElement) =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={YO}
      dispositivoId="aparato-1"
      construir={construir}
      sincronizarEnSegundoPlano={false}
    >
      <ProveedorNotificaciones servicio={crearServicioNotificaciones(puertoDePrueba().puerto)}>
        {pantalla}
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );
const LaIglesia = (cambios: Partial<ReturnType<IglesiaEnMemoria['para']>['organizar']> = {}) =>
  montar(
    <PublicarContenedor
      iglesia={{ id: 'iglesia-1', nombre: 'Iglesia de prueba' }}
      repositorio={{ ...iglesia.para(YO).organizar, ...cambios }}
      miNombre="Marta"
      alVolver={() => undefined}
    />,
  );
const pulsar = async (name: string | RegExp): Promise<void> => {
  const uno = await screen.findByRole('button', { name });
  jest.setSystemTime(Date.now() + 1000);
  await act(async () => void fireEvent.press(uno));
};
const escribir = async (etiqueta: string | RegExp, texto: string): Promise<void> => {
  const campo = await screen.findByLabelText(etiqueta);
  await act(async () => void fireEvent.changeText(campo, texto));
};
const publicados = () => iglesia.aparte.sermones;

describe('publicar', () => {
  it('con el título basta, y lo ve la iglesia', async () => {
    LaIglesia();
    expect(await screen.findByText(publicar.vacio.titulo)).toBeTruthy();
    await pulsar(publicar.nuevo);
    await escribir(publicar.titulo, 'Sobre el perdón');
    await escribir(new RegExp(`^${publicar.video}`), 'olivo.example/perdon');
    await pulsar(comun.guardar);

    expect(await screen.findByRole('button', { name: /Sobre el perdón/ })).toBeTruthy();
    expect(publicados()).toEqual([
      expect.objectContaining({
        titulo: 'Sobre el perdón',
        // El de hoy, que es lo normal.
        fecha: '2026-08-31',
        video: 'https://olivo.example/perdon',
        estado: 'published',
      }),
    ]);
  });

  it('un borrador se queda para quien lidera, y se publica cuando se quiera', async () => {
    LaIglesia();
    await pulsar(publicar.nuevo);
    await escribir(publicar.titulo, 'La semana que viene');
    fireEvent(await screen.findByLabelText(publicar.publicado), 'valueChange', false);
    expect(await screen.findByText(publicar.publicadoNo)).toBeTruthy();
    await pulsar(comun.guardar);
    expect(await screen.findByText(new RegExp(publicar.estados.draft))).toBeTruthy();
    expect(publicados()[0]?.estado).toBe('draft');

    await pulsar(/La semana que viene/);
    fireEvent(await screen.findByLabelText(publicar.publicado), 'valueChange', true);
    await pulsar(publicar.publicar);
    await waitFor(() => expect(publicados()[0]?.estado).toBe('published'));
    expect(publicados()).toHaveLength(1);
  });

  it('retirarlo pregunta antes, y no se lleva las notas de nadie', async () => {
    publicados().push(SERMON);
    LaIglesia();
    await pulsar(/Sobre el perdón/);
    await pulsar(publicar.retirar);
    expect(await screen.findByText(publicar.retirarQuePasa)).toBeTruthy();
    expect(publicados()[0]?.estado).toBe('published');
    await pulsar(publicar.retirarSi);
    expect(await screen.findByText(new RegExp(publicar.estados.archived))).toBeTruthy();
    expect(publicados()[0]?.estado).toBe('archived');
  });

  it('sin conexión se dice, y lo escrito sigue ahí', async () => {
    LaIglesia({ guardarSermon: () => Promise.reject(errorDeRed()) });
    await pulsar(publicar.nuevo);
    await escribir(publicar.titulo, 'Sobre el perdón');
    await pulsar(comun.guardar);
    expect(await screen.findByText(errores.cuenta.sinConexion)).toBeTruthy();
    expect(screen.getByDisplayValue('Sobre el perdón')).toBeTruthy();
  });

  it('de una predicación propia se traen el título, el día y los pasajes, con su nombre', async () => {
    let crear: ReturnType<typeof useCrearPredicacion> | undefined;
    function Preparar() {
      crear = useCrearPredicacion();
      return null;
    }
    montar(<Preparar />);
    await waitFor(() => expect(crear).toBeDefined());
    await act(async () => {
      await crear!.mutateAsync({
        ...paraEmpezar(i18n.t, {
          sobre: 'Mateo 18:21-35',
          titulo: 'Setenta veces siete',
          fecha: '2026-08-23',
        }),
        proposito: { sepa: 'SOLO MIO', sienta: '', haga: '' },
      });
    });
    screen.unmount();

    LaIglesia();
    await pulsar(publicar.nuevo);
    await pulsar(publicar.traer);
    expect(await screen.findByText(publicar.traerNota)).toBeTruthy();
    await pulsar(/Setenta veces siete/);
    expect(await screen.findByDisplayValue('Setenta veces siete')).toBeTruthy();
    await pulsar(comun.guardar);

    await waitFor(() => expect(publicados()).toHaveLength(1));
    expect(publicados()[0]).toMatchObject({
      titulo: 'Setenta veces siete',
      fecha: '2026-08-23',
      pasajes: ['Mateo 18:21-35'],
      quienPredico: 'Marta',
      resumen: null,
    });
    expect(JSON.stringify(publicados())).not.toContain('SOLO MIO');
  });
});

describe('lo que se manda de un sermón', () => {
  const t = (clave: string): string => clave;
  const formulario = (sermon?: SermonDeIglesia) =>
    formularioDePublicacion(t as never, 's1', sermon, '2026-08-31');

  it('un pasaje escrito de una manera que no se entiende se queda como estaba', () => {
    const escrito = formulario({ ...SERMON, pasajes: ['Salmos escogidos'] });
    expect(escrito.sueltos).toEqual(['Salmos escogidos']);
    expect(sermonQueSeGuarda(t as never, escrito, 'iglesia-1').pasajes).toEqual([
      'Salmos escogidos',
    ]);
  });

  it('corregir uno retirado no lo vuelve a publicar sin querer', () => {
    expect(formulario({ ...SERMON, estado: 'archived' }).publicado).toBe(false);
    expect(formulario().publicado).toBe(true);
  });

  it('de lo propio solo se copian tres cosas', () => {
    const suya = { titulo: 'Uno', fecha: '2026-08-30', pasajes: [MATEO], lugar: 'Sala' };
    expect(deUnaPredicacion(suya as never)).toEqual({
      titulo: 'Uno',
      fecha: '2026-08-30',
      pasajes: [MATEO],
    });
  });

  it('la que no tiene día no borra el que ya estaba puesto', () => {
    expect(deUnaPredicacion({ titulo: 'Uno', fecha: null, pasajes: [] })).toEqual({
      titulo: 'Uno',
      pasajes: [],
    });
  });

  it('lo que está a medias va primero, y lo retirado, al final', () => {
    const uno = (id: string, estado: SermonDeIglesia['estado'], fecha: string) => ({
      ...SERMON,
      id,
      estado,
      fecha,
    });
    expect(
      ordenarPublicaciones([
        uno('viejo', 'published', '2026-01-04'),
        uno('retirado', 'archived', '2026-08-30'),
        uno('nuevo', 'published', '2026-08-30'),
        uno('a medias', 'draft', '2026-01-01'),
      ]).map(({ id }) => id),
    ).toEqual(['a medias', 'nuevo', 'viejo', 'retirado']);
  });
});

it('de un sermón publicado se puede avisar, sin que la iglesia lo sepa', async () => {
  iglesia.datos.sermones.push({
    id: 'sermon-1',
    church_id: 'iglesia-1',
    title: 'Sobre el perdón',
    speaker_name: 'Pablo',
    sermon_date: '2026-08-30',
    public_summary: null,
    bible_references: [],
    audio_path: null,
    video_url: null,
    publication_status: 'published',
  });
  const { iglesia: repositorio, organizar } = iglesia.para(YO);
  montar(<SermonesContenedor repositorioIglesia={repositorio} organizar={organizar} />);
  await pulsar(textos.opciones.replace('{{titulo}}', 'Sobre el perdón'));
  await pulsar(new RegExp(`^${deIglesia.avisar.titulo}`));
  expect(await screen.findByText(deIglesia.avisar.nota.sermon)).toBeTruthy();
  await pulsar(compartir.recibidas.motivos.hate);
  await pulsar(compartir.recibidas.avisarSi);

  expect(await screen.findByText(deIglesia.avisar.hecho)).toBeTruthy();
  expect(iglesia.aparte.avisosDeIglesia).toEqual([
    expect.objectContaining({ de: YO, sobre: 'sermon', id: 'sermon-1', motivo: 'hate' }),
  ]);
  await pulsar(comun.volver);
  expect(await screen.findByRole('header', { name: textos.titulo })).toBeTruthy();
});

// Leer la lectura de un plan dentro de la Biblia: al acabar un capítulo se da por leído y se
// sigue con el que viene, sin volver a la lista. Con el almacén y el cifrado de verdad.
import { act, screen, waitFor } from '@testing-library/react-native';

import {
  boton,
  conCuenta,
  cuenta,
  elTexto,
  lasMarcas,
  leido,
  pulsar,
  siguiente,
} from '@modules/biblia/__tests__/pestanaBiblia';
import { claveDeLugar, claveSinTraduccion } from '@modules/biblia/models/biblia';
import { planPropioDePrueba } from '@modules/planes/__tests__/planesDePrueba';
import { idDePlanDeLaCasa } from '@modules/planes/contenido/planesDeLaCasa';
import { claveDeDia } from '@modules/planes/models/plan';
import type { PlanPropio } from '@modules/planes/models/planPropio';
import { crearRepositorioSeguimiento } from '@modules/planes/repositories/repositorioSeguimiento';
import { empezarPlan } from '@modules/planes/use-cases/planGuiado';
import es from '@shared/i18n/locales/es.json';
import type { PorSeguir } from '@shared/navigation/tipos';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';
import { renderizar } from '@shared/testing/renderizar';

import { PestanaBiblia } from '../PestanaBiblia';

jest.mock('@shared/services/supabase/rest', () =>
  jest.requireActual('@modules/biblia/__tests__/servidorDeBiblias'),
);

const { enLaBiblia } = es.planes;
const alRegresar = jest.fn();
const alAbrirPlan = jest.fn();
beforeEach(() => jest.clearAllMocks());

const planes = () =>
  crearRepositorioSeguimiento({
    motor: cuenta.sincronizacion.motor,
    almacen: cuenta.sincronizacion.almacen,
    usuarioId: 'usuario-1',
    clavePlanes: () => claveDeDominio('planes'),
    claveHash: () => clavesDerivadas().claveHash,
  });
/** Hoy, Rut 1 y 2 y Judas. Después, lo que queda de Rut. */
const seguirUno = async (extra: Partial<PlanPropio> = {}): Promise<string> =>
  (
    await planes().crearPropio(
      planPropioDePrueba({
        lecturas: ['RUT 1-2|JUD 1', 'RUT 3-4'],
        empieza: '2026-01-01',
        ...extra,
      }),
    )
  ).id;

const montar = (porSeguir?: PorSeguir) =>
  renderizar(
    conCuenta(
      <PestanaBiblia porSeguir={porSeguir} alRegresar={alRegresar} alAbrirPlan={alAbrirPlan} />,
    ),
  );
/** Como lo abre el plan. */
const desdeElPlan = (id: string, libro: string, capitulo: number, numero = 1): PorSeguir => ({
  clave: claveSinTraduccion({ libro, capitulo }),
  regresar: true,
  lectura: claveDeDia(id, numero),
});
const con = (clave: string, valores: Record<string, string | number>): string =>
  Object.entries(valores).reduce((texto, [k, v]) => texto.replace(`{{${k}}}`, String(v)), clave);
const vaPor = (cual: number, de = 3) => con(enLaBiblia.deHoy.varios, { cual, de });
const leidoYSeguir = (capitulo: string) => con(enLaBiblia.leidoYSeguir, { capitulo });
const enLaBibliaLeidos = async () =>
  (await lasMarcas().marcadores()).map((uno) => `${uno.libro} ${uno.capitulo}`).sort();

it('se lee entera de un tirón, y al terminar se vuelve al plan', async () => {
  const id = await seguirUno();
  montar(desdeElPlan(id, 'RUT', 1));
  await elTexto('t1 RUT 1');
  expect(await screen.findByText(vaPor(1))).toBeOnTheScreen();
  // Dos maneras de marcar lo mismo serían una de más.
  expect(boton(es.biblia.lectura.marcar)).toBeNull();

  await pulsar(leidoYSeguir('Rut 2'));
  await elTexto('t1 RUT 2');
  expect(await screen.findByText(vaPor(2))).toBeOnTheScreen();
  // El plan ya sabe por dónde se va, por si se deja aquí.
  expect((await planes().elDia(id, 1))?.hechos).toEqual(['RUT 1']);

  await pulsar(leidoYSeguir('Judas 1'));
  await elTexto('t1 JUD 1');
  await pulsar(enLaBiblia.terminarHoy);
  await waitFor(() => expect(alRegresar).toHaveBeenCalledTimes(1));

  expect((await planes().elDia(id, 1))?.completadoEn).not.toBeNull();
  expect((await planes().obtener(id))?.diaActual).toBe(2);
  expect(await enLaBibliaLeidos()).toEqual(['JUD 1', 'RUT 1', 'RUT 2']);
  // Vino de él: al cerrarlo, a donde llevara.
  expect(alAbrirPlan).toHaveBeenCalledWith(id, true);
});

it('de un día guiado se marca lo leído y se vuelve a él: queda pensar, orar y hacer algo', async () => {
  const { id } = await empezarPlan(planes(), {
    planId: idDePlanDeLaCasa(6, 'es'),
    idioma: 'es',
    hoy: '2026-01-01',
  });
  await planes().completarDia({ inscripcionId: id, numero: 1, totalDias: 14 });
  // El segundo lee dos trozos de Juan 4: en la Biblia es una sola parada.
  montar(desdeElPlan(id, 'JHN', 4, 2));
  await elTexto('t1 JHN 4');
  await pulsar(enLaBiblia.leidoYVolver);
  await waitFor(() => expect(alAbrirPlan).toHaveBeenCalledWith(claveDeDia(id, 2), true));

  expect(await planes().elDia(id, 2)).toMatchObject({
    completadoEn: null,
    hechos: ['JHN 4:39-42', 'JHN 4:5-30'],
  });
  expect((await planes().obtener(id))?.diaActual).toBe(2);
  expect(await enLaBibliaLeidos()).toEqual(['JHN 4']);

  // Quien lo abre otra vez solo tiene que volver.
  screen.unmount();
  montar(desdeElPlan(id, 'JHN', 4, 2));
  await elTexto('t1 JHN 4');
  await pulsar(enLaBiblia.volverAlDia);
  await waitFor(() => expect(alAbrirPlan).toHaveBeenCalledTimes(2));
  expect(await enLaBibliaLeidos()).toEqual(['JHN 4']);
});

it('lo que ya estaba leído hoy en la Biblia no se apunta dos veces', async () => {
  const id = await seguirUno();
  await leido({ capitulo: 1 });
  montar(desdeElPlan(id, 'RUT', 1));
  await elTexto('t1 RUT 1');
  await pulsar(leidoYSeguir('Rut 2'));
  await elTexto('t1 RUT 2');
  expect(await enLaBibliaLeidos()).toEqual(['RUT 1']);
});

it('quien vuelve a uno marcado sigue por el que le queda, sin marcarlo otra vez', async () => {
  const id = await seguirUno();
  await planes().marcarPasaje({ inscripcionId: id, numero: 1, pasaje: 'JUD 1', leido: true });
  montar(desdeElPlan(id, 'JUD', 1));
  await elTexto('t1 JUD 1');
  expect(await screen.findByText(enLaBiblia.yaLeido)).toBeOnTheScreen();
  await pulsar(con(enLaBiblia.seguir, { capitulo: 'Rut 1' }));
  await elTexto('t1 RUT 1');
  expect(await enLaBibliaLeidos()).toEqual([]);
});

it('a quien entra por la Biblia y abre lo de hoy también se le dice, y acaba en su plan', async () => {
  const id = await seguirUno({ lecturas: ['RUT 3', 'RUT 4'] });
  montar({ clave: claveDeLugar({ traduccionId: 't1', libro: 'RUT', capitulo: 3 }) });
  await elTexto('t1 RUT 3');
  // De un solo capítulo no hay que decir cuál de cuántos.
  expect(await screen.findByText(enLaBiblia.deHoy.uno)).toBeOnTheScreen();
  await pulsar(enLaBiblia.terminarHoy);
  await waitFor(() => expect(alAbrirPlan).toHaveBeenCalledWith(id, false));
  expect(alRegresar).not.toHaveBeenCalled();
});

it('un capítulo que no es de la lectura de hoy se lee como siempre', async () => {
  const id = await seguirUno();
  montar(desdeElPlan(id, 'RUT', 2));
  await elTexto('t1 RUT 2');
  await screen.findByText(vaPor(2));
  // Con la flecha se sale de lo que toca: ahí lo que hay es marcar el capítulo.
  await pulsar(siguiente('Rut 3'));
  await elTexto('t1 RUT 3');
  expect(await screen.findByRole('button', { name: es.biblia.lectura.marcar })).toBeOnTheScreen();
  expect(screen.queryByText(/^Lectura/)).toBeNull();
});

it('una de otro día se puede releer desde el plan, y no se marca nada', async () => {
  const id = await seguirUno();
  await planes().completarDia({ inscripcionId: id, numero: 1, totalDias: 2 });
  const antes = await planes().elDia(id, 1);
  // Mañana, la de hoy es la de ayer.
  jest.useFakeTimers({ now: Date.now() + 86_400_000, doNotFake: ['setTimeout', 'setInterval'] });
  montar(desdeElPlan(id, 'JUD', 1));
  await elTexto('t1 JUD 1');
  expect(
    await screen.findByText(con(enLaBiblia.otra.varios, { numero: 1, cual: 3, de: 3 })),
  ).toBeOnTheScreen();
  await pulsar(enLaBiblia.volver);
  await waitFor(() => expect(alRegresar).toHaveBeenCalled());
  expect(await planes().elDia(id, 1)).toEqual(antes);
  expect(await enLaBibliaLeidos()).toEqual([]);
});

it('si no se puede guardar se dice ahí mismo, y volver a pulsar lo arregla', async () => {
  const id = await seguirUno();
  montar(desdeElPlan(id, 'RUT', 1));
  await elTexto('t1 RUT 1');
  await screen.findByText(vaPor(1));
  const { motor } = cuenta.sincronizacion;
  const guardar = motor.registrarCambioLocal;
  const falla = jest
    .spyOn(motor, 'registrarCambioLocal')
    .mockImplementation(async (cambio) =>
      cambio.tipoEntidad === 'reading_progress'
        ? Promise.reject(new Error('disco lleno'))
        : guardar(cambio),
    );
  await pulsar(leidoYSeguir('Rut 2'));
  expect(await screen.findByText(es.errores.cambio)).toBeOnTheScreen();

  falla.mockRestore();
  await act(async () => undefined);
  await pulsar(leidoYSeguir('Rut 2'));
  await elTexto('t1 RUT 2');
  expect((await planes().elDia(id, 1))?.hechos).toEqual(['RUT 1']);
  expect(await enLaBibliaLeidos()).toEqual(['RUT 1']);
});

// Un plan a medida de punta a punta: crearlo, leerlo, cambiarlo y terminarlo, con el cifrado y el
// guardado de verdad. Lo que se mira es que no cueste, y que nada de lo elegido se pierda.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';

import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import i18n from 'i18next';
import en from '@shared/i18n/locales/en.json';
import es from '@shared/i18n/locales/es.json';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { notificacionesNoDisponibles } from '@shared/services/notificaciones/puertoNotificaciones';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { crearServidorEnMemoria } from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { bajarHasta, seAbrePor } from '@shared/testing/desplazamiento';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { claveDeAjustes } from '../models/clave';
import type { PlanPropio } from '../models/planPropio';
import { crearRepositorioSeguimiento } from '../repositories/repositorioSeguimiento';
import { PlanesContenedor } from '../screens/PlanesContenedor';
import { planPropioDePrueba } from './planesDePrueba';

const { propio } = es.planes;
const USUARIO = 'usuario-1';

// Sin red desde el principio: un plan a medida no la necesita para nada.
jest.mock('@shared/services/supabase/rest', () => ({
  crearClienteRest: () => ({
    peticion: async () => Promise.reject(new Error('sin red')),
    comoError: () => new Error('sin red'),
  }),
}));

let sincronizacion: Sincronizacion;
beforeEach(async () => {
  // Miércoles, 30 de diciembre.
  fingirHoy('2026-12-30T15:00:00Z');
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  useEstadoSesion.getState().abrirSesion({ id: USUARIO, correo: 'a@ejemplo.invalid' }, 'd-1');
  sincronizacion = crearSincronizacionDePrueba({
    almacen: crearAlmacenEnMemoria(),
    usuarioId: USUARIO,
    remoto: crearServidorEnMemoria(),
  });
});
afterEach(async () => {
  jest.restoreAllMocks();
  jest.useRealTimers();
  await act(async () => void (await i18n.changeLanguage('es')));
  act(() => useEstadoSesion.getState().cerrarSesion());
});

const seguimiento = () =>
  crearRepositorioSeguimiento({
    motor: sincronizacion.motor,
    almacen: sincronizacion.almacen,
    usuarioId: USUARIO,
    clavePlanes: () => claveDeDominio('planes'),
    claveHash: () => clavesDerivadas().claveHash,
  });
const elUnico = async () => {
  const [uno, ...mas] = await seguimiento().inscripciones();
  if (uno === undefined || mas.length > 0) throw new Error('Se esperaba uno');
  return uno;
};
const conPlan = (extra: Partial<PlanPropio> = {}) =>
  seguimiento().crearPropio(planPropioDePrueba({ empieza: '2026-12-01', ...extra }));

const avisos = crearServicioNotificaciones(notificacionesNoDisponibles);
const alRegresar = jest.fn();
const alLeer = jest.fn();
const construir = async () => sincronizacion;
const losPlanes = (clave?: string, extra: { readonly alLeer?: typeof alLeer } = {}) => (
  <ProveedorSincronizacion
    usuarioId={USUARIO}
    dispositivoId="dispositivo-1"
    construir={construir}
    sincronizarEnSegundoPlano={false}
  >
    <ProveedorNotificaciones servicio={avisos}>
      <PlanesContenedor
        {...(clave === undefined ? {} : { porSeguir: { clave, regresar: true } })}
        alRegresar={alRegresar}
        {...extra}
      />
    </ProveedorNotificaciones>
  </ProveedorSincronizacion>
);
const montar = (...como: Parameters<typeof losPlanes>) => renderizar(losPlanes(...como));

const tocar = async (nombre: string | RegExp) => {
  const boton = await screen.findByRole('button', { name: nombre });
  await act(async () => void fireEvent.press(boton));
};
const elegir = async (nombre: string | RegExp) => {
  const radio = await screen.findByRole('radio', { name: nombre });
  await act(async () => void fireEvent.press(radio));
};
const volver = () => tocar(es.comun.volver);
const titulo = (nombre: string | RegExp) => screen.findByRole('header', { name: nombre });

describe('crearlo', () => {
  it('toda la Biblia en un año son cuatro toques, sin escribir nada y sin red', async () => {
    montar();
    await tocar(new RegExp(propio.puertas.crear));
    await tocar(/^Toda la Biblia/);
    await tocar(propio.crear.continuar);
    await tocar(propio.crear.empezar);

    // Se abre ya por dentro, con lo de hoy.
    expect(await titulo('Toda la Biblia en 1 año')).toBeTruthy();
    expect(screen.getByText(propio.plan.hoy)).toBeTruthy();
    expect(await titulo('Génesis 1–3')).toBeTruthy();
    expect(screen.getByText('Terminas hacia el 29 de diciembre de 2027')).toBeTruthy();
    expect((await elUnico()).propio?.lecturas).toHaveLength(365);
    await volver();
    expect(await titulo(es.planes.titulo)).toBeTruthy();
    expect(screen.getByText('Toda la Biblia en 1 año')).toBeTruthy();
  });

  it('volver atrás no pierde nada de lo elegido, ni los libros ni el tiempo ni los días', async () => {
    montar();
    await tocar(new RegExp(propio.puertas.crear));
    await tocar(new RegExp(`^${propio.crear.elegirLibros}`));
    expect(screen.getByText(propio.crear.ningunLibro)).toBeTruthy();
    expect(screen.getByRole('button', { name: propio.crear.continuar })).toBeDisabled();
    await tocar('Rut');
    await tocar('Judas');
    expect(screen.getByText('2 libros · 5 capítulos')).toBeTruthy();
    await tocar(propio.crear.continuar);

    await elegir(propio.crear.otro);
    await act(async () => void fireEvent.press(screen.getByText(propio.crear.alDia)));
    await tocar(propio.crear.continuar);
    await tocar(new RegExp(propio.crear.queDias));
    await tocar('Domingo');
    expect(screen.getByText('Lees de lunes a sábado')).toBeTruthy();

    // Hasta el principio, y de vuelta.
    await volver();
    expect(await titulo(propio.crear.tiempo)).toBeTruthy();
    expect(screen.getByRole('radio', { name: propio.crear.otro })).toBeChecked();
    expect(screen.getByText(propio.crear.cuantosAlDia)).toBeTruthy();
    await volver();
    expect(await titulo(propio.crear.queLibros)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Rut' })).toBeSelected();
    await volver();
    expect(await titulo(propio.crear.que)).toBeTruthy();
    await tocar(new RegExp(`^${propio.crear.elegirLibros}`));
    expect(screen.getByText('2 libros · 5 capítulos')).toBeTruthy();
    await tocar(propio.crear.continuar);
    await tocar(propio.crear.continuar);
    expect(screen.getByText('Lees de lunes a sábado')).toBeTruthy();
    await tocar(propio.crear.empezar);
    expect(await titulo('Rut 1')).toBeTruthy();
    expect((await elUnico()).propio).toMatchObject({
      que: { tipo: 'libros', libros: ['RUT', 'JUD'] },
      dias: [1, 2, 3, 4, 5, 6],
      lecturas: ['RUT 1', 'RUT 2', 'RUT 3', 'RUT 4', 'JUD 1'],
    });
  });

  it('un tiempo que no va a durar se dice, se arregla de un toque, y el nombre no lo promete', async () => {
    montar('nuevo');
    await tocar(/^Nuevo Testamento/);
    await elegir(/^1 año/);
    expect(screen.getByText(/se termina antes/)).toBeTruthy();
    await tocar(propio.crear.continuar);
    // En el resumen sigue dicho: es donde se decide empezar.
    expect(await titulo('Nuevo Testamento')).toBeTruthy();
    expect(screen.getByText(/se termina antes/)).toBeTruthy();
    await tocar('Leer de lunes a viernes');
    expect(await titulo('Nuevo Testamento en 1\u00a0año')).toBeTruthy();
    expect(screen.queryByText(/se termina antes/)).toBeNull();
  });

  it('lecturas de horas se dicen en horas, y se ofrece más tiempo', async () => {
    montar('nuevo');
    await tocar(/^Toda la Biblia/);
    await elegir(propio.crear.otro);
    fireEvent.changeText(screen.getByLabelText(propio.crear.cuantosDias), '20');
    expect(await screen.findByText(/capítulos · 3 h cada día$/)).toBeTruthy();
    expect(screen.queryByText(/\d{3} min/)).toBeNull();
    await tocar('Leerlo en 1 año');
    expect(screen.getByRole('radio', { name: /^1 año/ })).toBeChecked();
  });

  it('mirar no compromete: solo se pregunta al salir si se ha cambiado algo', async () => {
    montar();
    await tocar(new RegExp(propio.puertas.crear));
    await tocar(/^Nuevo Testamento/);
    await volver();
    await tocar(es.comun.cerrar);
    expect(await titulo(es.planes.titulo)).toBeTruthy();

    await tocar(new RegExp(propio.puertas.crear));
    await tocar(/^Nuevo Testamento/);
    await elegir(propio.crear.otro);
    await volver();
    await tocar(es.comun.cerrar);
    expect(screen.getByText(es.salida.titulo)).toBeTruthy();
    await tocar(es.salida.salir);
    expect(await titulo(es.planes.titulo)).toBeTruthy();
    expect(await sincronizacion.almacen.listarBorradores()).toEqual([]);
  });

  it('dejado a medias, está al volver', async () => {
    montar();
    await tocar(new RegExp(propio.puertas.crear));
    await tocar(/^Los cuatro Evangelios/);
    await elegir(/^60 días/);
    screen.unmount();
    await waitFor(async () =>
      expect(await sincronizacion.almacen.listarBorradores()).toHaveLength(1),
    );

    // Es lo que abre «Seguir con tu plan de lectura», en Inicio.
    montar('nuevo');
    expect(await screen.findByText(es.planes.propio.crear.seguimos)).toBeTruthy();
    expect(await titulo('Los cuatro Evangelios en 60 días')).toBeTruthy();
    await tocar(propio.crear.empezar);
    await waitFor(async () => expect((await elUnico()).propio?.lecturas).toHaveLength(60));
    expect(await sincronizacion.almacen.listarBorradores()).toEqual([]);
  });

  it('si no se puede guardar se dice, y no hay que volver a elegir', async () => {
    montar('nuevo');
    await tocar(/^Salmos y Proverbios/);
    await tocar(propio.crear.continuar);
    const guardar = jest
      .spyOn(sincronizacion.almacen, 'guardar')
      .mockRejectedValue(new Error('sin sitio'));
    await tocar(propio.crear.empezar);
    expect(await screen.findByText(es.errores.guardar)).toBeTruthy();

    guardar.mockRestore();
    await tocar(propio.crear.empezar);
    expect(await screen.findByText(propio.plan.hoy)).toBeTruthy();
  });

  it('en inglés también se entiende', async () => {
    await act(async () => void (await i18n.changeLanguage('en')));
    montar('nuevo');
    await tocar(/^The whole Bible/);
    await tocar(en.planes.propio.crear.continuar);
    expect(screen.getByText('You start today')).toBeTruthy();
    expect(screen.getByText('You read every day')).toBeTruthy();
    await tocar(en.planes.propio.crear.empezar);
    expect(await titulo('The whole Bible in 1 year')).toBeTruthy();
    expect(await titulo('Genesis 1–3')).toBeTruthy();
  });
});

describe('leerlo', () => {
  it('se marca desde el plan, dice lo que viene, y se puede deshacer', async () => {
    const { id } = await conPlan();
    montar(id);
    await tocar(propio.plan.marcar);
    expect(await screen.findByText('La siguiente es Rut 2, mañana.')).toBeTruthy();
    expect((await elUnico()).diaActual).toBe(2);

    await tocar(propio.plan.deshacer);
    expect(await screen.findByText(propio.plan.hoy)).toBeTruthy();
    expect(await titulo('Rut 1')).toBeTruthy();
    expect((await elUnico()).diaActual).toBe(1);
  });

  it('un capítulo suelto se marca y no termina la lectura', async () => {
    const { id } = await conPlan({ lecturas: ['RUT 1-2', 'RUT 3-4', 'JUD 1'] });
    montar(id);
    await tocar(propio.tarjeta.leer);
    const casilla = await screen.findByRole('checkbox', { name: /Rut 1/ });
    await act(async () => void fireEvent.press(casilla));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /Rut 1/ })).toBeChecked());
    expect((await elUnico()).diaActual).toBe(1);

    // Está al volver, y se cuenta: es lo que se ha leído.
    await volver();
    expect(await screen.findByText('1 capítulo')).toBeTruthy();
    expect(screen.getByText(/^Vas por Rut 2/)).toBeTruthy();
    // Con el otro tampoco se cierra sola: lo de debajo aún puede estar a medio escribir.
    await tocar(propio.plan.seguirLeyendo);
    await act(
      async () => void fireEvent.press(await screen.findByRole('checkbox', { name: /Rut 2/ })),
    );
    expect((await elUnico()).diaActual).toBe(1);
    await tocar(propio.plan.marcar);
    await waitFor(async () => expect((await elUnico()).diaActual).toBe(2));
  });

  it('«Leer» abre la Biblia por donde se va, desde el plan y desde la lista', async () => {
    const { id } = await conPlan({ lecturas: ['RUT 1-2', 'RUT 3-4', 'JUD 1'] });
    const capitulo = (cual: number) => ({
      libro: 'RUT',
      capitulo: cual,
      versiculoInicio: null,
      versiculoFin: null,
    });
    alLeer.mockClear();
    montar(id, { alLeer });
    await tocar(propio.tarjeta.leer);
    expect(alLeer).toHaveBeenLastCalledWith(capitulo(1), `${id}:1`);

    // Por dentro también es lo primero, y darla por leída está al lado.
    await tocar(/^Rut 1–2/);
    await tocar('Leer Rut 1');
    expect(alLeer).toHaveBeenLastCalledWith(capitulo(1), `${id}:1`);
    expect(screen.getByRole('button', { name: propio.plan.marcar })).toBeTruthy();
    await act(
      async () => void fireEvent.press(await screen.findByRole('checkbox', { name: /Rut 1/ })),
    );
    await tocar('Seguir con Rut 2');
    expect(alLeer).toHaveBeenLastCalledWith(capitulo(2), `${id}:1`);

    await volver();
    await titulo('Rut 1–2');
    await volver();
    expect(await screen.findByText(/Vas por Rut 2/)).toBeTruthy();
    alLeer.mockClear();
    await tocar(propio.plan.seguirLeyendo);
    expect(alLeer).toHaveBeenLastCalledWith(capitulo(2), `${id}:1`);
  });

  it('leída desde la Biblia, se puede escribir después, y se pregunta lo mismo', async () => {
    const { id } = await conPlan();
    await seguimiento().completarDia({ inscripcionId: id, numero: 1, totalDias: 5 });
    montar(id);
    await tocar(propio.plan.recordar);
    const { dios, recordar } = es.planes.preguntasDeSiempre;
    fireEvent.changeText(await screen.findByLabelText(recordar), 'Rut se queda.');
    // Las otras dos también se pueden contestar, cada una en su sitio.
    fireEvent.changeText(screen.getByLabelText(dios), 'Que no suelta a nadie.');
    await tocar(es.planes.guardarReflexion);
    await waitFor(async () =>
      expect((await seguimiento().elDia(id, 1))?.reflexion).toBe(
        `Rut se queda.\n\n${dios}\nQue no suelta a nadie.`,
      ),
    );
    expect(screen.getByLabelText(recordar).props.value).toBe('Rut se queda.');
    expect(screen.getByLabelText(dios).props.value).toBe('Que no suelta a nadie.');
    await volver();
    expect(await screen.findByRole('button', { name: es.planes.loQueEscribiste })).toBeTruthy();
  });

  it('se puede seguir desde otra más adelante, y las de antes quedan para cuando se quiera', async () => {
    const { id } = await conPlan();
    montar(id);
    await tocar(new RegExp(propio.plan.todas));
    await tocar('Rut 4');
    await tocar(propio.lectura.seguirAqui);
    expect(await titulo('Rut 4')).toBeTruthy();
    expect(screen.getByText(propio.plan.hoy)).toBeTruthy();
    expect((await elUnico()).diaActual).toBe(4);

    await tocar(new RegExp(propio.plan.todas));
    await act(async () => void fireEvent.press(screen.getByText(propio.lecturas.porMes)));
    expect(await screen.findByRole('button', { name: propio.lecturas.cuandoQuieras })).toBeTruthy();
  });

  it('terminado, se cuenta, se guarda en el Memorial y se puede volver a leer', async () => {
    const { id } = await conPlan({ lecturas: ['JUD 1'], que: { tipo: 'libros', libros: ['JUD'] } });
    montar(id);
    await titulo('Judas 1');
    bajarHasta(400);
    await tocar(propio.plan.marcar);
    expect(await screen.findByText(propio.fin.mensaje)).toBeTruthy();
    // Por arriba, aunque el plan estuviera bajado: es donde lo dice.
    expect(seAbrePor()).toBe(0);
    expect(screen.getByText('El 30 de diciembre de 2026')).toBeTruthy();

    await tocar(propio.fin.memorial);
    expect(await screen.findByDisplayValue('Terminé de leer: Rut y Judas, sin prisa')).toBeTruthy();
    fireEvent.changeText(
      screen.getByLabelText(es.memorial.campoRelato),
      'La leí en una tarde, con mi hija.',
    );
    await tocar(es.comun.guardar);
    expect(await screen.findByText(propio.fin.guardado)).toBeTruthy();

    // Al volver otro día no se ofrece guardarlo otra vez: se abre el que ya hay.
    screen.unmount();
    montar(id);
    expect(await screen.findByText(propio.fin.guardado)).toBeTruthy();
    expect(screen.queryByText(propio.fin.memorial)).toBeNull();
    await tocar(propio.fin.verRecuerdo);
    expect(await screen.findByDisplayValue('La leí en una tarde, con mi hija.')).toBeTruthy();
    expect(await sincronizacion.almacen.listar('memorials')).toHaveLength(1);
    await tocar(es.comun.cerrar);

    // Y si se borró, sí.
    const [recuerdo] = await sincronizacion.almacen.listar('memorials');
    await act(() =>
      sincronizacion.motor.registrarEliminacionLocal('memorials', recuerdo?.id ?? ''),
    );
    screen.unmount();
    montar(id);
    expect(await screen.findByText(propio.fin.memorial)).toBeTruthy();

    await tocar(propio.fin.repetir);
    expect(await screen.findByText(propio.plan.hoy)).toBeTruthy();
    const vueltas = await seguimiento().inscripciones();
    expect(vueltas).toHaveLength(2);
    // El recuerdo es de la primera: la segunda tendrá el suyo.
    expect(vueltas.find((una) => una.id !== id)?.recuerdo).toBeNull();
  });

  it('en la lista, de uno terminado se dicen las lecturas: pudieron ser varias en un día', async () => {
    const { id } = await conPlan({ lecturas: ['RUT 1-4', 'JUD 1'] });
    for (const numero of [1, 2]) {
      await seguimiento().completarDia({ inscripcionId: id, numero, totalDias: 2 });
    }
    montar();
    expect(await screen.findByRole('header', { name: es.planes.terminados })).toBeTruthy();
    expect(screen.getByText(/ · 2 lecturas$/)).toBeTruthy();
    expect(screen.queryByText(/días leídos/)).toBeNull();
    await tocar(propio.tarjeta.verPlan);
    expect(await screen.findByText(propio.fin.mensaje)).toBeTruthy();
  });
});

describe('cambiarlo', () => {
  it('el nombre, los días y el ritmo se guardan, y lo leído no se mueve', async () => {
    const { id } = await conPlan();
    await seguimiento().completarDia({
      inscripcionId: id,
      numero: 1,
      totalDias: 5,
      reflexion: 'Rut se queda.',
    });
    montar(claveDeAjustes(id));
    await elegir(new RegExp(propio.ajustar.alDia));
    await tocar(/más/i);
    await tocar('Domingo');
    fireEvent.changeText(screen.getByLabelText(propio.crear.nombre), 'Rut con mi hermana');
    await tocar(es.comun.guardar);

    expect(await titulo('Rut con mi hermana')).toBeTruthy();
    const guardado = await elUnico();
    expect(guardado.propio).toMatchObject({
      nombre: 'Rut con mi hermana',
      dias: [1, 2, 3, 4, 5, 6],
      lecturas: ['RUT 1', 'RUT 2-3', 'RUT 4|JUD 1'],
    });
    const [primero] = await seguimiento().diasDe(id);
    expect(primero).toMatchObject({ numero: 1, reflexion: 'Rut se queda.' });
  });

  it('salir con cambios pregunta; descartarlos lo deja como estaba', async () => {
    const { id } = await conPlan();
    montar(id);
    await tocar(new RegExp(propio.plan.ajustar));
    fireEvent.changeText(await screen.findByLabelText(propio.crear.nombre), 'Otro nombre');
    await tocar(es.comun.cerrar);
    await tocar(es.salida.salir);
    expect(await titulo('Rut y Judas, sin prisa')).toBeTruthy();
  });

  it('en pausa espera, y al retomarlo sigue por la misma lectura', async () => {
    const { id } = await conPlan();
    montar(claveDeAjustes(id));
    await tocar(propio.ajustar.pausar);
    expect(await screen.findByText(es.planes.parado.paused)).toBeTruthy();
    expect(screen.queryByText(/Terminas hacia/)).toBeNull();
    await tocar(es.planes.retomar);
    expect(await screen.findByText(propio.plan.hoy)).toBeTruthy();
    expect(await titulo('Rut 1')).toBeTruthy();
  });

  it('borrarlo lo lleva a la papelera, no lo destruye', async () => {
    const { id } = await conPlan();
    montar(claveDeAjustes(id));
    await tocar(propio.ajustar.borrar);
    await tocar(propio.ajustar.borrarConfirmar);
    expect(await titulo(es.planes.titulo)).toBeTruthy();
    expect(screen.queryByText('Rut y Judas, sin prisa')).toBeNull();
    const registro = await sincronizacion.almacen.obtener('user_reading_plans', id);
    expect(registro?.eliminadoEn).not.toBeNull();
    expect(registro?.sobre.encryptedPayload).not.toBe('');
  });
});

describe('llegar desde fuera, con solo su clave', () => {
  it('una lectura suelta se abre, y al cerrarla se vuelve a donde se estaba', async () => {
    const { id } = await conPlan();
    montar(`${id}:3`);
    expect(await titulo('Rut 3')).toBeTruthy();
    alRegresar.mockClear();
    await volver();
    expect(alRegresar).toHaveBeenCalled();
  });

  it('al cerrar algo suyo está por donde se iba; si se le llama de nuevo, por arriba', async () => {
    const { id } = await conPlan();
    const { rerender } = montar(id);
    const verTodasYVolver = async () => {
      await tocar(new RegExp(`^${propio.plan.todas}`));
      await titulo(propio.plan.todas);
      await volver();
      await titulo('Rut 1');
    };
    await titulo('Rut 1');
    bajarHasta(400);
    await verTodasYVolver();
    expect(seAbrePor()).toBe(400);

    // Como al acabar de leer en la Biblia: arriba dice cuál es la siguiente.
    rerender(losPlanes(id));
    await titulo('Rut 1');
    await verTodasYVolver();
    expect(seAbrePor()).toBe(0);
  });

  it('uno que ya no está lo dice, sin quedarse cargando', async () => {
    montar('no-esta');
    expect(await screen.findByText(propio.tarjeta.noEsta)).toBeTruthy();
    expect(screen.queryByText(es.comun.cargando)).toBeNull();
  });
});

describe('lo que no se abre en este teléfono', () => {
  const ilegible = async () => {
    const { id } = await conPlan();
    const registro = await sincronizacion.almacen.obtener('user_reading_plans', id);
    if (registro === null) throw new Error('No se guardó');
    await sincronizacion.almacen.guardar({
      ...registro,
      sobre: { ...registro.sobre, keyId: 'una-clave-de-antes' },
    });
    return id;
  };

  it('se dice en su tarjeta, y lo demás sigue funcionando', async () => {
    await ilegible();
    montar();
    expect(await screen.findByText(propio.tarjeta.ilegible)).toBeTruthy();
    await tocar(new RegExp(propio.puertas.crear));
    expect(await titulo(propio.crear.que)).toBeTruthy();
  });

  it('y al abrirlo, sea por el plan, por una lectura o por ajustarlo', async () => {
    const id = await ilegible();
    for (const clave of [id, `${id}:2`, claveDeAjustes(id)]) {
      montar(clave);
      expect(await screen.findByText(propio.tarjeta.ilegible)).toBeTruthy();
      screen.unmount();
    }
  });
});

describe('cuando el teléfono no deja leer', () => {
  it('se dice, y reintentar abre lo que se había pedido', async () => {
    const { id } = await conPlan();
    const deVerdad = sincronizacion.almacen.listar;
    const listar = jest
      .spyOn(sincronizacion.almacen, 'listar')
      .mockRejectedValue(new Error('disco'));
    montar(id);
    expect(await screen.findByText(/^No pudimos abrir esta parte/)).toBeTruthy();

    listar.mockImplementation(deVerdad);
    await tocar(es.comun.reintentar);
    expect(await titulo('Rut 1')).toBeTruthy();
  });

  it('mientras carga no dice que no esté', async () => {
    const { id } = await conPlan();
    jest
      .spyOn(sincronizacion.almacen, 'listar')
      .mockImplementation(() => new Promise(() => undefined));
    montar(id);
    expect(await screen.findByText(es.comun.cargando)).toBeTruthy();
    expect(screen.queryByText(propio.tarjeta.noEsta)).toBeNull();
  });
});

it('sin red, la puerta de crear sigue abierta', async () => {
  montar();
  const puerta = await screen.findByRole('button', { name: new RegExp(propio.puertas.crear) });
  expect(within(puerta).getByText(propio.puertas.crearDetalle)).toBeTruthy();
  expect(screen.queryByRole('button', { name: es.comun.reintentar })).toBeNull();
});

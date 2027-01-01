// Un plan guiado desde que se busca hasta que se termina, con el cifrado y el motor de verdad.
//
// Lo que más se mira: que lo contestado y lo que se propone queden en su sitio y vuelvan a salir
// cuando toca, y que de lo que no se hizo no se diga nada.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';

import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import type { PorSeguir } from '@shared/navigation/tipos';
import * as texto from '@shared/services/compartir/texto';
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
import es from '@shared/i18n/locales/es.json';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import { idDePlanDeLaCasa, planDeLaCasa, planesDeLaCasa } from '../contenido/planesDeLaCasa';
import { crearRepositorioSeguimiento } from '../repositories/repositorioSeguimiento';
import { PlanesContenedor, type PropsPlanesContenedor } from '../screens/PlanesContenedor';
import { paraLaAgenda } from '../use-cases/loGuiado';
import { empezarPlan } from '../use-cases/planGuiado';
import { juntarLoEscrito } from '../use-cases/respuestas';

const { planes } = es;
const { guiado, encontrar, ficha } = planes;
const USUARIO = 'usuario-1';
const RESPUESTA = 'Hablarle como a quien me conoce';

const abierto = (numero: number) => {
  const plan = planDeLaCasa(numero, 'es');
  if (plan === null) throw new Error(`No hay plan ${numero}`);
  return plan;
};
const ORACION = abierto(19);
const diaDe = (numero: number, de = ORACION) => {
  const dia = de.dias[numero - 1];
  if (dia?.guia === undefined) throw new Error(`No hay día ${numero}`);
  return { ...dia, guia: dia.guia };
};

// Sin red: los de la casa no la necesitan para nada.
jest.mock('@shared/services/supabase/rest', () => ({
  crearClienteRest: () => ({
    peticion: () => new Promise(() => undefined),
    comoError: () => new Error('sin red'),
  }),
}));

let sincronizacion: Sincronizacion;
const avisos = crearServicioNotificaciones(notificacionesNoDisponibles);

beforeEach(async () => {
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
afterEach(() => {
  jest.restoreAllMocks();
  act(() => useEstadoSesion.getState().cerrarSesion());
});

const fuera = {
  alLeer: jest.fn(),
  alApuntar: jest.fn(),
  alAbrirSitio: jest.fn(),
  alCrearHabito: jest.fn(),
} satisfies PropsPlanesContenedor;

const montar = (porSeguir?: PorSeguir) =>
  renderizar(
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={async () => sincronizacion}
      sincronizarEnSegundoPlano={false}
    >
      <ProveedorNotificaciones servicio={avisos}>
        <PlanesContenedor {...fuera} porSeguir={porSeguir} alRegresar={() => undefined} />
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>,
  );

/** Lo mismo que hay detrás de las pantallas, con el día que se diga. */
const seguimiento = (cuando: Date = new Date()) =>
  crearRepositorioSeguimiento({
    motor: sincronizacion.motor,
    almacen: sincronizacion.almacen,
    usuarioId: USUARIO,
    clavePlanes: () => claveDeDominio('planes'),
    claveHash: () => clavesDerivadas().claveHash,
    ahora: () => cuando,
  });
const haceDias = (dias: number): Date => new Date(Date.now() - dias * 86_400_000);

/** Empezado, y leídos los primeros. De cada día, lo que se diga. */
async function llevando(
  numero: number,
  leidos: number,
  {
    hace = 1,
    del = () => ({}),
  }: {
    readonly hace?: number;
    readonly del?: (dia: number) => {
      readonly reflexion?: string;
      readonly practica?: 'propuesta' | 'hecha' | 'paso';
    };
  } = {},
): Promise<string> {
  const repositorio = seguimiento(haceDias(hace));
  const { id } = await empezarPlan(repositorio, {
    planId: idDePlanDeLaCasa(numero, 'es'),
    idioma: 'es',
    hoy: '2026-08-01',
  });
  const { dias } = abierto(numero);
  for (let cual = 1; cual <= leidos; cual += 1) {
    await repositorio.completarDia({
      inscripcionId: id,
      numero: cual,
      totalDias: dias.length,
      ...del(cual),
    });
  }
  return id;
}

const pulsar = async (texto: string | RegExp) => {
  const boton = await screen.findByText(texto);
  await act(async () => void fireEvent.press(boton));
};
const pulsarNombre = async (name: string | RegExp) => {
  const boton = await screen.findByRole('button', { name });
  await act(async () => void fireEvent.press(boton));
};
const volver = () => pulsarNombre('Volver');
const cuantos = (frase: string, count: number): string => frase.replace('{{count}}', String(count));

describe('encontrarlo', () => {
  it('unas preguntas, tres planes con su porqué, y de ahí a su ficha', async () => {
    montar();
    await pulsar(encontrar.titulo);
    // Antes de contestar se sabe qué pasa con lo que se conteste.
    expect(await screen.findByText(encontrar.noSeGuarda)).toBeTruthy();
    await pulsar(encontrar.busco.orar);
    await pulsar(cuantos(encontrar.minutos.unos_other, 10));
    await pulsar(encontrar.trato.empezando);

    expect(await screen.findByText(encontrar.estos)).toBeTruthy();
    expect(screen.getAllByText(new RegExp(encontrar.motivos.busco)).length).toBeGreaterThan(0);
    await pulsar(ORACION.plan.titulo);
    expect(await screen.findByText(ORACION.plan.descripcion)).toBeTruthy();

    // Atrás se deshace de una en una, sin perder lo contestado antes.
    await volver();
    expect(await screen.findByText(encontrar.estos)).toBeTruthy();
    await volver();
    expect(await screen.findByText(encontrar.trato.pregunta)).toBeTruthy();
    await volver();
    await volver();
    await volver();
    expect(await screen.findByText(planes.descubrir.colecciones)).toBeTruthy();
  });

  it('si busca algo para su etapa se le pregunta cuál; y si cambia de idea, no se queda puesto', async () => {
    montar();
    await pulsar(encontrar.titulo);
    await pulsar(encontrar.busco.etapa);
    expect(await screen.findByText(encontrar.afina.etapa)).toBeTruthy();
    await pulsar(encontrar.afina.criarASolas);
    expect(await screen.findByText(encontrar.minutos.pregunta)).toBeTruthy();
    await volver();
    expect(await screen.findByText(encontrar.afina.etapa)).toBeTruthy();
    await volver();
    await pulsar(encontrar.busco.pareja);
    // De la pareja no hay nada más que preguntar.
    expect(await screen.findByText(encontrar.minutos.pregunta)).toBeTruthy();
  });

  it('el que ya sigue va detrás de los otros, y se dice', async () => {
    await llevando(43, 1);
    montar();
    await pulsar(encontrar.titulo);
    await pulsar(encontrar.busco.etapa);
    await pulsar(encontrar.afina.noviazgo);
    await pulsar(cuantos(encontrar.minutos.unos_other, 15));
    await pulsar(encontrar.trato.aVeces);
    await screen.findByText(encontrar.estos);
    const porques = screen.getAllByText(new RegExp(encontrar.motivos.busco));
    expect(porques).toHaveLength(3);
    expect(porques[2]).toHaveTextContent(new RegExp(`^${planes.descubrir.sigue} · `));
    expect(porques[0]).not.toHaveTextContent(new RegExp(planes.descubrir.sigue));
  });

  it('por el tiempo que se tiene, y afinando con los filtros', async () => {
    montar();
    await pulsarNombre(cuantos(planes.descubrir.deTantosMinutos_other, 30));
    expect(await screen.findByText(abierto(42).plan.titulo)).toBeTruthy();
    expect(screen.queryByText(ORACION.plan.titulo)).toBeNull();
    const deTreinta = planesDeLaCasa('es').filter(({ guia }) => guia.minutos === 30);
    expect(screen.getByText(cuantos(planes.explorar.cuantos_other, deTreinta.length))).toBeTruthy();

    await pulsar(planes.para.lideres);
    expect(screen.getByText(abierto(37).plan.titulo)).toBeTruthy();
    expect(screen.queryByText(abierto(42).plan.titulo)).toBeNull();

    // Al volver de una ficha, los filtros siguen puestos.
    await pulsar(abierto(37).plan.titulo);
    await screen.findByText(abierto(37).plan.descripcion);
    await volver();
    expect(await screen.findByText(abierto(37).plan.titulo)).toBeTruthy();
    expect(screen.queryByText(abierto(42).plan.titulo)).toBeNull();
  });

  it('por lo que se busca: cada colección dice cuántos tiene y los abre', async () => {
    montar();
    await pulsar(planes.colecciones.familia.titulo);
    for (const numero of [3, 4, 32, 34, 35, 36]) {
      expect(await screen.findByText(abierto(numero).plan.titulo)).toBeTruthy();
    }
    expect(screen.queryByText(ORACION.plan.titulo)).toBeNull();
  });
});

describe('la ficha', () => {
  it('antes de empezar dice de qué va, para quién, qué se busca cada semana y cómo es un día', async () => {
    montar({ clave: 'casa:19' });
    expect(await screen.findByText(ORACION.plan.descripcion)).toBeTruthy();
    expect(screen.getByText(/21 días .* 10 min/)).toBeTruthy();
    for (const [i, { titulo, objetivo }] of (ORACION.plan.guia?.semanas ?? []).entries()) {
      // La primera ya está abierta.
      if (i > 0) await pulsar(new RegExp(titulo));
      expect(await screen.findByText(objetivo)).toBeTruthy();
      expect(screen.getByLabelText(new RegExp(`^Día ${i * 7 + 1}, `))).toBeTruthy();
    }
    // El primero, con lo que se le pide a uno: que no sea una sorpresa.
    expect(screen.getAllByText(diaDe(1).guia.accion).length).toBeGreaterThan(0);
  });

  it('recomendarlo manda de qué va, y nada de quien lo recomienda', async () => {
    const mandar = jest.spyOn(texto, 'compartirTexto').mockResolvedValue(undefined);
    montar({ clave: 'casa:19' });
    await pulsar(ficha.recomendar);
    expect(mandar).toHaveBeenCalledTimes(1);
    const [mensaje] = mandar.mock.calls[0] ?? [];
    expect(mensaje).toContain(ORACION.plan.titulo);
    expect(mensaje).toContain(ORACION.plan.descripcion);
    expect(mensaje).not.toContain(USUARIO);

    mandar.mockRejectedValueOnce(new Error('no'));
    await pulsar(ficha.recomendar);
    expect(await screen.findByText(ficha.sinCompartir)).toBeTruthy();
  });
});

describe('un día', () => {
  it('Lee, Reflexiona, Ora y Haz: se contesta, se propone y se termina', async () => {
    montar({ clave: 'casa:19' });
    await pulsar(planes.empezar);
    const uno = diaDe(1);
    for (const parte of Object.values(guiado.partes)) {
      expect(await screen.findByText(parte)).toBeTruthy();
    }
    expect(screen.getByText(uno.contenido)).toBeTruthy();
    expect(screen.getByText(uno.guia.oracion)).toBeTruthy();
    expect(screen.getByText(uno.guia.accion)).toBeTruthy();
    // Recién empezado no hay a qué volver, ni nada que preguntar de otro día.
    expect(screen.queryByText(guiado.vuelve.titulo)).toBeNull();
    expect(screen.queryByText(guiado.vezPasada.titulo)).toBeNull();

    fireEvent.changeText(screen.getByLabelText(uno.preguntas[0] ?? ''), RESPUESTA);
    await pulsar(guiado.practica.propuesta);
    expect(await screen.findByText(guiado.practica.teLaPropones)).toBeTruthy();
    // Proponérselo no se lleva lo que se estaba escribiendo.
    expect(screen.getByDisplayValue(RESPUESTA)).toBeTruthy();
    await pulsar(guiado.terminar);

    // De ahí, a la semana: lo leído, y mañana qué viene.
    expect(await screen.findByText(guiado.hoy.leido)).toBeTruthy();
    expect(screen.getByText(new RegExp(`día 2: ${diaDe(2).titulo}`))).toBeTruthy();
    const [suya] = await seguimiento().inscripciones();
    expect(suya).toMatchObject({ diaActual: 2, estado: 'active' });
    expect(await seguimiento().elDia(suya?.id ?? '', 1)).toMatchObject({
      practica: 'propuesta',
      reflexion: juntarLoEscrito(uno.preguntas, { respuestas: [RESPUESTA], aparte: '' }),
    });
  });

  it('con poco tiempo, lo esencial: el pasaje corto, y vale igual', async () => {
    const id = await llevando(19, 1);
    montar({ clave: `${id}:2` });
    const dos = diaDe(2);
    fireEvent.changeText(await screen.findByLabelText(dos.preguntas[0] ?? ''), RESPUESTA);
    await pulsar(cuantos(guiado.cuanto.esencial, 3));
    // Lo que ya se había contestado no se esconde.
    expect(screen.getByDisplayValue(RESPUESTA)).toBeTruthy();
    if (dos.guia.hondo.length > 0) expect(screen.queryByText(guiado.hondo)).toBeNull();
    await pulsar(guiado.terminar);
    await waitFor(async () =>
      expect(await seguimiento().obtener(id)).toMatchObject({ diaActual: 3 }),
    );
  });

  it('al volver otro día se pregunta por lo propuesto; decir que no vale lo mismo', async () => {
    const id = await llevando(19, 1, { del: () => ({ practica: 'propuesta' }) });
    montar({ clave: `${id}:2` });
    expect(await screen.findByText(guiado.vezPasada.titulo)).toBeTruthy();
    expect(screen.getByText(diaDe(1).guia.accion)).toBeTruthy();
    await pulsar(guiado.vezPasada.no);
    expect(await screen.findByText(guiado.vezPasada.paso)).toBeTruthy();
    expect(await seguimiento().elDia(id, 1)).toMatchObject({ practica: 'paso' });
    screen.unmount();

    // Y no se vuelve a preguntar.
    montar({ clave: `${id}:2` });
    await screen.findByText(diaDe(2).contenido);
    expect(screen.queryByText(guiado.vezPasada.titulo)).toBeNull();
  });

  it('después de unos días se da la bienvenida, sin decir cuántos', async () => {
    const id = await llevando(19, 3, { hace: 9 });
    montar({ clave: `${id}:4` });
    expect(await screen.findByText(guiado.vuelve.titulo)).toBeTruthy();
    expect(screen.queryByText(/9 días|hace \d+/)).toBeNull();
  });

  it('la acción se lleva a la agenda, o a donde se hace', async () => {
    const id = await llevando(19, 0);
    const conSitio = ORACION.dias.find(({ guia }) => (guia?.abre ?? null) !== null);
    const sitio = conSitio?.guia?.abre ?? 'oracion';
    montar({ clave: `${id}:${conSitio?.numero ?? 1}` });
    await pulsar(guiado.abre[sitio]);
    expect(fuera.alAbrirSitio).toHaveBeenLastCalledWith(sitio);
    await pulsar(guiado.practica.agenda);
    expect(fuera.alApuntar).toHaveBeenLastCalledWith(
      paraLaAgenda(id, diaDe(conSitio?.numero ?? 1)),
    );
    // Ponerlo en la agenda ya es proponérselo.
    expect(await screen.findByText(guiado.practica.teLaPropones)).toBeTruthy();
    expect(await seguimiento().elDia(id, conSitio?.numero ?? 1)).toMatchObject({
      practica: 'propuesta',
    });
  });

  it('leído el de hoy, desde el plan también se apunta y se va a donde se hace', async () => {
    const id = await llevando(19, 1, { hace: 0 });
    montar({ clave: id });
    expect(await screen.findByText(guiado.hoy.leido)).toBeTruthy();
    await pulsar(guiado.practica.agenda);
    expect(fuera.alApuntar).toHaveBeenLastCalledWith(paraLaAgenda(id, diaDe(1)));
    await waitFor(async () =>
      expect(await seguimiento().elDia(id, 1)).toMatchObject({ practica: 'propuesta' }),
    );
  });

  it('donde el tema es grave, la ayuda está a la vista antes de escribir nada', async () => {
    const conAyuda = abierto(38).dias.find(({ guia }) => guia?.cuidado === 'ayuda');
    const id = await llevando(38, 0);
    montar({ clave: `${id}:${conAyuda?.numero ?? 1}` });
    await screen.findByText(conAyuda?.contenido ?? '');
    expect(screen.getByText(es.ayuda.ahora.titulo)).toBeTruthy();
  });
});

describe('el repaso de la semana', () => {
  it('enseña lo escrito y lo hecho, y el objetivo se cumple o se deja estar', async () => {
    const id = await llevando(19, 6, {
      del: (dia) =>
        dia === 2
          ? {
              reflexion: juntarLoEscrito(diaDe(2).preguntas, {
                respuestas: [RESPUESTA],
                aparte: '',
              }),
              practica: 'hecha',
            }
          : {},
    });
    montar({ clave: `${id}:7` });
    expect(await screen.findByText(guiado.repaso.titulo)).toBeTruthy();
    expect(screen.getByText(RESPUESTA)).toBeTruthy();
    // De los demás no se dice que falte nada.
    expect(screen.queryByText(/sin hacer|falta|pendiente/i)).toBeNull();

    const objetivo = ORACION.plan.guia?.semanas[0]?.objetivo ?? '';
    await act(
      async () =>
        void fireEvent.press(
          await screen.findByRole('checkbox', { name: new RegExp(objetivo.slice(0, 20)) }),
        ),
    );
    await waitFor(async () =>
      expect(await seguimiento().obtener(id)).toMatchObject({ objetivos: [1] }),
    );
  });
});

describe('al terminarlo', () => {
  const contestado = (numero: number, respuesta: string): string => {
    const { preguntas } = diaDe(numero);
    return juntarLoEscrito(preguntas, {
      respuestas: preguntas.map((_, i) => (i === 0 ? respuesta : '')),
      aparte: '',
    });
  };

  it('el antes y el después, un hábito para seguir y el plan que viene', async () => {
    const id = await llevando(19, 21, {
      del: (dia) => ({
        ...(dia === 1 ? { reflexion: contestado(1, 'No sé qué decirle') } : {}),
        ...(dia === 21 ? { reflexion: contestado(21, 'Le hablo cada mañana') } : {}),
        practica: dia < 4 ? 'hecha' : 'propuesta',
      }),
    });
    montar({ clave: id });
    expect(await screen.findByText(guiado.fin.alEmpezar)).toBeTruthy();
    expect(screen.getAllByText('No sé qué decirle').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Le hablo cada mañana').length).toBeGreaterThan(0);
    // Se cuenta lo que se hizo. De lo demás, ni una palabra.
    expect(screen.getByText(new RegExp(cuantos(guiado.practica.hechas_other, 3)))).toBeTruthy();
    expect(screen.queryByText(/18/)).toBeNull();
    // Lo del último día no tiene otro en que preguntarse: se pregunta aquí.
    expect(screen.getByText(guiado.vezPasada.titulo)).toBeTruthy();
    await pulsar(guiado.vezPasada.si);
    expect(await screen.findByText(guiado.vezPasada.hecha)).toBeTruthy();
    expect(await seguimiento().elDia(id, 21)).toMatchObject({ practica: 'hecha' });

    await pulsar(es.habitos.ideas.orar);
    expect(fuera.alCrearHabito).toHaveBeenLastCalledWith('orar');
  });

  it('en su ficha se ofrece volver a hacerlo, y la otra vez no se pierde', async () => {
    const id = await llevando(21, 7);
    montar({ clave: 'casa:21' });
    expect(await screen.findByText(ficha.yaLoHiciste)).toBeTruthy();
    await pulsar(ficha.repetir);
    await screen.findByText(diaDe(1, abierto(21)).contenido);
    const todas = await seguimiento().inscripciones();
    expect(todas).toHaveLength(2);
    expect(todas.find((una) => una.id === id)).toMatchObject({ estado: 'completed' });
  });
});

it('el que ya se sigue sale arriba, y en el catálogo se dice', async () => {
  await llevando(19, 2);
  montar();
  expect(await screen.findByText(planes.leerElDia.replace('{{dia}}', '3'))).toBeTruthy();
  await pulsar(planes.colecciones.transformacion.titulo);
  const fila = await screen.findByRole('button', { name: new RegExp(ORACION.plan.titulo) });
  expect(within(fila).getByText(new RegExp(planes.descubrir.sigue))).toBeTruthy();
});

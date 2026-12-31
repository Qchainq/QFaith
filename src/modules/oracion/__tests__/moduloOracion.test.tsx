// Recorrido del módulo completo, con el cifrado real: pantalla → hook → caso
// de uso → repositorio → base local → motor.
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';

import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';

import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import { crearRepositorioPulso } from '@modules/pulso/repositories/repositorioPulso';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import es from '@shared/i18n/locales/es.json';
import type { PorSeguir } from '@shared/navigation/tipos';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { diaElegido, elegirDia } from '@shared/testing/calendario';
import { personasPuestas, ponerPersonas } from '@shared/testing/fichas';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import { renderizar } from '@shared/testing/renderizar';
import { llaveDePrueba } from '@shared/testing/llave';

import { OracionContenedor } from '../screens/OracionContenedor';

/** El interruptor de avisos del Perfil, y su silencio. */
const mockPerfil = { ajustes: {} as object };
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => ({ data: mockPerfil.ajustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: () => undefined }),
}));
const AJUSTES = {
  notificaciones: true,
  detalleNotificacion: 'generico',
  silencioDesde: 22 * 60,
  silencioHasta: 7 * 60,
  maxEspiritualesAlDia: 3,
  maxResumenesAlDia: 1,
  maxPromocionalesALaSemana: 1,
  aceptaPromocionales: false,
};

const { oracion, recordatorio, memorial } = es;
const USUARIO = 'usuario-1';
let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;
let telefono: ReturnType<typeof puertoDePrueba>;

beforeEach(async () => {
  // Sábado, la una de la tarde en Bogotá.
  fingirHoy('2026-09-05T18:00:00.000Z');
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });

  mockPerfil.ajustes = AJUSTES;
  telefono = puertoDePrueba('sinDecidir');
  const almacen = crearAlmacenEnMemoria();
  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({
    almacen,
    usuarioId: USUARIO,
    remoto: servidor,
    dispositivoId: 'dispositivo-1',
  });
});

// Siempre la misma: con otra, el proveedor empezaría de cero.
const construir = async () => sincronizacion;

const alLeer = jest.fn();
const alBuscar = jest.fn();
const alVerMemorial = jest.fn();
beforeEach(() => [alLeer, alBuscar, alVerMemorial].forEach((una) => una.mockClear()));
afterEach(() => jest.useRealTimers());

/** Para releerlo todo, como cuando llega algo de otro teléfono. */
let consultas: QueryClient;
function TomarConsultas() {
  const cliente = useQueryClient();
  useEffect(() => void (consultas = cliente), [cliente]);
  return null;
}
const modulo = (porSeguir?: PorSeguir) => (
  <ProveedorSincronizacion
    usuarioId={USUARIO}
    dispositivoId="dispositivo-1"
    construir={construir}
    sincronizarEnSegundoPlano={false}
  >
    <TomarConsultas />
    <ProveedorNotificaciones servicio={crearServicioNotificaciones(telefono.puerto)}>
      <OracionContenedor
        porSeguir={porSeguir}
        alLeer={alLeer}
        alBuscar={alBuscar}
        alVerMemorial={alVerMemorial}
      />
    </ProveedorNotificaciones>
  </ProveedorSincronizacion>
);
type Montada = ReturnType<typeof renderizar>;
let montada: Montada;
const montar = (porSeguir?: PorSeguir): Montada => (montada = renderizar(modulo(porSeguir)));
/** Lo que llega de fuera con la oración ya delante: el «+», un aviso, el buscador. */
const llegar = (porSeguir: PorSeguir): Promise<void> =>
  act(async () => montada.rerender(modulo(porSeguir)));

const boton = (name: string | RegExp) => screen.queryByRole('button', { name });
const pulsar = async (name: string | RegExp): Promise<void> => {
  const uno = await screen.findByRole('button', { name });
  await act(async () => void fireEvent.press(uno));
};
const pestana = (name: string): void => void fireEvent.press(screen.getByRole('tab', { name }));
const delMenu = async (cual: string): Promise<void> => {
  await pulsar(es.comun.masOpciones);
  await pulsar(cual);
};
const enLaLista = () => screen.findByRole('header', { name: oracion.titulo });
const guardadas = () => sincronizacion.almacen.listar('prayers');

const nueva = async (titulo: string): Promise<void> => {
  await enLaLista();
  await llegar({ clave: 'nuevo' });
  fireEvent.changeText(await screen.findByLabelText(oracion.campoTitulo), titulo);
};
async function escribirPeticion(titulo: string, personas = ''): Promise<void> {
  await nueva(titulo);
  if (personas !== '') ponerPersonas(personas);
  await pulsar('Guardar');
  await screen.findByRole('button', { name: titulo });
}
/** Escrita y mirándola. */
const conUna = async (titulo: string, personas = ''): Promise<void> => {
  montar();
  await escribirPeticion(titulo, personas);
  await pulsar(titulo);
  await screen.findByRole('header', { name: titulo });
};

describe('la lista', () => {
  it('sin ninguna, invita a escribir la primera', async () => {
    montar();
    expect(await screen.findByText(oracion.sinPeticiones)).toBeTruthy();
    expect(screen.queryByRole('tab')).toBeNull();
    expect(boton(oracion.buscar)).toBeNull();
    await pulsar(oracion.nueva);
    expect(await screen.findByLabelText(oracion.campoTitulo)).toBeTruthy();
  });

  it('las activas, las respondidas y las archivadas van aparte', async () => {
    montar();
    await escribirPeticion('Por el viaje', 'Marta');
    await escribirPeticion('Por Luis');
    await escribirPeticion('Por la casa');
    await pulsar('Por Luis');
    await pulsar(oracion.marcarRespondida);
    await pulsar(es.comun.volver);
    await pulsar('Por la casa');
    await delMenu(oracion.archivar);
    await pulsar(es.comun.volver);

    await waitFor(() => expect(boton('Por la casa')).toBeNull());
    expect(boton('Por Luis')).toBeNull();
    expect(boton('Por el viaje')?.props.accessibilityValue.text).toBe('Marta');

    pestana(oracion.cuales.answered);
    expect(boton('Por Luis')?.props.accessibilityValue.text).toBe('Respondida el 5 de septiembre');
    // Orar se puede siempre, y es por las activas.
    expect(boton(oracion.orarAhora)?.props.accessibilityHint).toBe(oracion.unaAUna_one);
    pestana(oracion.cuales.archived);
    expect(boton('Por la casa')).toBeTruthy();

    await pulsar(oracion.buscar);
    expect(alBuscar).toHaveBeenCalled();
  });

  it('si de un tipo no hay ninguna, se dice sin reprochar nada', async () => {
    montar();
    await escribirPeticion('Por el viaje');
    pestana(oracion.cuales.answered);
    expect(screen.getByText(oracion.vacias.answered)).toBeTruthy();
    pestana(oracion.cuales.archived);
    expect(screen.getByText(oracion.vacias.archived)).toBeTruthy();
    // Escribir otra se ofrece una vez, con el título, y no otra vez en el hueco.
    expect(screen.getAllByRole('button', { name: oracion.nueva })).toHaveLength(1);
  });

  it('al eliminar la última desde «Archivadas», se puede escribir otra', async () => {
    await conUna('Por el viaje');
    await delMenu(oracion.archivar);
    await pulsar(es.comun.volver);
    pestana(oracion.cuales.archived);
    await pulsar('Por el viaje');
    await delMenu(oracion.eliminar);
    expect(await screen.findByText(oracion.sinPeticiones)).toBeTruthy();
    await pulsar(oracion.nueva);
    expect(await screen.findByLabelText(oracion.campoTitulo)).toBeTruthy();
  });

  it('lo nuevo se ve al guardarlo, aunque se estuvieran mirando las respondidas', async () => {
    montar();
    await escribirPeticion('Por el viaje');
    pestana(oracion.cuales.answered);
    await escribirPeticion('Por Luis');
    expect(boton('Por el viaje')).toBeTruthy();
  });
});

describe('orar sin nada apuntado', () => {
  // El 5 de septiembre es sábado.
  const deHoy = es.camino.oracion.perdonar;
  const { amen, seguir } = oracion.momento;
  const recorrer = async (): Promise<readonly (string | undefined)[]> => {
    const visto: (string | undefined)[] = [];
    for (;;) {
      visto.push(screen.getAllByRole('header').at(-1)?.props.children);
      if (boton(amen) !== null) return visto;
      await pulsar(seguir);
    }
  };

  it('«Orar ahora» está sin ninguna petición, y va de lo que toca hoy', async () => {
    montar();
    const orar = await screen.findByRole('button', { name: oracion.orarAhora });
    expect(orar.props.accessibilityHint).toBe(deHoy.detalle);
    // Y va antes que escribir ninguna.
    const nombres = screen.getAllByRole('button').map(({ props }) => props.accessibilityLabel);
    expect(nombres.indexOf(oracion.orarAhora)).toBeLessThan(nombres.indexOf(oracion.nueva));

    await pulsar(oracion.orarAhora);
    const { pausa, mira, habla, quedate, sigue } = deHoy;
    expect(await recorrer()).toEqual(
      [pausa, mira, habla, quedate, sigue].map(({ titulo }) => titulo),
    );
    await pulsar(amen);
    expect(await enLaLista()).toBeTruthy();
    // No queda escrito que se haya orado.
    expect(await guardadas()).toEqual([]);
  });

  it('se vuelve a lo de antes, y se cierra cuando se quiera', async () => {
    montar();
    await pulsar(oracion.orarAhora);
    await pulsar(seguir);
    await pulsar(es.camino.recorrido.volver);
    expect(screen.getByRole('header', { name: deHoy.pausa.titulo })).toBeTruthy();
    await pulsar(es.comun.cerrar);
    expect(await enLaLista()).toBeTruthy();
  });

  it('quien ha dicho cómo está su corazón ora desde ahí, con palabras por si no las encuentra', async () => {
    await crearRepositorioPulso({
      motor: sincronizacion.motor,
      almacen: sincronizacion.almacen,
      usuarioId: USUARIO,
      clavePulso: () => claveDeDominio('pulso'),
      claveHash: () => clavesDerivadas().claveHash,
    }).guardar({ fecha: '2026-09-05', estado: 'triste' });
    montar();
    await waitFor(() =>
      expect(boton(oracion.orarAhora)?.props.accessibilityHint).toBe(
        es.camino.oracion.comoEstas.detalle,
      ),
    );
    await pulsar(oracion.orarAhora);
    await pulsar(seguir);
    await pulsar(seguir);
    expect(screen.getByText(es.pulso.acompanamiento.triste.oracion)).toBeTruthy();
  });

  it('con peticiones, son lo primero, y la guía sigue a mano', async () => {
    montar();
    await escribirPeticion('Por el viaje');
    expect(boton(oracion.orarAhora)?.props.accessibilityHint).toBe(oracion.unaAUna_one);
    await pulsar(oracion.conGuia);
    expect(await screen.findByRole('header', { name: deHoy.pausa.titulo })).toBeTruthy();
  });
});

describe('recordármela', () => {
  const encender = async (titulo = 'Por el viaje'): Promise<void> => {
    await nueva(titulo);
    fireEvent(screen.getByLabelText(recordatorio.titulo), 'valueChange', true);
  };
  const cuando = (cual: string) => pulsar(`${recordatorio.cuando.titulo}: ${cual}`);
  const dia = (cual: string) => `${recordatorio.queDias}: ${cual}`;
  const ponerHora = (hora: string): void =>
    void fireEvent.changeText(screen.getByLabelText(recordatorio.hora), hora);

  it('se pide el permiso después de guardar, y al abrirla se ve cuándo suena', async () => {
    montar();
    await encender();
    expect(await screen.findByText('Cada día, 08:00')).toBeTruthy();
    // Para qué es, antes de que el teléfono pregunte.
    expect(screen.getByText(recordatorio.situacion.porPedir)).toBeTruthy();

    await cuando(recordatorio.cuando.algunosDias);
    await pulsar(dia('Jueves'));
    expect(await screen.findByText('Cada jueves, 08:00')).toBeTruthy();
    await pulsar(dia('Lunes'));
    ponerHora('20:30');
    expect(await screen.findByText('Los días que elegiste, 20:30')).toBeTruthy();
    expect(telefono.telefono.preguntas).toBe(0);
    await pulsar('Guardar');

    await pulsar('Por el viaje');
    expect(telefono.telefono.preguntas).toBe(1);
    // La fila lo dice, y tocarla lleva a cambiarlo.
    expect(await screen.findByText('Los días que elegiste, 20:30')).toBeTruthy();
    await pulsar(oracion.recordatorio);
    expect((await screen.findByLabelText(recordatorio.hora)).props.value).toBe('20:30');
    expect(
      ['Lunes', 'Martes', 'Jueves'].map(
        (cual) => boton(dia(cual))?.props.accessibilityState.selected,
      ),
    ).toEqual([true, false, true]);
  });

  it('un día concreto, elegido en el calendario', async () => {
    montar();
    await encender();
    await cuando(recordatorio.cuando.unDia);
    // Sin elegirlo no se guarda: no sonaría nunca.
    await pulsar('Guardar');
    expect(await screen.findByText(recordatorio.errores.fecha)).toBeTruthy();

    elegirDia(recordatorio.queDia, '2026-09-06');
    expect(await screen.findByText('Mañana, 08:00')).toBeTruthy();
    elegirDia(recordatorio.queDia, '2026-09-20');
    expect(await screen.findByText(/^El .*20 .*, 08:00$/)).toBeTruthy();
    await pulsar('Guardar');
    expect(await screen.findByRole('button', { name: 'Por el viaje' })).toBeTruthy();
  });

  it('si ese momento ya ha pasado, lo dice', async () => {
    montar();
    await encender();
    await cuando(recordatorio.cuando.unDia);
    elegirDia(recordatorio.queDia, '2026-09-05');
    expect(await screen.findByText(recordatorio.situacion.pasado)).toBeTruthy();
    // Y no se pide un permiso que no serviría de nada.
    await pulsar('Guardar');
    expect(await screen.findByRole('button', { name: 'Por el viaje' })).toBeTruthy();
    expect(telefono.telefono.preguntas).toBe(0);
  });

  it('de la respondida no se avisa, y al reactivarla vuelve el que tenía', async () => {
    montar();
    await encender();
    ponerHora('9:15');
    await pulsar('Guardar');
    await pulsar('Por el viaje');
    await pulsar(oracion.marcarRespondida);
    await screen.findByText(/^Respondida el/);
    expect(boton(oracion.recordatorio)).toBeNull();
    // Corregirla no lo toca.
    await pulsar(oracion.editar);
    await screen.findByLabelText(oracion.campoTitulo);
    expect(screen.queryByLabelText(recordatorio.titulo)).toBeNull();
    ponerPersonas('Ana');
    await pulsar('Guardar');

    await delMenu(oracion.reactivar);
    expect(await screen.findByText('Cada día, 09:15')).toBeTruthy();
    expect(screen.getByText('Ana')).toBeTruthy();
  });

  it('se puede apagar', async () => {
    montar();
    await encender();
    await pulsar('Guardar');
    await pulsar('Por el viaje');
    await pulsar(oracion.editar);
    fireEvent(await screen.findByLabelText(recordatorio.titulo), 'valueChange', false);
    await pulsar('Guardar');
    await screen.findByRole('button', { name: oracion.orarAhora });
    await esperarQueSeVaya(() => boton(oracion.recordatorio));
  });

  it('tocar el aviso la abre; si ya no existe, lo dice y no abre una vacía', async () => {
    montar();
    await escribirPeticion('Por el viaje');
    const [guardada] = await guardadas();

    await llegar({ clave: guardada!.id });
    expect(await screen.findByRole('header', { name: 'Por el viaje' })).toBeTruthy();
    await pulsar(es.comun.volver);

    for (const escribir of [undefined, true] as const) {
      await llegar({ clave: 'borrada', ...(escribir === undefined ? {} : { escribir }) });
      expect(await screen.findByText(es.notificaciones.apertura.noExiste)).toBeTruthy();
      expect(screen.queryByLabelText(oracion.campoTitulo)).toBeNull();
      await pulsar(escribir === true ? es.comun.cerrar : es.comun.volver);
      expect(await screen.findByRole('button', { name: 'Por el viaje' })).toBeTruthy();
    }
  });
});

describe('vida de una petición', () => {
  it('se escribe y aparece sin pasar por la red', async () => {
    montar();
    await escribirPeticion('Por la salud de Marta', 'Marta Ruiz');
    expect(servidor.filas()).toHaveLength(0);
  });

  it('al sincronizar, el servidor no ve el título ni los nombres', async () => {
    montar();
    await escribirPeticion('Por la salud de Marta', 'Marta Ruiz');

    await sincronizacion.motor.sincronizar();

    const crudo = JSON.stringify(servidor.filas());
    expect(servidor.filas()).toHaveLength(1);
    expect(crudo).not.toContain('Marta');
    expect(crudo).not.toContain('salud de');
  });

  it('respondida, se sigue en ella con el día, y se puede volver a activar', async () => {
    await conUna('Por el trabajo de Luis');
    await pulsar(oracion.marcarRespondida);

    // Es lo que después alimenta el memorial: sin el recorrido, una respuesta es un dato
    // suelto.
    expect(await screen.findByText('Respondida el 5 de septiembre de 2026')).toBeTruthy();
    expect(boton(oracion.orarAhora)).toBeNull();
    await delMenu(oracion.reactivar);
    expect(await screen.findByRole('button', { name: oracion.orarAhora })).toBeTruthy();
    expect(screen.queryByText(/^Respondida el/)).toBeNull();
  });

  it('archivada, se ofrece volver a activarla y nada más', async () => {
    await conUna('Por la casa');
    await delMenu(oracion.archivar);
    await pulsar(oracion.reactivar);
    expect(await screen.findByRole('button', { name: oracion.orarAhora })).toBeTruthy();
  });

  it('una respondida que se archiva sigue estándolo, y vuelve como estaba', async () => {
    await conUna('Por la casa');
    await pulsar(oracion.marcarRespondida);
    await delMenu(oracion.archivar);
    expect(await screen.findByText('Respondida el 5 de septiembre de 2026')).toBeTruthy();
    await pulsar(oracion.desarchivar);

    await waitFor(() => expect(boton(oracion.desarchivar)).toBeNull());
    expect(screen.getByText('Respondida el 5 de septiembre de 2026')).toBeTruthy();
    expect(boton(oracion.orarAhora)).toBeNull();
  });

  it('un detalle corto va bajo el título; uno largo, en su sitio', async () => {
    const LARGO = 'Que todo salga bien. '.repeat(12).trim();
    await conUna('Por el viaje');
    for (const detalle of ['Es el jueves.', LARGO]) {
      await pulsar(oracion.editar);
      fireEvent.changeText(await screen.findByLabelText(oracion.campoDetalle), detalle);
      await pulsar('Guardar');
      expect(await screen.findAllByText(detalle)).toHaveLength(1);
    }
  });

  it('la categoría se quita volviendo a tocarla', async () => {
    const familia = `${oracion.campoCategoria}: ${oracion.categorias.familia}`;
    montar();
    await nueva('Por mi familia');
    await pulsar(familia);
    await pulsar('Guardar');
    const suya = await screen.findByRole('button', { name: 'Por mi familia' });
    expect(suya.props.accessibilityValue.text).toBe(oracion.categorias.familia);

    await pulsar('Por mi familia');
    await pulsar(oracion.editar);
    expect((await screen.findByRole('button', { name: familia })).props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    await pulsar(familia);
    await pulsar('Guardar');
    await screen.findByRole('button', { name: oracion.orarAhora });
    expect((await guardadas())[0]?.metadatos.category_code).toBeNull();
  });

  it('no deja guardar una petición sin decir por qué', async () => {
    montar();
    await pulsar(oracion.nueva);
    await pulsar('Guardar');
    expect(await screen.findByText(oracion.errores.tituloVacio)).toBeTruthy();
  });

  it('eliminar la retira de la lista pero la deja en la papelera', async () => {
    await conUna('Para borrar');
    await delMenu(oracion.eliminar);

    await enLaLista();
    await esperarQueSeVaya(() => screen.queryByText('Para borrar'));
    const registros = await sincronizacion.almacen.listar('prayers', { incluirEliminados: true });
    expect(registros[0]?.eliminadoEn).not.toBeNull();
  });
});

describe('el momento de orar', () => {
  const { momento } = oracion;
  const lasActivas = new RegExp(`^${oracion.orarAhora}`);
  const cualToca = () =>
    ['Por Luis', 'Por el viaje'].find((name) => screen.queryByRole('header', { name }) !== null);
  const conDos = async (): Promise<void> => {
    montar();
    await escribirPeticion('Por el viaje');
    await escribirPeticion('Por Luis', 'Luis');
    await pulsar(lasActivas);
  };

  it('va de una en una, y al acabar vuelve a la lista', async () => {
    await conDos();
    expect(await screen.findByText('1 de 2')).toBeTruthy();
    const primera = cualToca();
    await pulsar(momento.amen);
    expect(await screen.findByText('2 de 2')).toBeTruthy();
    expect(cualToca()).not.toBe(primera);
    await pulsar(momento.amen);
    expect(await screen.findByRole('button', { name: 'Por Luis' })).toBeTruthy();
  });

  it('con una sola no se cuentan, y se puede cerrar', async () => {
    await conUna('Por el viaje');
    await pulsar(oracion.orarAhora);
    await screen.findByRole('button', { name: momento.amen });
    expect(screen.queryByText('1 de 1')).toBeNull();
    await pulsar(es.comun.cerrar);
    // Se abrió desde ella: a ella se vuelve.
    await pulsar(oracion.orarAhora);

    // Y con el gesto de volver de VoiceOver, igual.
    fireEvent(await screen.findByRole('button', { name: momento.amen }), 'accessibilityEscape');
    expect(await screen.findByRole('button', { name: oracion.orarAhora })).toBeTruthy();
  });

  it('marcada como respondida se puede deshacer, o guardarla en el Memorial y seguir', async () => {
    await conDos();
    await screen.findByText('1 de 2');
    const primera = cualToca()!;
    await pulsar(oracion.marcarRespondida);
    // Sigue delante: a quien se equivoca no se le quita de las manos.
    expect(await screen.findByText(momento.respondida)).toBeTruthy();
    expect(cualToca()).toBe(primera);
    await pulsar(momento.deshacer);
    await pulsar(oracion.marcarRespondida);

    await pulsar(memorial.guardarOracion);
    expect((await screen.findByLabelText(memorial.campoTitulo)).props.value).toBe(primera);
    await pulsar('Guardar');
    expect(await screen.findByRole('button', { name: memorial.verOracion })).toBeTruthy();
    await pulsar(momento.seguir);
    expect(await screen.findByText('2 de 2')).toBeTruthy();
  });

  it('se anota un avance sin salir de ella', async () => {
    await conUna('Por el viaje');
    await pulsar(oracion.orarAhora);
    await pulsar(oracion.anotarAvance);
    fireEvent.changeText(await screen.findByLabelText(oracion.campoAvance), 'Ya hay billetes');
    await pulsar('Guardar');
    expect(await screen.findByRole('button', { name: momento.amen })).toBeTruthy();
    await pulsar(momento.amen);
    expect(await screen.findByText('Ya hay billetes')).toBeTruthy();
  });

  it('si se borra en otro teléfono mientras se ora, no se queda en blanco', async () => {
    await conUna('Por el viaje');
    await pulsar(oracion.orarAhora);
    await screen.findByRole('button', { name: momento.amen });
    const [{ id } = { id: '' }] = await guardadas();
    await sincronizacion.motor.registrarEliminacionLocal('prayers', id);
    await act(async () => void (await consultas.invalidateQueries()));

    expect(await screen.findByText(es.notificaciones.apertura.noExiste)).toBeTruthy();
    await pulsar(es.comun.volver);
  });
});

describe('pasajes de la Biblia', () => {
  const JUAN = { libro: 'JHN', capitulo: 3, versiculoInicio: 16, versiculoFin: null };
  const { enlazar } = es.biblia;
  const campo = () =>
    screen.queryAllByLabelText(enlazar.campo).find(({ props }) => 'onChangeText' in props);
  /** Está recogido hasta que se toca. */
  const apuntar = async (texto: string): Promise<void> => {
    if (campo() === undefined) await pulsar(enlazar.campo);
    fireEvent.changeText(campo()!, texto);
  };

  it('se ofrece el que se escribe, y al añadirlo se puede leer', async () => {
    montar();
    await nueva('Por el viaje');
    await apuntar('juan 3:16');
    await pulsar('Añadir Juan 3:16');

    // Puesto ya, el campo se recoge.
    expect(campo()).toBeUndefined();
    await pulsar('Juan 3:16');
    expect(alLeer).toHaveBeenCalledWith(JUAN);
    // Lo escrito sigue ahí para cuando se vuelva.
    expect(screen.getByLabelText(oracion.campoTitulo).props.value).toBe('Por el viaje');

    await apuntar('juan 3:16');
    expect(boton('Añadir Juan 3:16')).toBeNull();
    await apuntar('');
    await pulsar('Guardar');

    await pulsar('Por el viaje');
    alLeer.mockClear();
    await pulsar('Juan 3:16');
    expect(alLeer).toHaveBeenCalledWith(JUAN);
    await pulsar(oracion.editar);
    await pulsar('Quitar Juan 3:16');
    await pulsar('Guardar');
    await screen.findByRole('button', { name: oracion.orarAhora });
    await esperarQueSeVaya(() => boton('Juan 3:16'));
  });

  it('al orar está a mano, y se lee sin dejar de estar orando', async () => {
    montar();
    await nueva('Por el viaje');
    await apuntar('Juan 3:16');
    await pulsar('Guardar');
    await pulsar(new RegExp(`^${oracion.orarAhora}`));
    await pulsar('Juan 3:16');
    expect(alLeer).toHaveBeenCalledWith(JUAN);
    expect(boton(oracion.momento.amen)).toBeTruthy();
  });

  it('con la tecla de aceptar se añade, si solo puede ser uno', async () => {
    montar();
    await nueva('Por el viaje');
    const aceptar = () => fireEvent(campo()!, 'submitEditing', { nativeEvent: {} });
    await apuntar('ju 1');
    aceptar();
    expect(boton('Quitar Juan 1')).toBeNull();
    expect(boton('Añadir Judas 1')).toBeTruthy();
    await apuntar('juan 1');
    aceptar();
    expect(await screen.findByRole('button', { name: 'Quitar Juan 1' })).toBeTruthy();
  });

  it('el que se escribió sin añadirlo se guarda igual', async () => {
    montar();
    await nueva('Por el viaje');
    await apuntar('Juan 3:16');
    await pulsar('Guardar');
    await pulsar('Por el viaje');
    expect(await screen.findByRole('button', { name: 'Juan 3:16' })).toBeTruthy();
  });

  it('si no se sabe cuál es, se dice y no se pierde nada', async () => {
    montar();
    await nueva('Por el viaje');
    await apuntar('el del domingo');
    await pulsar('Guardar');

    expect(await screen.findByText(/No sabemos qué pasaje es/)).toBeTruthy();
    expect(campo()?.props.value).toBe('el del domingo');
    expect(screen.getByLabelText(oracion.campoTitulo).props.value).toBe('Por el viaje');
  });
});

// Avances: el punto 6 del recorrido end-to-end obligatorio (Documento 14).
//
// Sin ellos, una oración respondida es un interruptor. Con ellos es una
// historia, y es lo que después da sentido a un memorial.
describe('avances de una petición', () => {
  const anotar = async (texto: string): Promise<void> => {
    await pulsar(oracion.anotarAvance);
    fireEvent.changeText(await screen.findByLabelText(oracion.campoAvance), texto);
    await pulsar('Guardar');
  };

  it('sin ninguno, no se reprocha no haber anotado nada', async () => {
    await conUna('Recién creada');
    expect(await screen.findByText(oracion.sinAvances)).toBeTruthy();
  });

  it('se anotan, se vuelve a la petición y allí se ven, con su día', async () => {
    await conUna('Por el trabajo de mi hermana');
    await anotar('La han llamado para una segunda entrevista.');

    expect(
      await screen.findByRole('header', { name: 'Por el trabajo de mi hermana' }),
    ).toBeTruthy();
    expect(
      await screen.findByLabelText(
        '5 de septiembre de 2026. La han llamado para una segunda entrevista.',
      ),
    ).toBeTruthy();
    // Y el siguiente empieza en blanco.
    await pulsar(oracion.anotarAvance);
    expect((await screen.findByLabelText(oracion.campoAvance)).props.value).toBe('');
  });

  it('al orar se tiene delante lo último, y no todo el recorrido', async () => {
    await conUna('Por el viaje');
    await anotar('Ya hay billetes');
    fingirHoy('2026-09-06T18:00:00.000Z');
    await anotar('Sale el jueves');
    await pulsar(oracion.orarAhora);
    await screen.findByRole('button', { name: oracion.momento.amen });
    expect(await screen.findByLabelText('6 de septiembre de 2026. Sale el jueves')).toBeTruthy();
    expect(screen.queryByText('Ya hay billetes')).toBeNull();
  });

  it('dice desde cuándo está escrita, también cuando ya tiene respuesta', async () => {
    await conUna('Por el viaje');
    const desde = oracion.escritaEl.replace('{{fecha}}', '5 de septiembre de 2026');
    expect(await screen.findByText(desde)).toBeTruthy();
    await pulsar(oracion.marcarRespondida);
    expect(await screen.findByText(desde)).toBeTruthy();
  });

  it('vacío no se guarda, y se dice', async () => {
    await conUna('Por el viaje');
    await anotar('   ');
    expect(await screen.findByText(oracion.errores.avanceVacio)).toBeTruthy();
  });

  it('si la petición se borra en otro teléfono mientras se escribe, no se guarda a ciegas', async () => {
    await conUna('Por el viaje');
    await pulsar(oracion.anotarAvance);
    fireEvent.changeText(await screen.findByLabelText(oracion.campoAvance), 'Ya hay billetes');
    const [{ id } = { id: '' }] = await guardadas();
    await sincronizacion.motor.registrarEliminacionLocal('prayers', id);
    await act(async () => void (await consultas.invalidateQueries()));

    // Se dice, y lo escrito sigue ahí para poder copiarlo.
    expect(await screen.findByText(oracion.avanceSinPeticion)).toBeTruthy();
    expect(screen.getByText('Ya hay billetes').props.selectable).toBe(true);
    expect(boton('Guardar')).toBeNull();

    await pulsar(es.borradores.descartar);
    expect(await screen.findByText(es.notificaciones.apertura.noExiste)).toBeTruthy();
    expect(await sincronizacion.almacen.listar('prayer_updates')).toEqual([]);
  });

  it('el servidor no ve el texto del avance', async () => {
    await conUna('Privada');
    await anotar('Los resultados salieron limpios.');
    await screen.findByText('Los resultados salieron limpios.');

    await sincronizacion.motor.sincronizar();

    const crudo = JSON.stringify(servidor.filas());
    expect(crudo).not.toContain('resultados');
    // Sí ve de qué petición cuelga: lo necesita para ordenarlos sin descifrar.
    expect(crudo).toContain('prayer_updates');
  });
});

describe('de una oración respondida al Memorial', () => {
  const memoriales = () => sincronizacion.almacen.listar('memorials');
  const responder = async (titulo = 'Por el trabajo de Luis'): Promise<void> => {
    await conUna(titulo, 'Luis Gómez');
    await pulsar(oracion.marcarRespondida);
    await screen.findByText(/^Respondida el/);
  };

  it('lleva el título, las personas y el día, y deja el relato por contar', async () => {
    await responder();
    await pulsar(memorial.guardarOracion);

    expect((await screen.findByLabelText(memorial.campoTitulo)).props.value).toBe(
      'Por el trabajo de Luis',
    );
    expect(personasPuestas(memorial.campoPersonas)).toBe('Luis Gómez');
    expect(screen.getByLabelText(memorial.campoRelato).props.value).toBe('');
    expect(diaElegido(memorial.campoFecha)).toBe('2026-09-05');
    expect(await screen.findByRole('button', { name: memorial.peticion.quitar })).toBeTruthy();
  });

  it('al guardarlo se vuelve a la oración, y desde ella se abre ese y no otro', async () => {
    await responder();
    await pulsar(memorial.guardarOracion);
    fireEvent.changeText(await screen.findByLabelText(memorial.campoRelato), 'Lo llamaron ayer.');
    await pulsar('Guardar');

    await pulsar(memorial.verOracion);
    expect((await screen.findByLabelText(memorial.campoRelato)).props.value).toBe(
      'Lo llamaron ayer.',
    );
    fireEvent.changeText(screen.getByLabelText(memorial.campoTitulo), 'Luis tiene trabajo');
    await pulsar('Guardar');

    expect(await screen.findByRole('button', { name: memorial.verOracion })).toBeTruthy();
    const [peticion] = await guardadas();
    const guardados = await memoriales();
    expect(guardados.map(({ metadatos }) => metadatos.prayer_id)).toEqual([peticion?.id]);

    // Y la lista dice cuántas han ido a parar allí.
    await pulsar(es.comun.volver);
    await pulsar('1 respuesta en tu Memorial');
    expect(alVerMemorial).toHaveBeenCalled();
  });

  it('cerrarlo vuelve a la oración sin guardar nada', async () => {
    await responder();
    await pulsar(memorial.guardarOracion);
    await screen.findByLabelText(memorial.campoTitulo);
    await pulsar(es.comun.cerrar);

    expect(await screen.findByRole('button', { name: memorial.guardarOracion })).toBeTruthy();
    expect(await memoriales()).toEqual([]);
  });

  it('cada oración tiene el suyo', async () => {
    await responder();
    await pulsar(memorial.guardarOracion);
    await screen.findByLabelText(memorial.campoTitulo);
    await pulsar('Guardar');
    await screen.findByRole('button', { name: memorial.verOracion });
    montada.unmount();

    await responder('Por el viaje');
    expect(await screen.findByRole('button', { name: memorial.guardarOracion })).toBeTruthy();
  });

  it('solo se ofrece si está respondida', async () => {
    await conUna('Por mi familia');
    expect(screen.queryByText(/Memorial/)).toBeNull();
    await delMenu(oracion.archivar);
    await screen.findByRole('button', { name: oracion.reactivar });
    expect(screen.queryByText(/Memorial/)).toBeNull();
    expect(screen.queryByText(/^Respondida el/)).toBeNull();
  });

  it('con el memorial a medio escribir, abrir otra oración no lo cierra', async () => {
    montar();
    await escribirPeticion('Por el viaje');
    const [{ id } = { id: '' }] = await guardadas();
    await escribirPeticion('Por Luis');
    await pulsar('Por Luis');
    await pulsar(oracion.marcarRespondida);
    await pulsar(memorial.guardarOracion);
    fireEvent.changeText(await screen.findByLabelText(memorial.campoRelato), 'Lo llamaron');
    await llegar({ clave: id });
    expect(screen.getByLabelText(memorial.campoRelato).props.value).toBe('Lo llamaron');

    // Sin nada escrito sí: solo se estaba mirando.
    fireEvent.changeText(screen.getByLabelText(memorial.campoRelato), '');
    await llegar({ clave: id });
    expect(await screen.findByRole('header', { name: 'Por el viaje' })).toBeTruthy();
  });

  it('y la que se pidió se abre en cuanto se cierra lo que se escribía', async () => {
    montar();
    await escribirPeticion('Por el viaje');
    const [{ id } = { id: '' }] = await guardadas();
    await pulsar('Por el viaje');
    await screen.findByRole('header', { name: 'Por el viaje' });
    await llegar({ clave: 'nuevo' });
    fireEvent.changeText(await screen.findByLabelText(oracion.campoTitulo), 'Por Luis');

    await llegar({ clave: id });
    expect(screen.getByLabelText(oracion.campoTitulo).props.value).toBe('Por Luis');
    await pulsar(oracion.guardar);
    expect(await screen.findByRole('header', { name: 'Por el viaje' })).toBeTruthy();
  });
});

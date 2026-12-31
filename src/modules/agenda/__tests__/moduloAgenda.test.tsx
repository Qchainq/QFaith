// La agenda en pantalla, con el cifrado de verdad: apuntar, mirar, cambiar y borrar.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';

import { ProveedorNotificaciones } from '@modules/notificaciones/services/contextoNotificaciones';
import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import { planPropioDePrueba } from '@modules/planes/__tests__/planesDePrueba';
import { crearRepositorioSeguimiento } from '@modules/planes/repositories/repositorioSeguimiento';
import { claveDePaso } from '@modules/predicaciones/models/clave';
import { tallerVacio } from '@modules/predicaciones/models/predicacion';
import { crearRepositorioPredicaciones } from '@modules/predicaciones/repositories/repositorioPredicaciones';
import { crearSincronizacionDePrueba } from '@modules/sincronizacion/__tests__/sincronizacionDePrueba';
import {
  ProveedorSincronizacion,
  type Sincronizacion,
} from '@modules/sincronizacion/services/contextoSincronizacion';
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import es from '@shared/i18n/locales/es.json';
import type { PorSeguir } from '@shared/navigation/tipos';
import {
  bloquear,
  claveDeDominio,
  clavesDerivadas,
  inicializarCuenta,
  olvidarDispositivo,
} from '@shared/services/keys/servicioClaves';
import { puertoDePrueba } from '@shared/services/notificaciones/__tests__/puertoDePrueba';
import { crearServicioNotificaciones } from '@shared/services/notificaciones/servicioNotificaciones';
import {
  crearServidorEnMemoria,
  type ServidorEnMemoria,
} from '@shared/services/sync/__tests__/servidorEnMemoria';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { llaveDePrueba } from '@shared/testing/llave';
import { renderizar } from '@shared/testing/renderizar';

import type { BorradorApunte } from '../models/apunte';
import type { Renglon } from '../models/renglon';
import { crearRepositorioAgenda } from '../repositories/repositorioAgenda';
import { AgendaContenedor } from '../screens/AgendaContenedor';
import { guardarApunte } from '../use-cases/gestionAgenda';

import { CADA_SEMANA, CITA, TAREA } from './enMemoria';

let mockAjustes = AJUSTES_POR_DEFECTO;
const mockEncender = jest.fn();
let telefono: ReturnType<typeof puertoDePrueba>;
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => ({ data: mockAjustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: mockEncender }),
}));

const { agenda, salida } = es;
const { escribir, detalle, alcance, vistas } = agenda;
/** El del día que se mira dice además cuál es. */
const APUNTAR = /^Apuntar algo/;
const USUARIO = 'usuario-1';
let servidor: ServidorEnMemoria;
let sincronizacion: Sincronizacion;
const alAbrirFuera = jest.fn<undefined, [Renglon]>();
const alRegresar = jest.fn();

beforeEach(async () => {
  // Martes, a las diez de la mañana en Bogotá.
  fingirHoy('2026-12-29T15:00:00.000Z');
  jest.clearAllMocks();
  mockAjustes = AJUSTES_POR_DEFECTO;
  telefono = puertoDePrueba('concedido');
  bloquear();
  await olvidarDispositivo(USUARIO);
  await inicializarCuenta({ usuarioId: USUARIO, llave: llaveDePrueba() });
  useEstadoSesion
    .getState()
    .abrirSesion({ id: USUARIO, correo: 'ana@ejemplo.invalid' }, 'dispositivo-1');
  servidor = crearServidorEnMemoria();
  sincronizacion = crearSincronizacionDePrueba({
    almacen: crearAlmacenEnMemoria(),
    usuarioId: USUARIO,
    remoto: servidor,
    dispositivoId: 'dispositivo-1',
  });
});
afterEach(() => {
  jest.useRealTimers();
});
afterAll(() => useEstadoSesion.getState().cerrarSesion());

const sinIglesia = { misIglesias: async () => [], misMembresias: async () => [] } as never;

/** Siempre la misma: con otra, al volver a pintar empezaría de nuevo. */
const construir = async (): Promise<Sincronizacion> => sincronizacion;

function laAgenda(porSeguir?: PorSeguir) {
  return (
    <ProveedorSincronizacion
      usuarioId={USUARIO}
      dispositivoId="dispositivo-1"
      construir={construir}
    >
      <ProveedorNotificaciones servicio={crearServicioNotificaciones(telefono.puerto)}>
        <AgendaContenedor
          repositorioIglesia={sinIglesia}
          porSeguir={porSeguir}
          alRegresar={alRegresar}
          alAbrirFuera={alAbrirFuera}
        />
      </ProveedorNotificaciones>
    </ProveedorSincronizacion>
  );
}
const montar = (porSeguir?: PorSeguir) => renderizar(laAgenda(porSeguir));

const repositorio = () =>
  crearRepositorioAgenda({
    motor: sincronizacion.motor,
    almacen: sincronizacion.almacen,
    usuarioId: USUARIO,
    claveAgenda: () => claveDeDominio('agenda'),
    claveHash: () => clavesDerivadas().claveHash,
  });
const yaApuntado = (borrador: Partial<BorradorApunte>) =>
  guardarApunte(repositorio(), { ...CITA, ...borrador });

const pulsar = async (nombre: string | RegExp): Promise<void> => {
  const uno = (await screen.findAllByRole('button', { name: nombre })).at(-1)!;
  await act(async () => void fireEvent.press(uno));
};
const verComo = async (vista: keyof typeof vistas): Promise<void> => {
  const pestana = await screen.findByRole('tab', { name: vistas[vista] });
  await act(async () => void fireEvent.press(pestana));
};
const poner = async (campo: string, texto: string): Promise<void> => {
  const caja = await screen.findByLabelText(campo);
  await act(async () => void fireEvent.changeText(caja, texto));
};
const apuntar = async (frase: string): Promise<void> => {
  await pulsar(APUNTAR);
  await poner(escribir.frase, frase);
  await pulsar('Guardar');
  await esperarQueSeVaya(() => screen.queryByLabelText(escribir.frase));
};
const elDia = (cual: string) => screen.findByText(cual);

describe('apuntar', () => {
  it('se escribe como se diría, se ve lo entendido y se guarda en su día', async () => {
    montar();
    expect(await screen.findByText(agenda.vacio.dia.titulo)).toBeTruthy();
    await pulsar(APUNTAR);
    await poner(escribir.frase, 'Café con Marta mañana a las 5');

    expect(screen.getByRole('button', { name: 'Título: Café con Marta' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Día: Miércoles, 30 de diciembre' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Hora: 17:00 – 18:00' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Aviso: 30 minutos antes' })).toBeTruthy();
    await pulsar('Guardar');

    // Se va al día de lo que se acaba de apuntar.
    expect(await elDia('Mañana, 30 de diciembre')).toBeTruthy();
    expect(await screen.findByRole('button', { name: '17:00, Café con Marta' })).toBeTruthy();
    // Está en el teléfono sin haber pasado por la red, y sale cifrado.
    expect(servidor.filas()).toHaveLength(0);
    await sincronizacion.motor.sincronizar();
    expect(servidor.filas()).toHaveLength(1);
    expect(JSON.stringify(servidor.filas())).not.toMatch(/Marta|Café|17:00/);
  });

  it('lo que no se entendió bien se corrige ahí mismo', async () => {
    montar();
    await pulsar(APUNTAR);
    await poner(escribir.frase, 'Ensayo mañana a las 7 de la tarde');
    await pulsar(/^Hora:/);
    await poner(escribir.empieza, '20:15');
    await pulsar('30 minutos');
    await pulsar(/^Día:/);
    await pulsar(/, 31 de diciembre de 2026$/);
    await pulsar(/^Lugar:/);
    await poner(escribir.lugar, 'Salón 2');
    await pulsar('Guardar');

    const renglon = await screen.findByRole('button', { name: '20:15, Ensayo' });
    expect(renglon.props.accessibilityHint).toBe('Cita · 20:15 – 20:45 · Salón 2');
    expect(screen.getByText('Jueves, 31 de diciembre')).toBeTruthy();
  });

  it('sin título o con una hora que no existe se dice, y no se pierde lo escrito', async () => {
    montar();
    await pulsar(APUNTAR);
    await pulsar('Guardar');
    expect(await screen.findByText(agenda.errores.sinTitulo)).toBeTruthy();

    await poner(escribir.frase, 'Café');
    await pulsar(/^Hora:/);
    await poner(escribir.empieza, '25:00');
    await pulsar('Guardar');
    expect(await screen.findByText(agenda.errores.hora)).toBeTruthy();
    expect(screen.getByLabelText(escribir.frase).props.value).toBe('Café');
  });

  it('al salir con algo escrito se pregunta, y lo que se deja no se guarda', async () => {
    montar();
    await pulsar(APUNTAR);
    await poner(escribir.frase, 'Café');
    await pulsar('Cerrar');
    await pulsar(salida.salir);
    expect(await screen.findByText(agenda.vacio.dia.titulo)).toBeTruthy();
    await pulsar(APUNTAR);
    expect((await screen.findByLabelText(escribir.frase)).props.value).toBe('');
  });

  it('desde Tareas se apunta una tarea, sin día, y se queda en Tareas', async () => {
    montar();
    await verComo('tareas');
    expect(await screen.findByText(agenda.vacio.tareas.titulo)).toBeTruthy();
    await apuntar('Reservar el salón');
    expect(await screen.findByText(agenda.tareas.sinDia)).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'Reservar el salón' })).toBeTruthy();
  });

  it('con día, una tarea sigue a la vista en Tareas', async () => {
    montar();
    await verComo('tareas');
    await apuntar('Comprar el pan mañana');
    expect(await screen.findByText(agenda.tareas.masAdelante)).toBeTruthy();
    expect(screen.getByText('Mañana')).toBeTruthy();
  });

  it('y una cita se va a su día, que en Tareas no saldría', async () => {
    montar();
    await verComo('tareas');
    await apuntar('Café con Marta mañana a las 5');
    expect(await elDia('Mañana, 30 de diciembre')).toBeTruthy();
  });

  it('se apunta en el día que se está mirando', async () => {
    montar();
    await pulsar(agenda.semanaSiguiente);
    await pulsar(/^Apuntar algo en este día: Martes, 5 de enero$/);
    await poner(escribir.frase, 'Café');
    expect(screen.getByRole('button', { name: 'Día: Martes, 5 de enero' })).toBeTruthy();
  });
});

describe('mirar', () => {
  it('por semanas salen los días que tienen algo; lo de cada día, solo hoy', async () => {
    await yaApuntado({ titulo: 'Café', fecha: '2026-12-31' });
    await yaApuntado({
      titulo: 'Leer',
      fecha: '2026-12-01',
      repeticion: { ...CADA_SEMANA, cada: 'dia' },
    });
    montar();
    await verComo('semana');
    expect(await screen.findByRole('button', { name: '17:00, Café' })).toBeTruthy();
    expect(screen.getByText('Jueves, 31 de diciembre')).toBeTruthy();
    expect(screen.queryByText('Viernes, 1 de enero')).toBeNull();
    expect(screen.getAllByRole('button', { name: '17:00, Leer' })).toHaveLength(1);
  });

  it('por meses se ve qué días tienen algo, y al tocar uno se abre debajo', async () => {
    await yaApuntado({ titulo: 'Cumpleaños de Rosa', fecha: '2027-01-08', hora: null });
    montar();
    await verComo('mes');
    await pulsar('Mes siguiente');
    await pulsar(/8 de enero de 2027, 1 cosa$/);
    expect(await screen.findByText('Viernes, 8 de enero')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Todo el día, Cumpleaños de Rosa' })).toBeTruthy();
  });

  it('se va de semana en semana y se vuelve a hoy de un toque', async () => {
    montar();
    await pulsar(agenda.semanaSiguiente);
    expect(await elDia('Martes, 5 de enero')).toBeTruthy();
    await pulsar(agenda.irAHoy);
    expect(await elDia('Hoy, 29 de diciembre')).toBeTruthy();
    expect(screen.queryByRole('button', { name: agenda.irAHoy })).toBeNull();
  });

  it('lo que no se puede abrir se dice, y lo demás se ve', async () => {
    await yaApuntado({ titulo: 'Café', fecha: '2026-12-29' });
    const otro = await yaApuntado({ titulo: 'Otro', fecha: '2026-12-29' });
    const roto = await sincronizacion.almacen.obtener('agenda_items', otro.id);
    await sincronizacion.almacen.guardar({
      ...roto!,
      sobre: { ...roto!.sobre, encryptedPayload: 'AAAA' },
    });
    montar();
    expect(await screen.findByRole('button', { name: '17:00, Café' })).toBeTruthy();
    expect(screen.getByText(agenda.ilegibles_one.replace('{{count}}', '1'))).toBeTruthy();
  });
});

/** Lo que no se hace cada día sale del menú. */
const eliminar = async (): Promise<void> => {
  await pulsar(es.comun.masOpciones);
  await pulsar(detalle.borrar);
};

describe('una tarea', () => {
  it('se marca donde está, y se desmarca', async () => {
    await yaApuntado({ ...TAREA, fecha: '2026-12-29' });
    montar();
    const queEste = async (checked: boolean) => {
      const casilla = await screen.findByRole('checkbox', {
        name: 'Reservar el salón',
        checked,
      });
      await act(async () => void fireEvent.press(casilla));
    };
    await queEste(false);
    await queEste(true);
    await queEste(false);
  });

  it('la de otro día se pasa a hoy sin reproches', async () => {
    await yaApuntado({ ...TAREA, fecha: '2026-12-26' });
    montar();
    await verComo('tareas');
    expect(await screen.findByText(agenda.tareas.deAntes)).toBeTruthy();
    await pulsar('Reservar el salón');
    await pulsar(detalle.aHoy);
    expect(await screen.findByText('Martes, 29 de diciembre')).toBeTruthy();
    expect(screen.queryByRole('button', { name: detalle.aHoy })).toBeNull();
    // Y al terminar se marca desde aquí mismo.
    await pulsar(detalle.marcar);
    expect(await screen.findByRole('button', { name: detalle.desmarcar })).toBeTruthy();
  });

  it('dos toques al abrirla la marcan, y no la dejan como estaba', async () => {
    await yaApuntado({ ...TAREA, fecha: '2026-12-29' });
    montar();
    await pulsar('Reservar el salón');
    const { motor } = sincronizacion;
    const guardar = motor.registrarCambioLocal;
    let escribir = (): void => undefined;
    const lento = new Promise<void>((resolver) => (escribir = resolver));
    motor.registrarCambioLocal = async (cambio) => {
      await lento;
      return guardar(cambio);
    };

    await pulsar(detalle.marcar);
    const marcar = screen.getByRole('button', { name: detalle.marcar });
    await waitFor(() => expect(marcar.props.accessibilityState.disabled).toBe(true));
    fireEvent.press(marcar);
    await act(async () => escribir());

    expect(await screen.findByRole('button', { name: detalle.desmarcar })).toBeTruthy();
  });
});

describe('lo que se repite', () => {
  beforeEach(async () => {
    await yaApuntado({
      titulo: 'Reunión',
      fecha: '2026-12-29',
      hora: '19:00',
      horaFin: '20:00',
      repeticion: { ...CADA_SEMANA, dias: [2] },
    });
  });
  const reunion = '19:00, Reunión';
  const DOS_DIAS = { ...CADA_SEMANA, dias: [2, 4] };

  it('se cambia solo un día, y los demás siguen igual', async () => {
    montar();
    await pulsar(reunion);
    expect(await screen.findByText(/· Cada martes$/)).toBeTruthy();
    await pulsar(detalle.editar);
    await pulsar(/^Hora:/);
    await poner(escribir.empieza, '18:00');
    await pulsar('Guardar');
    expect(await screen.findByText(alcance.titulo)).toBeTruthy();
    await pulsar(alcance.soloEste);

    expect(await screen.findByText('18:00 – 19:00')).toBeTruthy();
    await pulsar('Volver');
    expect(await screen.findByRole('button', { name: '18:00, Reunión' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: reunion })).toBeNull();
    await pulsar(agenda.semanaSiguiente);
    expect(await screen.findByRole('button', { name: reunion })).toBeTruthy();
  });

  it('si se cambia cada cuánto no se pregunta: no puede ser cosa de un día', async () => {
    montar();
    await pulsar(reunion);
    await pulsar(detalle.editar);
    await pulsar(/^Se repite:/);
    await pulsar('Cada 2 semanas, martes');
    expect(await screen.findByText(alcance.ayuda)).toBeTruthy();
    await pulsar('Guardar');
    expect(await screen.findByText(/· Cada 2 semanas, martes$/)).toBeTruthy();
    expect(screen.queryByText(alcance.titulo)).toBeNull();
    // Nadie más lo ha tocado: no hay nada que decidir.
    expect(await sincronizacion.motor.conflictosPendientes()).toEqual([]);
  });

  describe('si llega un cambio de otro teléfono con el formulario abierto', () => {
    /** Se abre la de la semana que viene y se cambia la hora. */
    async function conLaHoraCambiada(): Promise<string> {
      const [{ id } = { id: '' }] = (await repositorio().leer()).apuntes;
      montar();
      await pulsar(agenda.semanaSiguiente);
      await pulsar(reunion);
      await pulsar(detalle.editar);
      await pulsar(/^Hora:/);
      await poner(escribir.empieza, '18:00');
      return id;
    }
    const llega = async (id: string, cambio: Partial<BorradorApunte>): Promise<void> => {
      const antes = (await repositorio().obtener(id))!;
      await guardarApunte(repositorio(), { ...antes, ...cambio });
    };
    const guardarPara = async (cuantas: string): Promise<void> => {
      await pulsar('Guardar');
      await pulsar(cuantas);
    };
    const lasDemas = async (id: string) =>
      (await repositorio().leer()).apuntes.filter((uno) => uno.id !== id);

    it.each([
      ['solo a esa', alcance.soloEste],
      ['a las que vienen', alcance.siguientes],
    ])('en otra cosa, se queda también al cambiar %s', async (_, cuantas) => {
      const id = await conLaHoraCambiada();
      await llega(id, { lugar: 'Salón B' });
      await guardarPara(cuantas);
      expect(await screen.findByText(/^18:00 – 19:00/)).toBeTruthy();
      expect(await lasDemas(id)).toMatchObject([
        { fecha: '2027-01-05', hora: '18:00', lugar: 'Salón B' },
      ]);
    });

    it('en lo mismo, no se guarda: se dice, y se decide', async () => {
      const id = await conLaHoraCambiada();
      await llega(id, { hora: '20:00', horaFin: '21:00', repeticion: DOS_DIAS });
      await guardarPara(alcance.siguientes);
      expect(await screen.findByText(es.borradores.cambiado)).toBeTruthy();
      expect(screen.queryByText(alcance.titulo)).toBeNull();
      expect(await lasDemas(id)).toEqual([]);

      // Lo que cambió allí, además de lo que choca, no es algo que se haya cambiado aquí.
      await guardarPara(alcance.siguientes);
      expect(await screen.findByText(/^18:00 – 19:00/)).toBeTruthy();
      expect(await lasDemas(id)).toMatchObject([{ hora: '18:00', repeticion: DOS_DIAS }]);
    });

    describe('y aquí se pasa de día solo esa', () => {
      const HASTA_JUNIO = { ...CADA_SEMANA, dias: [2], hasta: '2027-06-29' };
      async function pasadaAlMiercoles(): Promise<string> {
        const [{ id } = { id: '' }] = (await repositorio().leer()).apuntes;
        montar();
        await pulsar(agenda.semanaSiguiente);
        await pulsar(reunion);
        await pulsar(detalle.editar);
        await pulsar(/^Día:/);
        await pulsar(/, 6 de enero de 2027$/);
        return id;
      }

      it.each([
        ['cuándo acaba', HASTA_JUNIO],
        ['qué días cae', DOS_DIAS],
      ])('si allí cambió %s, no choca y se queda', async (_, repeticion) => {
        const id = await pasadaAlMiercoles();
        await llega(id, { repeticion });
        await guardarPara(alcance.soloEste);
        expect(await screen.findByText('Miércoles, 6 de enero')).toBeTruthy();
        expect(screen.queryByText(es.borradores.cambiado)).toBeNull();
        expect(await lasDemas(id)).toMatchObject([{ fecha: '2027-01-06', repeticion: null }]);
        expect(await repositorio().obtener(id)).toMatchObject({
          repeticion,
          saltadas: ['2027-01-05'],
        });
      });

      it('si choca otra cosa, se avisa y se vuelve a preguntar a cuántas', async () => {
        const id = await pasadaAlMiercoles();
        await pulsar(/^Hora:/);
        await poner(escribir.empieza, '18:00');
        await llega(id, { hora: '20:00', horaFin: '21:00', repeticion: HASTA_JUNIO });
        await guardarPara(alcance.soloEste);
        expect(await screen.findByText(es.borradores.cambiado)).toBeTruthy();
        expect(await lasDemas(id)).toEqual([]);
        await pulsar('Guardar');
        expect(await screen.findByText(alcance.titulo)).toBeTruthy();
        // Para las que vienen sí cuenta lo que cambió allí, y se dice antes de quitarlo.
        await pulsar(alcance.siguientes);
        expect(await screen.findByText(es.borradores.cambiado)).toBeTruthy();
        expect(await lasDemas(id)).toEqual([]);
      });
    });

    it('desde la primera vez son todas, y se pregunta como siempre', async () => {
      const [{ id } = { id: '' }] = (await repositorio().leer()).apuntes;
      montar();
      await pulsar(reunion);
      await pulsar(detalle.editar);
      await pulsar(/^Hora:/);
      await poner(escribir.empieza, '18:00');
      await llega(id, { lugar: 'Salón B' });
      await guardarPara(alcance.siguientes);
      expect(await screen.findByText(/^18:00 – 19:00/)).toBeTruthy();
      expect(await sincronizacion.motor.conflictosPendientes()).toHaveLength(1);
    });
  });

  it('lo del día 31 cambiado en febrero se vuelve a ver en febrero', async () => {
    fingirHoy('2027-02-28T15:00:00.000Z');
    await yaApuntado({
      titulo: 'Cierre',
      fecha: '2027-01-31',
      hora: '10:00',
      horaFin: null,
      repeticion: { ...CADA_SEMANA, cada: 'mes', dias: [] },
    });
    montar();
    await pulsar('10:00, Cierre');
    await pulsar(detalle.editar);
    await pulsar(/^Hora:/);
    await poner(escribir.empieza, '11:00');
    await pulsar('Guardar');
    await pulsar(alcance.siguientes);

    expect(await screen.findByText(/^11:00 · /)).toBeTruthy();
    expect(screen.getByText('Domingo, 28 de febrero')).toBeTruthy();
  });

  it('al borrar se pregunta cuántas, y se puede uno arrepentir', async () => {
    montar();
    await pulsar(reunion);
    await eliminar();
    await screen.findByText(detalle.preguntaSerie);
    await pulsar('Cerrar');
    await esperarQueSeVaya(() => screen.queryByText(detalle.preguntaSerie));
    await eliminar();
    await pulsar(alcance.soloEste);

    expect(await screen.findByText(agenda.vacio.dia.titulo)).toBeTruthy();
    await pulsar(agenda.semanaSiguiente);
    await pulsar(reunion);
    await eliminar();
    await pulsar(alcance.siguientes);
    expect(await screen.findByText(agenda.vacio.dia.titulo)).toBeTruthy();
  });

  describe('al borrar unos días, se dice qué pasa y se puede deshacer', () => {
    const { deshacer } = agenda.quitado;
    const loQuitado = (cual: keyof typeof agenda.quitado, dia = ''): string =>
      agenda.quitado[cual].replace('{{titulo}}', 'Reunión').replace('{{dia}}', dia);

    it('solo este día: vuelve a estar, y el aviso se va', async () => {
      montar();
      await pulsar(agenda.semanaSiguiente);
      await pulsar(reunion);
      await eliminar();
      expect(await screen.findByText(`${alcance.ayuda} ${alcance.alBorrar}`)).toBeTruthy();
      await pulsar(alcance.soloEste);

      expect(await screen.findByText(loQuitado('soloEste', 'martes, 5 de enero'))).toBeTruthy();
      expect(screen.queryByRole('button', { name: reunion })).toBeNull();
      await pulsar(deshacer);
      expect(await screen.findByRole('button', { name: reunion })).toBeTruthy();
      expect(screen.queryByRole('button', { name: deshacer })).toBeNull();
    });

    it('este y los siguientes: vuelven todos', async () => {
      montar();
      await pulsar(agenda.semanaSiguiente);
      await pulsar(reunion);
      await eliminar();
      await pulsar(alcance.siguientes);
      expect(await screen.findByText(loQuitado('siguientes', 'martes, 5 de enero'))).toBeTruthy();
      await pulsar(deshacer);
      await pulsar(agenda.semanaSiguiente);
      expect(await screen.findByRole('button', { name: reunion })).toBeTruthy();
    });

    it('todos, desde el primero: se dice que está en la papelera, y también vuelve', async () => {
      montar();
      await pulsar(reunion);
      await eliminar();
      expect(await screen.findByText(`${alcance.ayuda} ${alcance.alBorrarTodas}`)).toBeTruthy();
      await pulsar(alcance.siguientes);
      expect(await screen.findByText(loQuitado('entera'))).toBeTruthy();
      expect((await repositorio().leer()).apuntes).toEqual([]);
      await pulsar(deshacer);
      expect(await screen.findByRole('button', { name: reunion })).toBeTruthy();
    });

    it('al pasar a otra cosa, el aviso se va', async () => {
      montar();
      await pulsar(reunion);
      await eliminar();
      await pulsar(alcance.soloEste);
      expect(await screen.findByRole('button', { name: deshacer })).toBeTruthy();
      await pulsar(APUNTAR);
      await pulsar('Cerrar');
      expect(await screen.findByText(agenda.vacio.dia.titulo)).toBeTruthy();
      expect(screen.queryByRole('button', { name: deshacer })).toBeNull();
    });

    it('si se llegó desde otro sitio, se queda en ese día de la agenda', async () => {
      const [{ id } = { id: '' }] = (await repositorio().leer()).apuntes;
      fingirHoy('2026-12-30T15:00:00.000Z');
      montar({ clave: id, regresar: true });
      expect(await screen.findByText('Martes, 5 de enero')).toBeTruthy();
      await eliminar();
      await pulsar(alcance.soloEste);
      await pulsar(deshacer);
      expect(await screen.findByRole('button', { name: reunion })).toBeTruthy();
      expect(alRegresar).not.toHaveBeenCalled();
    });

    it('si no se puede deshacer se dice, y se puede volver a intentar', async () => {
      const [{ id } = { id: '' }] = (await repositorio().leer()).apuntes;
      montar();
      await pulsar(reunion);
      await eliminar();
      await pulsar(alcance.soloEste);
      await screen.findByRole('button', { name: deshacer });
      // La borraron del todo en otro teléfono.
      await repositorio().eliminar(id);
      await pulsar(deshacer);
      expect(await screen.findByText(detalle.noExiste)).toBeTruthy();
      expect(screen.getByRole('button', { name: deshacer })).toBeTruthy();
    });
  });

  describe('desde un día que ya pasó', () => {
    /** Pasadas tres semanas: hubo los días 29, 5 y 12, y el próximo es el 19. */
    const enLaDel5 = async (): Promise<void> => {
      fingirHoy('2027-01-14T15:00:00.000Z');
      montar();
      await pulsar(agenda.semanaAnterior);
      await pulsar(/^Martes, 5 de enero/);
      await pulsar(reunion);
    };
    const cuando = async () =>
      (await repositorio().leer()).apuntes.map(({ hora, saltadas, repeticion }) => [
        hora,
        saltadas,
        repeticion?.hasta,
      ]);

    it('al cambiar se dice que es ese y los de hoy en adelante, y así es', async () => {
      await enLaDel5();
      await pulsar(detalle.editar);
      await pulsar(/^Hora:/);
      await poner(escribir.empieza, '18:00');
      await pulsar('Guardar');
      expect(await screen.findByText(alcance.ayudaPasado)).toBeTruthy();
      expect(screen.queryByRole('button', { name: alcance.siguientes })).toBeNull();
      await pulsar(alcance.siguientesPasado);
      expect(await screen.findByText(/^18:00 – 19:00/)).toBeTruthy();
      expect(await cuando()).toEqual([
        ['19:00', ['2027-01-05'], '2027-01-13'],
        ['18:00', ['2027-01-12'], null],
      ]);
    });

    it('también si lo que cambia es cada cuánto, que no se pregunta', async () => {
      await enLaDel5();
      await pulsar(detalle.editar);
      await pulsar(/^Se repite:/);
      await pulsar('Cada 2 semanas, martes');
      expect(await screen.findByText(alcance.ayudaPasado)).toBeTruthy();
    });

    it('al borrar, igual; y se puede deshacer', async () => {
      await enLaDel5();
      const antes = await cuando();
      await eliminar();
      expect(await screen.findByText(`${alcance.ayudaPasado} ${alcance.alBorrar}`)).toBeTruthy();
      await pulsar(alcance.siguientesPasado);
      expect(
        await screen.findByText(/«Reunión» ya no está el martes, 5 de enero, ni/),
      ).toBeTruthy();
      expect(await cuando()).toEqual([['19:00', ['2027-01-05'], '2027-01-13']]);
      await pulsar(agenda.quitado.deshacer);
      expect(await screen.findByRole('button', { name: reunion })).toBeTruthy();
      expect(await cuando()).toEqual(antes);
    });
  });
});

it('una cita suelta va a la papelera sin preguntar: de ahí se recupera', async () => {
  const { id } = await yaApuntado({ titulo: 'Café', fecha: '2026-12-29' });
  montar();
  await pulsar('17:00, Café');
  await eliminar();
  expect(await screen.findByText(agenda.vacio.dia.titulo)).toBeTruthy();
  expect((await sincronizacion.almacen.obtener('agenda_items', id))?.eliminadoEn).not.toBeNull();
});

describe('al llegar desde otro sitio', () => {
  it('se abre lo pedido, y al cerrarlo se regresa', async () => {
    const { id } = await yaApuntado({ titulo: 'Café', fecha: '2027-01-08', lugar: 'Plaza' });
    montar({ clave: id, regresar: true });
    expect(await screen.findByText('Plaza')).toBeTruthy();
    await pulsar('Volver');
    await waitFor(() => expect(alRegresar).toHaveBeenCalledTimes(1));
  });

  it('de lo que se repite se abre la próxima vez', async () => {
    const { id } = await yaApuntado({
      fecha: '2026-12-01',
      repeticion: { ...CADA_SEMANA, dias: [2, 5] },
    });
    montar({ clave: id });
    expect(await screen.findByText('Martes, 29 de diciembre')).toBeTruthy();
  });

  it('si ya no está, se dice', async () => {
    montar({ clave: '00000000-0000-4000-8000-000000000000' });
    expect(await screen.findByText(detalle.noExiste)).toBeTruthy();
    await pulsar('Volver');
    expect(await screen.findByText(agenda.vacio.dia.titulo)).toBeTruthy();
  });

  it('para apuntar algo nuevo, se abre ya el formulario', async () => {
    montar({ clave: 'nuevo', regresar: true });
    expect(await screen.findByLabelText(escribir.frase)).toBeTruthy();
    await pulsar('Cerrar');
    await waitFor(() => expect(alRegresar).toHaveBeenCalledTimes(1));
  });

  it('lo que se toca con otra a medio escribir se abre al acabar con ella', async () => {
    const { id } = await yaApuntado({ titulo: 'Café', fecha: '2026-12-29' });
    const vista = montar();
    await pulsar(APUNTAR);
    await poner(escribir.frase, 'Llamar a Marta');

    vista.rerender(laAgenda({ clave: id, dia: '2026-12-29' }));
    expect(screen.getByLabelText(escribir.frase).props.value).toBe('Llamar a Marta');
    await pulsar('Guardar');

    expect(await screen.findByRole('header', { name: 'Café' })).toBeTruthy();
  });

  describe('con otro día elegido en la agenda', () => {
    async function mirandoEl5(nuevo: PorSeguir): Promise<void> {
      const vista = montar();
      await pulsar(agenda.semanaSiguiente);
      expect(await elDia('Martes, 5 de enero')).toBeTruthy();
      vista.rerender(laAgenda(nuevo));
      expect(await screen.findByLabelText(escribir.frase)).toBeTruthy();
    }

    it('lo nuevo pedido desde fuera es para hoy', async () => {
      await mirandoEl5({ clave: 'nuevo', regresar: true });
      expect(screen.getByRole('button', { name: 'Día: Martes, 29 de diciembre' })).toBeTruthy();
    });

    it('con el «+» de la barra y la agenda delante, para el día que se mira', async () => {
      await mirandoEl5({ clave: 'nuevo' });
      expect(screen.getByRole('button', { name: 'Día: Martes, 5 de enero' })).toBeTruthy();
    });

    it('aunque en la agenda se estuvieran viendo las tareas, desde fuera es una cita', async () => {
      const vista = montar();
      await verComo('tareas');
      vista.rerender(laAgenda({ clave: 'nuevo', regresar: true }));
      expect(
        await screen.findByRole('button', { name: 'Día: Martes, 29 de diciembre' }),
      ).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Hora: Todo el día' })).toBeTruthy();
    });
  });
});

it('la hora es la primera cosa que se lee de cada renglón', async () => {
  await yaApuntado({ titulo: 'Café', fecha: '2026-12-29' });
  montar();
  const renglon = await screen.findByRole('button', { name: '17:00, Café' });
  expect(within(renglon).getByText('17:00')).toBeTruthy();
});

describe('si el aviso va a sonar, se sabe antes de guardar', () => {
  const { situacion } = es.recordatorio;
  const escribirUna = async (frase: string): Promise<void> => {
    montar();
    await pulsar(APUNTAR);
    await poner(escribir.frase, frase);
  };

  it('si todo está bien no se dice nada', async () => {
    await escribirUna('Café con Marta mañana a las 5');
    expect(screen.getByRole('button', { name: /^Aviso: 30 minutos antes/ })).toBeTruthy();
    for (const una of Object.values(situacion)) expect(screen.queryByText(una)).toBeNull();
  });

  it('con los avisos apagados se encienden ahí mismo', async () => {
    mockAjustes = { ...AJUSTES_POR_DEFECTO, notificaciones: false };
    await escribirUna('Café con Marta mañana a las 5');
    expect(screen.getByText(situacion.apagados)).toBeTruthy();
    await pulsar(es.recordatorio.encender);
    expect(mockEncender).toHaveBeenCalledWith({ notificaciones: true });
  });

  it('sin hora no hay aviso, y no se molesta con ello', async () => {
    mockAjustes = { ...AJUSTES_POR_DEFECTO, notificaciones: false };
    await escribirUna('Retiro mañana');
    expect(screen.queryByText(situacion.apagados)).toBeNull();
  });

  it('se dice si ya es tarde para ese aviso o si cae en las horas de silencio', async () => {
    await escribirUna('Café con Rosa hoy a las 10:15');
    // Se propone uno que llega, y si se quiere otro se dice que ese ya no.
    expect(screen.queryByText(situacion.pasado)).toBeNull();
    await pulsar('Aviso: 10 minutos antes');
    await pulsar('30 minutos antes');
    expect(screen.getByText(situacion.pasado)).toBeTruthy();
    await poner(escribir.frase, 'Café con Rosa hoy a las 23:00');
    expect(screen.getByText(/horas sin avisos van de 22:00 a 07:00/)).toBeTruthy();
  });

  it('el permiso se pide al guardar la primera, después de explicarlo', async () => {
    telefono = puertoDePrueba('sinDecidir');
    await escribirUna('Café con Marta mañana a las 5');
    expect(await screen.findByText(situacion.porPedir)).toBeTruthy();
    expect(telefono.telefono.preguntas).toBe(0);
    await pulsar('Guardar');
    await esperarQueSeVaya(() => screen.queryByLabelText(escribir.frase));
    expect(telefono.telefono.preguntas).toBe(1);
  });

  it('mientras se contesta al permiso no se puede guardar otra vez', async () => {
    telefono = puertoDePrueba('sinDecidir');
    let contestar = (): void => undefined;
    telefono.telefono.pensando = new Promise((resolver) => (contestar = resolver));
    await escribirUna('Café con Marta mañana a las 5');
    await pulsar('Guardar');
    await waitFor(() => expect(telefono.telefono.preguntas).toBe(1));
    const guardando = screen.getByRole('button', { name: es.comun.guardando });
    expect(guardando.props.accessibilityState.disabled).toBe(true);
    fireEvent.press(guardando);

    await act(async () => contestar());
    await esperarQueSeVaya(() => screen.queryByLabelText(escribir.frase));
    expect(await sincronizacion.almacen.listar('agenda_items')).toHaveLength(1);
  });
});

describe('lo que toca leer de un plan', () => {
  const planes = () =>
    crearRepositorioSeguimiento({
      motor: sincronizacion.motor,
      almacen: sincronizacion.almacen,
      usuarioId: USUARIO,
      clavePlanes: () => claveDeDominio('planes'),
      claveHash: () => clavesDerivadas().claveHash,
    });

  it('se ve en el día, se marca ahí y se abre donde se lee', async () => {
    const { id } = await planes().crearPropio(planPropioDePrueba({ empieza: '2026-12-29' }));
    montar();
    const casilla = () => screen.findByRole('checkbox', { name: /Rut 1/ });
    expect((await casilla()).props.accessibilityState).toMatchObject({ checked: false });
    expect(screen.getByText(/Rut y Judas, sin prisa/)).toBeOnTheScreen();

    await act(async () => void fireEvent.press(await casilla()));
    await waitFor(async () =>
      expect((await casilla()).props.accessibilityState).toMatchObject({ checked: true }),
    );
    // Lo leído hoy sigue ahí, y el plan ya va por la siguiente.
    expect(await planes().obtener(id)).toMatchObject({ diaActual: 2 });

    // Y si fue sin querer, se deshace del mismo modo.
    await act(async () => void fireEvent.press(await casilla()));
    await waitFor(async () =>
      expect((await casilla()).props.accessibilityState).toMatchObject({ checked: false }),
    );
    expect(await planes().obtener(id)).toMatchObject({ diaActual: 1 });

    await pulsar(/Rut 1/);
    expect(alAbrirFuera).toHaveBeenCalledWith(
      expect.objectContaining({ de: 'lectura', id: `${id}:1` }),
    );
  });
});

describe('los pasos de una predicación', () => {
  const predicaciones = () =>
    crearRepositorioPredicaciones({
      motor: sincronizacion.motor,
      almacen: sincronizacion.almacen,
      usuarioId: USUARIO,
      clave: () => claveDeDominio('agenda'),
      claveHash: () => clavesDerivadas().claveHash,
    });
  const conUnPasoHoy = () =>
    predicaciones().guardar({
      contenido: {
        titulo: 'El sembrador',
        clase: 'predicacion',
        fecha: '2027-01-10',
        hora: null,
        lugar: '',
        pasajes: [],
        idea: '',
        bosquejo: '',
        aviso: null,
        ...tallerVacio(),
        pasos: [{ id: 'repasar', texto: 'Repasarlo en voz alta', hecho: false }],
        diasDePasos: [{ id: 'repasar', dia: '2026-12-29' }],
      },
    });

  it('se ven en su día, se marcan ahí y se abre lo que se prepara', async () => {
    const { id } = await conUnPasoHoy();
    montar();
    const renglon = await screen.findByRole('button', { name: 'Repasarlo en voz alta' });
    expect(renglon.props.accessibilityHint).toBe(`${agenda.origen.paso} · El sembrador`);

    const casilla = (checked: boolean) =>
      screen.findByRole('checkbox', { name: 'Repasarlo en voz alta', checked });
    const marcar = async (antes: boolean) => {
      const una = await casilla(antes);
      await act(async () => void fireEvent.press(una));
      await casilla(!antes);
    };
    await marcar(false);
    expect((await predicaciones().obtener(id))?.pasos[0]?.hecho).toBe(true);
    await marcar(true);
    expect((await predicaciones().obtener(id))?.pasos[0]?.hecho).toBe(false);

    await pulsar('Repasarlo en voz alta');
    expect(alAbrirFuera).toHaveBeenCalledWith(
      expect.objectContaining({ de: 'paso', id: claveDePaso(id, 'repasar') }),
    );
  });

  it('están también entre las tareas', async () => {
    await conUnPasoHoy();
    montar();
    await verComo('tareas');
    expect(
      await screen.findByRole('checkbox', { name: 'Repasarlo en voz alta', checked: false }),
    ).toBeTruthy();
  });
});

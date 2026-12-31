// Llevar el camino de alguien, tocando lo que tocaría quien acompaña y con el cifrado de verdad.
import { act, screen, waitFor } from '@testing-library/react-native';
import { setStringAsync } from 'expo-clipboard';
import { Share } from 'react-native';

import es from '@shared/i18n/locales/es.json';
import { useEstadoSesion } from '@shared/state/estadoSesion';

import type { ContenidoProceso } from '../../models/registros';
import { reunirAcompanamientos } from '../../use-cases/reunir';
import {
  boton,
  cambiarInterruptor,
  dicho,
  escribirEn,
  prepararDeDos,
  pulsar,
  type DeDos,
} from '../deDosMontado';
import { MARTA } from '../dosPersonas';
import { objetivoDe, procesoDe } from '../registrosDeEjemplo';
import { abrir, alLeer, enLaFicha } from './fichaDePrueba';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  usePerfil: () => ({ data: { nombre: 'Elisa' } }),
  useAjustes: () => ({ data: undefined }),
  useCopiaEnLaNube: () => ({ encendida: false, soloConWifi: false }),
}));
jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  ...jest.requireActual<object>('@shared/services/auth/servicioAutenticacion'),
  tokenAcceso: async (usuarioId: string) => usuarioId,
}));

const { proceso: textos, etapas, estados, avances, cierres } = es.acompanamiento;
const { empezar, etapa, objetivo, temas, avance, cierre, terminado, palabras } = textos;
const { comun } = es;
const conNombre = { nombre: 'Marta' };
/** «(opcional)» se lee con el nombre del campo. */
const campo = (nombre: string): RegExp =>
  new RegExp(`^${dicho(nombre, conNombre).replace(/[?¿().]/g, '\\$&')}`);

let deDos: DeDos;
beforeEach(async () => {
  deDos = await prepararDeDos();
  alLeer.mockClear();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});
afterAll(() => useEstadoSesion.getState().cerrarSesion());

const lo = async () => reunirAcompanamientos(await deDos.leer()).de(MARTA);
const enMarcha = async () => {
  const { proceso } = await lo();
  if (proceso === null) throw new Error('No hay ninguno en marcha');
  return proceso;
};
const poner = (mas: Partial<ContenidoProceso> = {}) => deDos.guardar(procesoDe(MARTA, mas));
const elegir = (nombre: string) => pulsar(nombre, 'radio');

describe('empezar', () => {
  it('con hoy ya puesto basta un toque, y no hay que decir etapa', async () => {
    abrir(deDos, { que: 'empezar' });
    await pulsar(empezar.boton);
    await enLaFicha();
    expect(await enMarcha()).toMatchObject({
      inicio: '2026-12-29',
      puntoDePartida: '',
      cierre: null,
    });
  });

  it('se corrige después sin empezar otro', async () => {
    await poner({ puntoDePartida: 'Llegó con un amigo' });
    abrir(deDos, { que: 'empezar' });
    await screen.findByDisplayValue('Llegó con un amigo');
    await escribirEn(campo(empezar.partida), 'Llegó con su hermana');
    await pulsar(comun.guardar);
    await enLaFicha();
    expect((await enMarcha()).puntoDePartida).toBe('Llegó con su hermana');
    expect((await deDos.leer()).filter(({ clase }) => clase === 'proceso')).toHaveLength(1);
  });
});

describe('su etapa', () => {
  const { integracion, fundamentos } = etapas;
  const enIntegracion = () => poner({ pasos: [{ etapa: 'integracion', dia: '2026-11-01' }] });

  it('se mira otra sin cambiar por dónde va', async () => {
    await enIntegracion();
    abrir(deDos, { que: 'etapa' });
    await screen.findByText(integracion.queEs);
    expect(screen.queryByText(fundamentos.queEs)).toBeNull();
    await pulsar(fundamentos.nombre);
    expect(screen.getByText(fundamentos.queEs)).toBeTruthy();
    expect((await enMarcha()).pasos).toHaveLength(1);
  });

  it('se cambia con una nota, que queda entre los avances de ese día', async () => {
    await enIntegracion();
    abrir(deDos, { que: 'etapa' });
    await pulsar(fundamentos.nombre);
    await pulsar(etapa.irAqui);
    await escribirEn(campo(etapa.cambiar.nota), 'Ya tiene su grupo');
    await pulsar(comun.guardar);
    await screen.findByRole('button', { name: `${fundamentos.nombre}. ${etapa.ahora}` });
    expect((await enMarcha()).pasos.map((paso) => paso.etapa)).toEqual([
      'integracion',
      'fundamentos',
    ]);
    expect((await lo()).avances).toMatchObject([
      { texto: 'Ya tiene su grupo', que: 'paso', dia: '2026-12-29' },
    ]);
  });

  it('y se puede dejar sin decir ninguna', async () => {
    await enIntegracion();
    abrir(deDos, { que: 'etapa' });
    await pulsar(etapa.ninguna);
    await pulsar(comun.guardar);
    await screen.findByText(etapa.sinDecir);
    expect((await enMarcha()).pasos.at(-1)?.etapa).toBeNull();
    expect(boton(etapa.ninguna)).toBeNull();
  });

  it('no puntúa a nadie: ni números, ni porcentajes, ni barras', async () => {
    await enIntegracion();
    abrir(deDos, { que: 'etapa' });
    await screen.findByText(integracion.queEs);
    expect(screen.queryAllByRole('progressbar')).toEqual([]);
    expect(screen.queryByText(/%|\d+ (de|\/) \d+|complet/i)).toBeNull();
  });

  it('una idea se añade a los temas de un toque, y una lectura se abre en la Biblia', async () => {
    await enIntegracion();
    abrir(deDos, { que: 'etapa' });
    const idea = integracion.temas.comunidad;
    await pulsar(dicho(etapa.anadir, { tema: idea }));
    await waitFor(async () =>
      expect((await enMarcha()).temas).toMatchObject([{ texto: idea, hasta: null }]),
    );
    await pulsar(/^Hechos 2:42/);
    expect(alLeer).toHaveBeenCalledWith(expect.objectContaining({ capitulo: 2 }));
  });

  it('de una idea se escribe un objetivo, y al guardarlo se vuelve al camino', async () => {
    await enIntegracion();
    abrir(deDos, { que: 'etapa' });
    const idea = integracion.objetivos.grupo;
    await pulsar(idea);
    await screen.findByDisplayValue(idea);
    await pulsar(comun.guardar);
    await screen.findByText(integracion.queEs);
    expect((await enMarcha()).objetivos).toMatchObject([
      { texto: idea, estado: 'propuesto', acordadoEl: null },
    ]);
  });
});

describe('un objetivo', () => {
  it('se acuerda, se apunta cómo va y se logra', async () => {
    await poner();
    const nuevo = abrir(deDos, { que: 'objetivo', id: null });
    await escribirEn(objetivo.texto, 'Orar con su familia');
    await pulsar(`${objetivo.revisar.titulo}: ${objetivo.revisar.mes}`);
    await elegir(objetivo.como.acordado);
    await pulsar(comun.guardar);
    await enLaFicha();
    nuevo.unmount();

    const [suyo] = (await enMarcha()).objetivos;
    expect(suyo).toMatchObject({ estado: 'acordado', revisar: '2027-01-26' });
    const id = suyo?.id ?? '';
    abrir(deDos, { que: 'objetivo', id });
    await pulsar(objetivo.apuntarNombre);
    await escribirEn(avance.texto, 'Ya son tres noches');
    await pulsar(comun.guardar);
    // De vuelta en el objetivo, con lo que se apuntó.
    await screen.findByText('Ya son tres noches');
    expect((await lo()).avances).toMatchObject([{ objetivoId: id }]);

    await pulsar(objetivo.decir.logrado);
    await screen.findByText(objetivo.situacion.logrado);
    expect((await enMarcha()).objetivos).toMatchObject([
      { estado: 'logrado', logradoEl: '2026-12-29' },
    ]);
  });

  it('dejarlo no lo borra, y se puede retomar', async () => {
    const uno = objetivoDe();
    await poner({ objetivos: [uno] });
    abrir(deDos, { que: 'objetivo', id: uno.id });
    await pulsar(objetivo.decir.dejamos);
    await screen.findByText(estados.dejado);
    await pulsar(objetivo.decir.retomar);
    await screen.findByText(estados.acordado);
    expect((await enMarcha()).objetivos).toMatchObject([{ estado: 'acordado' }]);
  });

  it('cuando llega el día de mirarlo se dice, y se puede dejar para más adelante', async () => {
    const uno = objetivoDe({ revisar: '2026-12-29' });
    await poner({ objetivos: [uno] });
    abrir(deDos, { que: 'objetivo', id: uno.id });
    await screen.findByText(objetivo.miradlo);
    await pulsar(objetivo.masAdelante);
    await waitFor(() => expect(screen.queryByText(objetivo.miradlo)).toBeNull());
    expect((await enMarcha()).objetivos[0]?.revisar).toBe('2027-01-26');
  });

  it('se quita preguntando antes, y lo apuntado de él se queda', async () => {
    const uno = objetivoDe();
    await poner({ objetivos: [uno] });
    await deDos.registros.guardar({
      contenido: {
        clase: 'avance',
        personaId: MARTA,
        dia: '2026-12-20',
        texto: 'Le costó',
        que: 'dificil',
        objetivoId: uno.id,
      },
      marca: null,
    });
    abrir(deDos, { que: 'objetivo', id: uno.id });
    await pulsar(objetivo.quitar);
    expect((await enMarcha()).objetivos).toHaveLength(1);
    await pulsar(objetivo.quitarConfirmar);
    await enLaFicha();
    expect((await enMarcha()).objetivos).toEqual([]);
    expect((await lo()).avances).toHaveLength(1);
  });

  it('si no cabe otro, se dice y no se pierde lo escrito', async () => {
    await poner({ objetivos: Array.from({ length: 40 }, () => objetivoDe({ estado: 'dejado' })) });
    abrir(deDos, { que: 'objetivo', id: null });
    await escribirEn(objetivo.texto, 'Uno más');
    await pulsar(comun.guardar);
    await screen.findByText(es.acompanamiento.errores.noCabe);
    expect(screen.getByDisplayValue('Uno más')).toBeTruthy();
  });
});

describe('sus temas', () => {
  it('se escribe uno, se da por hablado, se vuelve a él y se quita', async () => {
    await poner();
    abrir(deDos, { que: 'temas' });
    await screen.findByText(temas.ninguno);
    await escribirEn(temas.campo, 'Su hermano');
    await pulsar(temas.anadir);
    await pulsar('Su hermano', 'checkbox');
    await screen.findByText(temas.hablados);
    expect((await enMarcha()).temas).toMatchObject([{ hasta: '2026-12-29' }]);
    await pulsar('Su hermano', 'checkbox');
    await waitFor(() => expect(screen.queryByText(temas.hablados)).toBeNull());
    expect((await enMarcha()).temas).toMatchObject([{ hasta: null }]);
    await pulsar(/^Su hermano/);
    await pulsar(temas.quitar);
    await screen.findByText(temas.ninguno);
    expect((await enMarcha()).temas).toEqual([]);
  });
});

describe('un avance', () => {
  it('algo difícil lleva a la guía, y dice que solo lo lee quien lo escribe', async () => {
    await poner();
    abrir(deDos, { que: 'avance', id: null });
    await screen.findByText(dicho(avance.soloTuyo, conNombre));
    expect(boton(avance.guia)).toBeNull();
    await pulsar(`${avance.que}: ${avances.dificil}`);
    await pulsar(avance.guia);
    await screen.findByText(es.acompanamiento.guia.peligro.titulo);
  });

  it('se corrige y se elimina: va a la papelera', async () => {
    const { id } = await deDos.registros.guardar({
      contenido: {
        clase: 'avance',
        personaId: MARTA,
        dia: '2026-12-20',
        texto: 'Oró en voz alta',
        que: 'paso',
        objetivoId: '',
      },
      marca: null,
    });
    const abierto = abrir(deDos, { que: 'avance', id });
    await screen.findByDisplayValue('Oró en voz alta');
    await escribirEn(avance.texto, 'Oró en voz alta con el grupo');
    await pulsar(comun.guardar);
    await enLaFicha();
    expect((await lo()).avances).toMatchObject([
      { id, texto: 'Oró en voz alta con el grupo', dia: '2026-12-20' },
    ]);
    abierto.unmount();
    abrir(deDos, { que: 'avance', id });
    await pulsar(avance.eliminar);
    await pulsar(avance.eliminarConfirmar);
    await enLaFicha();
    expect((await lo()).avances).toEqual([]);
  });
});

describe('terminar', () => {
  it('pide el motivo, y lo demás es opcional', async () => {
    await poner();
    abrir(deDos, { que: 'cierre' });
    await pulsar(cierre.boton);
    await screen.findByText(cierre.faltaMotivo);
    await elegir(cierres.seMudo);
    await pulsar(cierre.boton);
    await enLaFicha();
    expect((await lo()).terminados).toMatchObject([
      { cierre: { motivo: 'seMudo', dia: '2026-12-29', balance: '', palabras: '' } },
    ]);
  });

  it('se dice en qué queda lo abierto, se relee, y reabierto no se pierde lo escrito', async () => {
    const uno = objetivoDe({ texto: 'Orar con su familia' });
    await poner({
      objetivos: [uno, objetivoDe({ texto: 'Ir al grupo' })],
      temas: [{ id: 't', texto: 'El perdón', desde: '2026-12-01', hasta: null }],
    });
    const cerrar = abrir(deDos, { que: 'cierre' });
    await elegir(cierres.caminaPorSuCuenta);
    await escribirEn(campo(cierre.balance), 'Aprendió a pedir ayuda');
    await escribirEn(campo(cierre.palabras), 'Gracias por este tiempo');
    await pulsar(`Orar con su familia: ${cierre.abierto.logrado}`);
    await cambiarInterruptor(cierre.abierto.temas, true);
    await pulsar(cierre.boton);
    await enLaFicha();
    cerrar.unmount();

    const [suyo] = (await lo()).terminados;
    expect(suyo?.objetivos.map(({ estado }) => estado)).toEqual(['logrado', 'acordado']);
    expect(suyo?.temas[0]?.hasta).toBe('2026-12-29');

    const releer = abrir(deDos, { que: 'terminado', id: suyo?.id ?? '' });
    await screen.findByText('Aprendió a pedir ayuda');
    expect(screen.getByText('Gracias por este tiempo')).toBeTruthy();
    expect(screen.getByText(cierres.caminaPorSuCuenta)).toBeTruthy();
    await pulsar(terminado.reabrir);
    await enLaFicha();
    expect((await enMarcha()).cierre).toBeNull();
    releer.unmount();

    // Lo que se escribió aquella vez vuelve a estar; el motivo y el día, no.
    abrir(deDos, { que: 'cierre' });
    await screen.findByDisplayValue('Aprendió a pedir ayuda');
    expect(screen.getByDisplayValue('Gracias por este tiempo')).toBeTruthy();
    await pulsar(cierre.boton);
    await screen.findByText(cierre.faltaMotivo);
  });

  it('a quien no participa se le mandan las palabras por fuera, y lo que hiere avisa antes', async () => {
    const compartir = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
    await poner();
    abrir(deDos, { que: 'cierre' });
    await screen.findByText(dicho(cierre.noLasVe, conNombre));
    expect(boton(palabras.mandar)).toBeNull();
    await escribirEn(campo(cierre.palabras), 'Eres una mierda');
    await pulsar(palabras.mandar);
    expect(compartir).not.toHaveBeenCalled();
    await escribirEn(campo(cierre.palabras), 'Gracias por este tiempo');
    await pulsar(palabras.mandar);
    expect(compartir).toHaveBeenCalledWith({ message: 'Gracias por este tiempo' });
    await pulsar(palabras.copiar);
    expect(setStringAsync).toHaveBeenCalledWith('Gracias por este tiempo');
    await screen.findByRole('button', { name: palabras.copiadas });
  });

  it('después se puede empezar otro, y el de antes sigue ahí', async () => {
    await poner({
      cierre: { dia: '2026-12-01', motivo: 'seMudo', balance: '', palabras: '' },
    });
    const id = (await lo()).terminados[0]?.id ?? '';
    abrir(deDos, { que: 'terminado', id });
    await pulsar(terminado.otro);
    await pulsar(empezar.boton);
    await waitFor(async () => expect((await lo()).proceso?.numero).toBe(2));
    expect((await lo()).terminados).toMatchObject([{ id }]);
  });
});

it('sin haber empezado, invita a empezar en vez de enseñar una pantalla vacía', async () => {
  abrir(deDos, { que: 'temas' });
  await pulsar(textos.sinProceso.empezar);
  await screen.findByText(dicho(empezar.saludo, conNombre));
});

it('lo que se quitó en otro teléfono se dice, y no se queda cargando', async () => {
  await poner();
  abrir(deDos, { que: 'objetivo', id: 'ya-no-esta' });
  await screen.findByText(es.notificaciones.apertura.noExiste);
  await act(async () => undefined);
});

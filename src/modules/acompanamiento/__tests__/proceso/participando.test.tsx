// El mismo camino cuando la persona participa desde su aplicación: la última palabra de sus
// objetivos es suya, y solo le llega lo que quien acompaña quiso enseñarle.
import { screen, waitFor } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';
import { useEstadoSesion } from '@shared/state/estadoSesion';

import type { HojaDeQuienEsAcompanado } from '../../models/hojas';
import type { ContenidoProceso } from '../../models/registros';
import { reunirAcompanamientos } from '../../use-cases/reunir';
import { boton, dicho, escribirEn, prepararDeDos, pulsar, YO, type DeDos } from '../deDosMontado';
import { MARTA } from '../dosPersonas';
import { objetivoDe, procesoDe, vinculoDe } from '../registrosDeEjemplo';
import { abrir, enLaFicha } from './fichaDePrueba';

jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  usePerfil: () => ({ data: { nombre: 'Elisa' } }),
  useAjustes: () => ({ data: undefined }),
  useCopiaEnLaNube: () => ({ encendida: false, soloConWifi: false }),
}));
jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  ...jest.requireActual<object>('@shared/services/auth/servicioAutenticacion'),
  tokenAcceso: async (usuarioId: string) => usuarioId,
}));

const { proceso: textos, cierres, estados } = es.acompanamiento;
const { objetivo, cierre, terminado, palabras } = textos;
const { comun } = es;
const conNombre = { nombre: 'Marta' };
const NADA: HojaDeQuienEsAcompanado = {
  nombre: 'Marta',
  respuestas: [],
  propuestos: [],
  avances: [],
  hechos: [],
  hablar: null,
};

let deDos: DeDos;
let marta: ReturnType<DeDos['servidor']['persona']>;
let id: string;
beforeEach(async () => {
  deDos = await prepararDeDos();
  marta = deDos.servidor.persona('marta');
  id = deDos.servidor.porLaIglesia(YO, 'marta', 'iglesia');
  await deDos.guardar(
    vinculoDe(MARTA, {
      acompanamientoId: id,
      miNombre: 'Elisa',
      participaDesde: '2026-06-01T10:00:00.000Z',
    }),
  );
});
afterEach(() => jest.useRealTimers());
afterAll(() => useEstadoSesion.getState().cerrarSesion());

const lo = async () => reunirAcompanamientos(await deDos.leer()).de(MARTA);
const objetivos = async () => (await lo()).proceso?.objetivos ?? [];
const poner = (mas: Partial<ContenidoProceso> = {}) => deDos.guardar(procesoDe(MARTA, mas));
const contesta = (parte: Partial<HojaDeQuienEsAcompanado>) =>
  marta.ensena(id, { ...NADA, ...parte });

it('no se le puede poner un objetivo ya acordado, y se dice que la última palabra es suya', async () => {
  await poner();
  abrir(deDos, { que: 'objetivo', id: null });
  await screen.findByText(dicho(objetivo.loVe, conNombre));
  expect(screen.queryByText(objetivo.como.acordado)).toBeNull();
  await escribirEn(objetivo.texto, 'Orar con su familia');
  await pulsar(comun.guardar);
  await enLaFicha();
  expect(await objetivos()).toMatchObject([{ estado: 'propuesto', acordadoEl: null }]);
  await waitFor(async () =>
    expect(await marta.loQueLeLlega(id)).toMatchObject({
      objetivos: [{ texto: 'Orar con su familia', estado: 'propuesto' }],
    }),
  );
});

it('se ve lo que contestó, y si se cambia se le vuelve a preguntar', async () => {
  const uno = objetivoDe({ estado: 'propuesto', acordadoEl: null, texto: 'Leer un evangelio' });
  await poner({ objetivos: [uno] });
  await contesta({
    respuestas: [
      {
        id: 'r1',
        objetivoId: uno.id,
        vuelta: 1,
        respuesta: 'hablarlo',
        dia: '2026-12-28',
        nota: 'Algo más corto',
      },
    ],
  });
  abrir(deDos, { que: 'objetivo', id: uno.id });
  await screen.findByText('Algo más corto');
  await screen.findByText(estados.porHablar);
  // Lo decide ella: no hay cómo darlo por acordado desde aquí.
  expect(boton(objetivo.decir.acordamos)).toBeNull();
  await pulsar(objetivo.corregir);
  await escribirEn(objetivo.texto, 'Leer un salmo');
  await screen.findByText(dicho(objetivo.otraVez, conNombre));
  await pulsar(comun.guardar);
  await screen.findByText(dicho(objetivo.situacion.esperando, conNombre));
  expect(screen.queryByText('Algo más corto')).toBeNull();
  expect(await objetivos()).toMatchObject([{ estado: 'propuesto', vuelta: 2 }]);
});

it('lo que hiere avisa antes de llegarle, y a la segunda es que se quiere decir', async () => {
  await poner();
  abrir(deDos, { que: 'objetivo', id: null });
  await escribirEn(objetivo.texto, 'No ser una puta');
  await pulsar(comun.guardar);
  await waitFor(() => expect(boton(comun.guardar)).toBeEnabled());
  expect(await objetivos()).toEqual([]);
  await pulsar(comun.guardar);
  await enLaFicha();
  expect(await objetivos()).toHaveLength(1);
});

it('al terminar le llegan el día y las palabras, y nunca el motivo ni lo que se escribió para uno mismo', async () => {
  const uno = objetivoDe({ texto: 'Orar con su familia' });
  await poner({
    puntoDePartida: 'PRIVADO partida',
    objetivos: [uno],
    temas: [{ id: 't', texto: 'PRIVADO tema', desde: '2026-12-01', hasta: null }],
    pasos: [{ etapa: 'servicio', dia: '2026-12-01' }],
  });
  await deDos.registros.guardar({
    contenido: {
      clase: 'avance',
      personaId: MARTA,
      dia: '2026-12-20',
      texto: 'PRIVADO avance',
      que: 'dificil',
      objetivoId: uno.id,
    },
    marca: null,
  });
  const cerrar = abrir(deDos, { que: 'cierre' });
  await screen.findByText(dicho(cierre.loVera.titulo, conNombre));
  expect(screen.getByText(cierre.loVera.texto)).toBeTruthy();
  await pulsar(cierres.sigueConOtraPersona, 'radio');
  await escribirEn(/^Qué deja este tiempo/, 'PRIVADO balance');
  await escribirEn(/^Unas palabras para Marta/, 'Gracias por este tiempo');
  // Ya le llegan: no hace falta mandárselas por fuera.
  expect(boton(palabras.mandar)).toBeNull();
  await pulsar(cierre.boton);
  await enLaFicha();
  await waitFor(async () =>
    expect(await marta.loQueLeLlega(id)).toMatchObject({
      fin: { dia: '2026-12-29', palabras: 'Gracias por este tiempo' },
    }),
  );
  const leLlega = JSON.stringify(await marta.loQueLeLlega(id));
  expect(leLlega).not.toContain('PRIVADO');
  expect(leLlega).not.toContain('sigueConOtraPersona');
  expect(leLlega).not.toContain('servicio');
  cerrar.unmount();

  abrir(deDos, { que: 'terminado', id: (await lo()).terminados[0]?.id ?? '' });
  await screen.findByText(dicho(terminado.lasVe, conNombre));
  expect(boton(palabras.mandar)).toBeNull();
});

it('de un camino que terminó antes de que participara no se dice que lo vea', async () => {
  await poner({
    cierre: {
      dia: '2026-05-01',
      motivo: 'seMudo',
      balance: '',
      palabras: 'Gracias',
      hechoEn: '2026-05-01T10:00:00.000Z',
    },
  });
  abrir(deDos, { que: 'terminado', id: (await lo()).terminados[0]?.id ?? '' });
  await screen.findByText('Gracias');
  expect(screen.queryByText(dicho(terminado.lasVe, conNombre))).toBeNull();
  expect(boton(palabras.mandar)).not.toBeNull();
});

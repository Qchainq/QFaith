// «Mi proceso», como lo usa quien es acompañado: entrar, contestar, contar, parar y releer.
import { screen, waitFor } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';
import { useEstadoSesion } from '@shared/state/estadoSesion';

import type { HojaDeQuienAcompana } from '../models/hojas';
import { claveDeAcompanar } from '../models/claves';
import { sinNadaMio, type ContenidoMio } from '../models/registros';
import { MiProcesoContenedor } from '../screens/MiProcesoContenedor';
import {
  boton,
  cambiarInterruptor,
  dicho,
  escribirEn,
  prepararDeDos,
  pulsar,
  YO,
  type DeDos,
} from './deDosMontado';

jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  usePerfil: () => ({ data: { nombre: 'Marta' } }),
  useAjustes: () => ({ data: undefined }),
  useCopiaEnLaNube: () => ({ encendida: false, soloConWifi: false }),
}));
jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  ...jest.requireActual<object>('@shared/services/auth/servicioAutenticacion'),
  tokenAcceso: async (usuarioId: string) => usuarioId,
}));

const { miProceso, acompanamiento, compartir, comun, salida } = es;
const { recibidas } = compartir;
const HOJA: HojaDeQuienAcompana = {
  nombre: 'Elisa',
  objetivos: [
    { id: 'o1', texto: 'Leer un evangelio', estado: 'propuesto', vuelta: 1, revisar: null },
  ],
  etapa: 'fundamentos',
  proxima: { dia: '2026-12-31', hora: '18:00' },
  encargos: [{ id: 'e1', texto: 'Llamar a Ana', dia: null, hecho: false }],
  palabras: { texto: 'Aquí estoy', dia: '2026-12-29' },
  fin: null,
};

let deDos: DeDos;
let elisa: ReturnType<DeDos['servidor']['persona']>;
beforeEach(async () => {
  deDos = await prepararDeDos();
  elisa = deDos.servidor.persona('elisa');
});
afterEach(() => jest.useRealTimers());
afterAll(() => useEstadoSesion.getState().cerrarSesion());

/** Elisa ya le acompaña, y enseña esto. */
async function acompanada(
  hoja: Partial<HojaDeQuienAcompana> = {},
  mio: Partial<ContenidoMio> = {},
): Promise<string> {
  const id = deDos.servidor.porLaIglesia('elisa', YO, 'iglesia');
  await elisa.ensena(id, { ...HOJA, ...hoja });
  await deDos.guardar({
    ...sinNadaMio(id, { quien: 'Elisa', desde: '2026-12-01', miNombre: 'Marta' }),
    ...mio,
  });
  return id;
}
const mia = async (): Promise<ContenidoMio> => {
  const suyo = (await deDos.leer()).find((uno) => uno.clase === 'mio');
  if (suyo?.clase !== 'mio') throw new Error('No hay nada mío');
  return suyo;
};
const montar = () => deDos.montar(<MiProcesoContenedor />);
const conElisa = () => screen.findByText(dicho(miProceso.teAcompana, { quien: 'Elisa' }));

describe('entrar con un código', () => {
  it('dice de quién es y qué derechos hay, y no une a nadie hasta que se acepta', async () => {
    const codigo = await elisa.invita('Elisa');
    montar();
    await pulsar(miProceso.tengoCodigo);
    await escribirEn(miProceso.codigo.campo, `Te invito: escribe este código: ${codigo}`);
    await pulsar(miProceso.codigo.mirar);

    await screen.findByText(dicho(miProceso.aceptar.titulo, { quien: 'Elisa' }));
    expect(screen.getByText(miProceso.derechos.nadie.obediencia)).toBeTruthy();
    expect(screen.getByText(miProceso.aceptar.menores)).toBeTruthy();
    expect(deDos.servidor.datos.relaciones).toHaveLength(0);

    await escribirEn(miProceso.aceptar.nombre, 'Marta G.');
    await pulsar(miProceso.aceptar.si);
    await conElisa();
    const [relacion] = deDos.servidor.datos.relaciones;
    await waitFor(async () =>
      expect(await elisa.loQueLeLlega(relacion!.id)).toMatchObject({ nombre: 'Marta G.' }),
    );
  });

  it('«Ahora no» no deja rastro', async () => {
    const codigo = await elisa.invita('Elisa');
    montar();
    await pulsar(miProceso.tengoCodigo);
    await escribirEn(miProceso.codigo.campo, codigo);
    await pulsar(miProceso.codigo.mirar);
    await pulsar(miProceso.aceptar.no);
    await screen.findByText(miProceso.vacio.titulo);
    expect(deDos.servidor.datos.relaciones).toHaveLength(0);
    expect(await deDos.leer()).toEqual([]);
  });

  it('lo que no es un código, y uno que no sirve, se dicen sin perder lo escrito', async () => {
    montar();
    await pulsar(miProceso.tengoCodigo);
    await escribirEn(miProceso.codigo.campo, 'hola');
    await pulsar(miProceso.codigo.mirar);
    await screen.findByText(miProceso.codigo.noEsUno);
    await escribirEn(miProceso.codigo.campo, 'ZZZZ9999');
    await pulsar(miProceso.codigo.mirar);
    await screen.findByText(acompanamiento.errores.codigoNoVale);
    expect(screen.getByDisplayValue('ZZZZ9999')).toBeTruthy();
  });
});

describe('dentro', () => {
  it('enseña lo que le enseñan, y contestar llega con sus palabras', async () => {
    const id = await acompanada();
    montar();
    await conElisa();
    await screen.findByText('Aquí estoy');
    expect(screen.getByText(acompanamiento.etapas.fundamentos.nombre)).toBeTruthy();

    await pulsar(/^Leer un evangelio/);
    await pulsar(new RegExp(miProceso.objetivos.hablarlo), 'radio');
    await escribirEn(new RegExp(miProceso.objetivos.nota), 'Me cuesta leer');
    await pulsar(comun.guardar);
    await conElisa();
    await waitFor(async () =>
      expect(await elisa.loQueLeLlega(id)).toMatchObject({
        respuestas: [{ objetivoId: 'o1', respuesta: 'hablarlo', nota: 'Me cuesta leer' }],
      }),
    );
    expect(screen.getByText(miProceso.objetivos.estados.porHablar)).toBeTruthy();
  });

  it('un avance es solo para quien lo escribe mientras no diga lo contrario', async () => {
    const id = await acompanada();
    montar();
    await pulsar(miProceso.avances.contar);
    await escribirEn(miProceso.avances.campo, 'Algo muy mío');
    expect(screen.getByText(miProceso.avances.compartirNo)).toBeTruthy();
    await pulsar(comun.guardar);
    await screen.findByText('Algo muy mío');
    await waitFor(async () => expect(await elisa.loQueLeLlega(id)).toMatchObject({ avances: [] }));

    // Y al compartirlo, le llega; y al dejar de compartirlo, se retira.
    await pulsar('Algo muy mío');
    await cambiarInterruptor(dicho(miProceso.avances.compartir, { quien: 'Elisa' }), true);
    await pulsar(comun.guardar);
    await waitFor(async () =>
      expect(await elisa.loQueLeLlega(id)).toMatchObject({ avances: [{ texto: 'Algo muy mío' }] }),
    );
    await pulsar('Algo muy mío');
    await cambiarInterruptor(dicho(miProceso.avances.compartir, { quien: 'Elisa' }), false);
    await pulsar(comun.guardar);
    await waitFor(async () => expect(await elisa.loQueLeLlega(id)).toMatchObject({ avances: [] }));
    expect((await mia()).avances).toHaveLength(1);
  });

  it('proponer, retirar, marcar lo encargado y pedir hablar', async () => {
    const id = await acompanada();
    montar();
    await pulsar(miProceso.proponer.abrir);
    await escribirEn(miProceso.proponer.campo, 'Servir en cocina');
    await pulsar(miProceso.proponer.si);
    await pulsar(/Llamar a Ana/, 'checkbox');
    await pulsar(dicho(miProceso.hablar.pedir, { quien: 'Elisa' }));
    await screen.findByText(miProceso.hablar.pedido);
    await waitFor(async () =>
      expect(await elisa.loQueLeLlega(id)).toMatchObject({
        propuestos: [{ texto: 'Servir en cocina' }],
        hechos: ['e1'],
        hablar: { dia: '2026-12-29' },
      }),
    );
    await pulsar(dicho(miProceso.proponer.retirar, { objetivo: 'Servir en cocina' }));
    await pulsar(miProceso.hablar.retirar);
    await waitFor(async () =>
      expect(await elisa.loQueLeLlega(id)).toMatchObject({ propuestos: [], hablar: null }),
    );
  });

  it('si lo escrito preocupa, primero ve su ayuda, y después puede compartirlo igual', async () => {
    const id = await acompanada();
    montar();
    await pulsar(miProceso.avances.contar);
    await escribirEn(miProceso.avances.campo, 'No quiero seguir viviendo');
    await cambiarInterruptor(dicho(miProceso.avances.compartir, { quien: 'Elisa' }), true);
    await pulsar(comun.guardar);
    const seguir = dicho(miProceso.ayuda.seguir, { accion: comun.guardar });
    await waitFor(() => expect(boton(seguir)).not.toBeNull());
    expect((await mia()).avances).toEqual([]);
    await pulsar(seguir);
    await waitFor(async () =>
      expect(await elisa.loQueLeLlega(id)).toMatchObject({
        avances: [{ texto: 'No quiero seguir viviendo' }],
      }),
    );
  });
});

describe('qué ve de mí, y parar', () => {
  it('enseña exactamente lo que se envía, y en pausa no se envía nada', async () => {
    const id = await acompanada(
      {},
      {
        avances: [
          { id: 'v1', dia: '2026-12-20', texto: 'Para ella', objetivoId: 'o1', compartido: true },
          { id: 'v2', dia: '2026-12-21', texto: 'Para mí', objetivoId: '', compartido: false },
        ],
      },
    );
    montar();
    await pulsar(new RegExp(`^${miProceso.queVe.titulo}`));
    await screen.findByText('Para ella');
    expect(screen.queryByText('Para mí')).toBeNull();
    await waitFor(async () => expect(await elisa.loQueLeLlega(id)).not.toBeNull());
    expect(JSON.stringify(await elisa.loQueLeLlega(id))).not.toContain('Para mí');
    await waitFor(() => expect(screen.queryByText(miProceso.queVe.porLlegar)).toBeNull());

    await pulsar(comun.volver);
    await pulsar(new RegExp(`^${miProceso.decides.titulo}`));
    await cambiarInterruptor(miProceso.decides.pausa, true);
    await waitFor(async () => expect(await elisa.loQueLeLlega(id)).toBeNull());
    await pulsar(comun.volver);
    await screen.findByText(miProceso.pausa.puesta);
    await pulsar(new RegExp(`^${miProceso.queVe.titulo}`));
    await screen.findByText(dicho(miProceso.queVe.enPausa, { quien: 'Elisa' }));
    expect(screen.queryByText('Para ella')).toBeNull();
  });

  it('sin red no dice que ya no ve nada hasta que se ha retirado', async () => {
    const id = await acompanada();
    montar();
    await waitFor(async () => expect(await elisa.loQueLeLlega(id)).not.toBeNull());
    await waitFor(() => expect(screen.queryByText(miProceso.queVe.porLlegar)).toBeNull());
    deDos.servidor.datos.red = 'cortada';
    await pulsar(new RegExp(`^${miProceso.decides.titulo}`));
    await cambiarInterruptor(miProceso.decides.pausa, true);
    await waitFor(async () => expect((await mia()).enPausa).toBe(true));
    await pulsar(comun.volver);
    await screen.findByText(miProceso.pausa.porHacer);
    expect(screen.queryByText(miProceso.pausa.puesta)).toBeNull();
    await pulsar(new RegExp(`^${miProceso.queVe.titulo}`));
    await screen.findByText(miProceso.pausa.porHacer);
    expect(screen.queryByText(dicho(miProceso.queVe.enPausa, { quien: 'Elisa' }))).toBeNull();
  });

  it('terminar deja el recuerdo aquí y nada allí', async () => {
    const id = await acompanada(
      {},
      {
        acepte: [{ id: 'o9', texto: 'Orar cada noche', dia: '2026-12-02' }],
      },
    );
    montar();
    await pulsar(new RegExp(`^${miProceso.decides.titulo}`));
    await pulsar(new RegExp(`^${miProceso.decides.terminar}`));
    await screen.findByText(dicho(miProceso.decides.terminarPregunta, { quien: 'Elisa' }));
    await pulsar(miProceso.decides.terminarSi);
    await screen.findByText('Orar cada noche');
    expect(screen.getByText(miProceso.fin.tuyo)).toBeTruthy();
    expect(deDos.servidor.datos.relaciones.find((una) => una.id === id)?.status).toBe('ended');
    expect(deDos.servidor.datos.hojas).toEqual([]);
    expect((await mia()).fin).toEqual({ dia: '2026-12-29', palabras: '' });
  });

  it('avisar dice antes qué pasa, y la otra persona no se entera', async () => {
    const id = await acompanada();
    montar();
    await pulsar(new RegExp(`^${miProceso.decides.titulo}`));
    await pulsar(new RegExp(`^${recibidas.avisar}`));
    await screen.findByText(recibidas.avisarUrgencia);
    expect(screen.getByText(acompanamiento.participar.parar.avisarNota)).toBeTruthy();
    await pulsar(new RegExp(recibidas.motivos.control));
    expect(screen.getByText(acompanamiento.participar.parar.dejarAlAvisar)).toBeTruthy();
    await cambiarInterruptor(recibidas.avisarDejar, false);
    await pulsar(recibidas.avisarSi);
    await screen.findByText(acompanamiento.participar.parar.avisado);
    expect(deDos.servidor.datos.avisos).toEqual([{ de: YO, sobre: 'elisa', motivo: 'control' }]);
    expect(JSON.stringify(await elisa.loQueLeLlega(id))).not.toMatch(/control|avis/i);
  });

  it('cuando la otra persona lo cierra se leen sus palabras, y se puede retirar lo contado', async () => {
    await acompanada({ fin: { dia: '2026-12-28', palabras: 'Has crecido mucho' } });
    montar();
    await pulsar(/^Elisa/);
    await screen.findByText('Has crecido mucho');
    await screen.findByText(
      dicho(miProceso.fin.todaviaVe, { quien: 'Elisa', dia: '28 de enero de 2027' }),
    );
    await pulsar(miProceso.fin.retirar);
    await screen.findByText(miProceso.fin.tuyo);
    expect(screen.getByText('Has crecido mucho')).toBeTruthy();
    expect(deDos.servidor.datos.hojas).toEqual([]);
  });
});

describe('sin red, y sin que el servidor lo sepa', () => {
  it('lo de aquí se guarda igual, y sale después', async () => {
    const id = await acompanada();
    const { unmount } = montar();
    await screen.findByText('Aquí estoy');
    unmount();
    deDos.servidor.datos.red = 'cortada';
    montar();
    await screen.findByText(miProceso.dentro.deAntes);
    expect(screen.getByText('Aquí estoy')).toBeTruthy();
    await pulsar(/Llamar a Ana/, 'checkbox');
    await waitFor(async () => expect((await mia()).hechos).toEqual(['e1']));
    await pulsar(new RegExp(`^${miProceso.queVe.titulo}`));
    await screen.findByText(miProceso.queVe.porLlegar);
    deDos.servidor.datos.red = 'bien';
    expect(await elisa.loQueLeLlega(id)).not.toMatchObject({ hechos: ['e1'] });
  });

  it('uno que no se encuentra solo se da por ido sabiéndolo', async () => {
    const porSeguir = { clave: 'otro', regresar: true } as const;
    deDos.servidor.datos.red = 'sinMigracion';
    const { unmount } = deDos.montar(<MiProcesoContenedor porSeguir={porSeguir} />);
    await screen.findByText(acompanamiento.errores.noDisponible);
    unmount();
    deDos.servidor.datos.red = 'cortada';
    const otra = deDos.montar(<MiProcesoContenedor porSeguir={porSeguir} />);
    await screen.findByRole('button', { name: comun.reintentar });
    expect(screen.queryByText(miProceso.yaNoEsta)).toBeNull();
    otra.unmount();
    deDos.servidor.datos.red = 'bien';
    deDos.montar(<MiProcesoContenedor porSeguir={porSeguir} />);
    await screen.findByText(miProceso.yaNoEsta);
  });

  it('si el servidor no sabe de esto, lo dice y no ofrece el código', async () => {
    deDos.servidor.datos.red = 'sinMigracion';
    montar();
    await screen.findByText(acompanamiento.errores.noDisponible);
    expect(boton(miProceso.tengoCodigo)).toBeNull();
  });
});

it('por la iglesia no se enseña nada hasta que dice que quiere participar', async () => {
  const id = deDos.servidor.porLaIglesia('elisa', YO, 'iglesia');
  await elisa.ensena(id, HOJA);
  montar();
  await pulsar(/^Elisa/);
  await screen.findByText(dicho(miProceso.aceptar.yaTeAcompana, { quien: 'Elisa' }));
  expect(await elisa.loQueLeLlega(id)).toBeNull();
  await pulsar(miProceso.aceptar.participar);
  await conElisa();
  await waitFor(async () =>
    expect(await elisa.loQueLeLlega(id)).toMatchObject({ nombre: 'Marta', avances: [] }),
  );
});

it('se abre en lo que quedó a medias, y avisa antes de perderlo', async () => {
  const id = await acompanada();
  const clave = claveDeAcompanar({ que: 'mio', de: id, id: null });
  const porSeguir = { clave, regresar: true } as const;
  const alRegresar = jest.fn();
  deDos.montar(<MiProcesoContenedor porSeguir={porSeguir} alRegresar={alRegresar} />);
  await escribirEn(miProceso.avances.campo, 'Sin terminar');
  await pulsar(comun.cerrar);
  await screen.findByText(salida.titulo);
  expect(alRegresar).not.toHaveBeenCalled();
});

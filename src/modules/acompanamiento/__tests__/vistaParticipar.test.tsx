// Que alguien participe, visto por quien acompaña: invitar, qué se le enseña, qué cuenta y parar.
import { screen, waitFor } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';
import { useEstadoSesion } from '@shared/state/estadoSesion';

import type { HojaDeQuienEsAcompanado } from '../models/hojas';
import { sinVinculo, type ContenidoProceso, type ContenidoVinculo } from '../models/registros';
import { EnlazarContenedor } from '../screens/EnlazarContenedor';
import { VistaParticipar } from '../screens/vistas/VistaParticipar';
import type { LoDeLaAgenda } from '../use-cases/hojas';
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
import { HOY, JUAN, MARTA } from './dosPersonas';
import { objetivoDe, procesoDe } from './registrosDeEjemplo';

jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  usePerfil: () => ({ data: { nombre: 'Elisa' } }),
  useAjustes: () => ({ data: undefined }),
  useCopiaEnLaNube: () => ({ encendida: false, soloConWifi: false }),
}));
jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  ...jest.requireActual<object>('@shared/services/auth/servicioAutenticacion'),
  tokenAcceso: async (usuarioId: string) => usuarioId,
}));

const { participar, enlazar, errores, etapas } = es.acompanamiento;
const { recibidas } = es.compartir;
const AGENDA: LoDeLaAgenda = {
  proxima: { dia: '2026-12-31', hora: null },
  encargos: [{ id: 'e1', texto: 'Llamar a Ana', dia: null, hecho: false }],
};
const SUYA: HojaDeQuienEsAcompanado = {
  nombre: 'Marta',
  respuestas: [],
  propuestos: [],
  avances: [],
  hechos: [],
  hablar: null,
};
const conMarta = (texto: string): string => dicho(texto, { nombre: 'Marta' });

let deDos: DeDos;
let marta: ReturnType<DeDos['servidor']['persona']>;
beforeEach(async () => {
  deDos = await prepararDeDos();
  marta = deDos.servidor.persona('marta');
});
afterEach(() => jest.useRealTimers());
afterAll(() => useEstadoSesion.getState().cerrarSesion());

const alAbrir = jest.fn();
const montar = (agenda: LoDeLaAgenda | null = AGENDA) =>
  deDos.montar(
    <VistaParticipar
      persona={{ id: MARTA, nombre: 'Marta' }}
      hoy={HOY}
      agenda={agenda}
      alAbrir={alAbrir}
      alVolver={() => undefined}
      alLeer={() => undefined}
      alTocar={() => undefined}
    />,
    agenda ?? undefined,
  );
const PROCESO: Partial<ContenidoProceso> = {
  pasos: [{ etapa: 'fundamentos', dia: '2026-11-01' }],
  objetivos: [objetivoDe({ id: 'o1', texto: 'Leer un evangelio' })],
};
/** Marta ya participa, y enseña esto. */
async function participa(
  hoja: Partial<HojaDeQuienEsAcompanado> | null = {},
  vinculo: Partial<ContenidoVinculo> = {},
  proceso: Partial<ContenidoProceso> = PROCESO,
): Promise<string> {
  const id = deDos.servidor.porLaIglesia(YO, 'marta', 'iglesia');
  if (hoja !== null) await marta.ensena(id, { ...SUYA, ...hoja });
  await deDos.guardar(procesoDe(MARTA, proceso));
  await deDos.guardar({
    ...sinVinculo(MARTA),
    acompanamientoId: id,
    miNombre: 'Elisa',
    ...vinculo,
  });
  return id;
}
const elVinculo = async (personaId = MARTA) =>
  (await deDos.leer()).find((uno) => uno.clase === 'vinculo' && uno.personaId === personaId);

describe('invitar', () => {
  it('dice qué es, hace el código, y cuando acepta se ve que participa', async () => {
    montar();
    await screen.findByText(participar.queEs.sinApp);
    await escribirEn(participar.invitar.nombre, 'Elisa R.');
    await pulsar(participar.invitar.hacer);
    await screen.findByText(participar.codigo.esperando);
    const codigo = String(screen.getByText(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/).props['children']).replace(
      '-',
      '',
    );

    // Lo que ve ella al mirar el código es ese nombre, y al aceptar aparece aquí.
    expect(await marta.servidor.quienInvita(codigo)).toMatchObject({ nombre: 'Elisa R.' });
    const id = await marta.acepta(codigo);
    await marta.ensena(id!, { ...SUYA, nombre: 'Marta G.' });
    screen.unmount();
    montar();
    await screen.findByText(dicho(participar.dentro.conNombre, { nombre: 'Marta G.' }));
  });

  it('se retira, y el código deja de valer', async () => {
    montar();
    await pulsar(participar.invitar.hacer);
    await pulsar(participar.codigo.retirar);
    await pulsar(participar.codigo.retirarSi);
    await screen.findByText(participar.queEs.titulo);
    expect(deDos.servidor.datos.invitaciones).toEqual([]);
  });

  it('sin red dice que el código no sirve todavía, y se termina después con el mismo', async () => {
    deDos.servidor.datos.red = 'cortada';
    montar();
    await pulsar(participar.invitar.hacer);
    await screen.findByText(participar.codigo.sinTerminar);
    deDos.servidor.datos.red = 'bien';
    await pulsar(participar.codigo.terminar);
    await screen.findByText(participar.codigo.esperando);
    expect(deDos.servidor.datos.invitaciones).toHaveLength(1);
  });

  it('si el servidor no sabe de esto se dice, y no se ofrece', async () => {
    deDos.servidor.datos.red = 'sinMigracion';
    montar();
    await screen.findByText(errores.noDisponible);
    expect(boton(participar.invitar.hacer)).toBeNull();
  });
});

describe('qué ve de quien acompaña', () => {
  it('de partida solo los objetivos, y cada cosa se enciende aparte', async () => {
    const id = await participa();
    montar();
    await waitFor(async () =>
      expect(await marta.loQueLeLlega(id)).toEqual({
        nombre: 'Elisa',
        objetivos: [
          { id: 'o1', texto: 'Leer un evangelio', estado: 'acordado', vuelta: 1, revisar: null },
        ],
        etapa: null,
        proxima: null,
        encargos: null,
        palabras: null,
        fin: null,
      }),
    );
    await cambiarInterruptor(new RegExp(participar.comparto.etapa), true);
    await waitFor(async () =>
      expect(await marta.loQueLeLlega(id)).toMatchObject({ etapa: 'fundamentos', proxima: null }),
    );
    await cambiarInterruptor(new RegExp(participar.comparto.proxima), true);
    await cambiarInterruptor(new RegExp(participar.comparto.encargos), true);
    await waitFor(async () =>
      expect(await marta.loQueLeLlega(id)).toMatchObject({
        proxima: { dia: '2026-12-31', hora: null },
        encargos: [{ texto: 'Llamar a Ana' }],
      }),
    );
  });

  it('«Así lo ve» dice lo que no ve, y lo que ve', async () => {
    await participa({}, { comparto: { etapa: true, proxima: false, encargos: false } });
    montar();
    await pulsar(new RegExp(`^${conMarta(participar.comparto.asiLoVe)}`));
    await screen.findByText('Leer un evangelio');
    expect(screen.getByText(etapas.fundamentos.nombre)).toBeTruthy();
    expect(screen.getAllByText(participar.asiLoVe.noLoVe)).toHaveLength(2);
    expect(screen.queryByText('Llamar a Ana')).toBeNull();
  });

  it('sin poder abrir la agenda no afirma qué ve de ella', async () => {
    await participa({}, { comparto: { etapa: false, proxima: true, encargos: true } });
    montar(null);
    await pulsar(new RegExp(`^${conMarta(participar.comparto.asiLoVe)}`));
    await screen.findByText(participar.comparto.sinAgenda);
    expect(screen.queryByText(participar.comparto.sinEncargos)).toBeNull();
  });

  it('unas palabras: se avisa de lo que hiere, y se puede mandar igual', async () => {
    const id = await participa();
    montar();
    await pulsar(participar.palabras.escribir);
    await escribirEn(participar.palabras.campo, 'Qué mierda de día');
    await pulsar(es.comun.guardar);
    await screen.findByText(es.errores.loQueHiere.alEnviar);
    expect(await elVinculo()).toMatchObject({ palabras: null });
    await pulsar(es.comun.guardar);
    await waitFor(async () =>
      expect(await elVinculo()).toMatchObject({ palabras: { texto: 'Qué mierda de día' } }),
    );
    await pulsar(participar.palabras.cambiar);
    await escribirEn(participar.palabras.campo, 'Sigue, que vas bien');
    await pulsar(es.comun.guardar);
    await waitFor(async () =>
      expect(await marta.loQueLeLlega(id)).toMatchObject({
        palabras: { texto: 'Sigue, que vas bien', dia: HOY },
      }),
    );
    await pulsar(participar.palabras.quitar);
    await waitFor(async () =>
      expect(await marta.loQueLeLlega(id)).toMatchObject({ palabras: null }),
    );
  });
});

describe('lo que ella cuenta', () => {
  it('lo nuevo se señala una vez, y a ella no se le dice', async () => {
    const id = await participa({
      avances: [{ id: 'v1', dia: '2026-12-28', texto: 'Oré con mi madre', objetivoId: 'o1' }],
      hechos: ['e1'],
    });
    montar();
    await screen.findByText('Oré con mi madre');
    expect(screen.getAllByText(participar.cuenta.nuevo)).toHaveLength(2);
    await waitFor(async () =>
      expect(await elVinculo()).toMatchObject({ leido: ['hecho:e1', 'v1'] }),
    );
    expect(JSON.stringify(await marta.loQueLeLlega(id))).not.toContain('v1');
    screen.unmount();
    montar();
    await screen.findByText('Oré con mi madre');
    expect(screen.queryByText(participar.cuenta.nuevo)).toBeNull();
  });

  it('si pidió hablar se dice, y «Ya hablamos» lo quita solo de aquí', async () => {
    await participa({ hablar: { id: 'h1', dia: HOY } });
    montar();
    await screen.findByText(participar.hablar.texto.hoy);
    await pulsar(participar.hablar.visto);
    await waitFor(() => expect(screen.queryByText(participar.hablar.titulo)).toBeNull());
    expect(await elVinculo()).toMatchObject({ hablarAtendido: 'h1' });
  });

  it('lo que propone se acoge, y queda como objetivo de los dos', async () => {
    const id = await participa({
      propuestos: [{ id: 'p1', texto: 'Servir en cocina', dia: '2026-12-27' }],
    });
    montar();
    await pulsar(participar.cuenta.acordar);
    await screen.findByText(participar.cuenta.yaAcordado);
    await waitFor(async () =>
      expect(await marta.loQueLeLlega(id)).toMatchObject({
        objetivos: [{ id: 'o1' }, { id: 'p1', estado: 'acordado' }],
      }),
    );
  });

  it('algo que preocupa se dice solo ahí, y no se guarda en ningún sitio', async () => {
    await participa({
      avances: [{ id: 'v1', dia: HOY, texto: 'No quiero seguir viviendo', objetivoId: '' }],
    });
    montar();
    await screen.findByText(conMarta(participar.cuenta.preocupa));
    await pulsar(participar.cuenta.cuandoPedirAyuda);
    expect(alAbrir).toHaveBeenCalledWith({ que: 'guia' });
    expect(await elVinculo()).toMatchObject({ leido: ['v1'], palabras: null });
  });

  it('si no enseña nada se dice sin reproche, y lo demás sigue', async () => {
    await participa(null);
    montar();
    await screen.findByText(participar.dentro.nada);
    expect(boton(participar.palabras.escribir)).not.toBeNull();
  });
});

describe('parar', () => {
  it('terminar su participación no cierra el proceso, y se puede volver a invitar', async () => {
    const id = await participa({}, { comparto: { etapa: true, proxima: true, encargos: true } });
    montar();
    await pulsar(new RegExp(`^${participar.parar.terminar}`));
    await screen.findByText(participar.parar.terminarPregunta);
    await pulsar(participar.parar.terminarSi);
    await screen.findByText(participar.queEs.titulo);
    expect(deDos.servidor.datos.relaciones.find((una) => una.id === id)?.status).toBe('ended');
    expect(deDos.servidor.datos.hojas).toEqual([]);
    // Lo encendido se apaga: la próxima vez se vuelve a elegir.
    expect(await elVinculo()).toMatchObject({
      acompanamientoId: '',
      comparto: { etapa: false, proxima: false, encargos: false },
    });
    expect((await deDos.leer()).find((uno) => uno.clase === 'proceso')).toMatchObject({
      cierre: null,
    });
  });

  it('con el proceso cerrado se dice que sus palabras pueden no llegar', async () => {
    await participa(
      {},
      { participaDesde: '2026-12-01T00:00:00.000Z' },
      {
        ...PROCESO,
        cierre: {
          dia: '2026-12-28',
          motivo: 'caminaPorSuCuenta',
          balance: 'Solo para mí',
          palabras: 'Has crecido mucho',
          hechoEn: '2026-12-28T10:00:00.000Z',
        },
      },
    );
    montar();
    await screen.findByText(participar.dentro.cerrado);
    await pulsar(new RegExp(`^${participar.parar.terminar}`));
    await screen.findByText(participar.parar.terminarCerrado);
  });

  it('dejar de recibir termina, y sigue a mano avisar de un abuso', async () => {
    await participa();
    montar();
    expect(await screen.findByRole('button', { name: recibidas.avisar })).toBeTruthy();
    await pulsar(recibidas.dejar);
    await screen.findByText(participar.parar.dejarPregunta);
    await pulsar(recibidas.dejarSi);
    await screen.findByText(participar.queEs.titulo);
    expect(deDos.servidor.datos.bloqueos).toEqual([{ de: YO, a: 'marta' }]);
  });
});

describe('decir de quién de la lista es', () => {
  const alEnlazada = jest.fn();
  const alCrear = jest.fn(async (nombre: string) => `ficha-de-${nombre}`);
  const alVolver = jest.fn();
  const montarEnlazar = (acompanamientoId: string) =>
    deDos.montar(
      <EnlazarContenedor
        acompanamientoId={acompanamientoId}
        personas={[
          { id: JUAN, nombre: 'Juan' },
          { id: MARTA, nombre: 'Marta Gil' },
        ]}
        alCrear={alCrear}
        alEnlazada={alEnlazada}
        alVolver={alVolver}
      />,
    );
  beforeEach(() => jest.clearAllMocks());

  it('no le llega nada hasta que se dice, y entonces solo lo suyo', async () => {
    const id = deDos.servidor.porLaIglesia(YO, 'marta', 'iglesia');
    await marta.ensena(id, SUYA);
    await deDos.guardar(procesoDe(MARTA, PROCESO));
    await deDos.guardar(
      procesoDe(JUAN, { objetivos: [objetivoDe({ id: 'oj', texto: 'Lo de Juan' })] }),
    );
    montarEnlazar(id);
    await screen.findByText(enlazar.paraQue);
    // Quien se llama igual, delante.
    expect(
      screen
        .getAllByRole('button', { name: /^(Juan|Marta Gil)$/ })
        .map((una) => una.props['accessibilityLabel']),
    ).toEqual(['Marta Gil', 'Juan']);
    expect(await marta.loQueLeLlega(id)).toBeNull();
    await pulsar('Marta Gil');
    await screen.findByText(dicho(enlazar.quePasa, { quien: 'Marta', nombre: 'Marta Gil' }));
    await pulsar(enlazar.si);
    await waitFor(() => expect(alEnlazada).toHaveBeenCalledWith(MARTA));
    await waitFor(async () =>
      expect(await marta.loQueLeLlega(id)).toMatchObject({
        nombre: 'Elisa',
        objetivos: [{ texto: 'Leer un evangelio' }],
      }),
    );
  });

  it('si era otra persona, la anterior la suelta y le deja de llegar lo suyo', async () => {
    const id = deDos.servidor.porLaIglesia(YO, 'marta', 'iglesia');
    await marta.ensena(id, SUYA);
    await deDos.guardar(procesoDe(MARTA, PROCESO));
    await deDos.guardar(
      procesoDe(JUAN, { objetivos: [objetivoDe({ id: 'oj', texto: 'Lo de Juan' })] }),
    );
    await deDos.guardar({ ...sinVinculo(JUAN), acompanamientoId: id, miNombre: 'Elisa' });
    montarEnlazar(id);
    await screen.findByText(dicho(enlazar.ya, { nombre: 'Juan' }));
    await waitFor(async () =>
      expect(JSON.stringify(await marta.loQueLeLlega(id))).toContain('Lo de Juan'),
    );
    await pulsar(enlazar.otra);
    await pulsar('Marta Gil');
    await pulsar(enlazar.si);
    await waitFor(async () => {
      const llega = JSON.stringify(await marta.loQueLeLlega(id));
      expect(llega).toContain('Leer un evangelio');
      expect(llega).not.toContain('Lo de Juan');
    });
    expect(await elVinculo(JUAN)).toMatchObject({ acompanamientoId: '' });
  });

  it('se añade a la lista con su nombre, o se termina', async () => {
    const id = deDos.servidor.porLaIglesia(YO, 'marta', 'iglesia');
    await marta.ensena(id, SUYA);
    montarEnlazar(id);
    await pulsar(enlazar.anadir);
    await waitFor(() => expect(alEnlazada).toHaveBeenCalledWith('ficha-de-Marta'));
    expect(alCrear).toHaveBeenCalledTimes(1);
    await pulsar(new RegExp(`^${participar.parar.terminar}`));
    await pulsar(participar.parar.terminarSi);
    await waitFor(() => expect(alVolver).toHaveBeenCalled());
  });
});

// La lista con lo que se lleva de cada una: por dónde van, quién terminó, quién pidió hablar y
// quién participa sin que se sepa quién es. De lo guardado a lo que se ve.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { mioDe, objetivoDe, procesoDe } from '@modules/acompanamiento/__tests__/registrosDeEjemplo';
import type { Etapa } from '@modules/acompanamiento/models/etapas';
import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import es from '@shared/i18n/locales/es.json';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';

import { useNombresPropuestos } from '../hooks/useNombresPropuestos';
import {
  boton,
  cabecera,
  prepararPersonas,
  pulsar,
  verParte,
  type PersonasDePrueba,
} from './fichaMontada';

const mockAjustes = AJUSTES_POR_DEFECTO;
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  ...jest.requireActual<object>('@modules/perfil/hooks/usePerfil'),
  useAjustes: () => ({ data: mockAjustes }),
  usePerfil: () => ({ data: { nombre: 'Ana' } }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
}));
jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  ...jest.requireActual<object>('@shared/services/auth/servicioAutenticacion'),
  tokenAcceso: async (usuarioId: string) => usuarioId,
}));

const { lista, paraBuscar, titulo } = es.personas;
const { etapas, sinEtapa, enlazar, cierres } = es.acompanamiento;

let todo: PersonasDePrueba;
beforeEach(async () => {
  useNombresPropuestos.setState({ seProponen: true, aQuienBuscar: true });
  todo = await prepararPersonas();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const enCamino = async (nombre: string, etapa: Etapa | null, mas = {}): Promise<string> => {
  const id = await todo.ponerPersona(nombre);
  await todo.anotar(procesoDe(id, { pasos: [{ etapa, dia: '2026-11-01' }], ...mas }));
  return id;
};
const conCierre = (nombre: string) =>
  enCamino(nombre, 'servicio', {
    cierre: { dia: '2026-12-01', motivo: 'caminaPorSuCuenta', balance: '', palabras: '' },
  });
const titulos = (): readonly string[] =>
  screen
    .getAllByRole('header')
    .map(({ props }) => [props.accessibilityLabel, props.children].flat(3).find(Boolean) as string);
const seVeBien = (): void => {
  const vistos = interactivosDe(screen.UNSAFE_root);
  expect(sinNombre(vistos)).toEqual([]);
  expect(sinRol(vistos)).toEqual([]);
  expect(demasiadoPequenos(vistos)).toEqual([]);
};
const loQueDice = (nombre: string): string | undefined =>
  screen.getByLabelText(nombre).props.accessibilityValue?.text;

it('sin ningún proceso se queda como estaba: nada de etapas ni de elegir cómo verlas', async () => {
  await todo.ponerPersona('Marta');
  todo.montar();
  expect(await screen.findByLabelText('Marta')).toBeTruthy();
  expect(screen.queryByRole('tab')).toBeNull();
  expect(boton(new RegExp(lista.terminados.titulo))).toBeNull();
});

it('de cada una dice su etapa en palabras, y se pueden ver por etapas en el orden del camino', async () => {
  await enCamino('Teo', 'servicio');
  await enCamino('Luz', 'primerContacto');
  await enCamino('Rosa', null);
  await todo.ponerPersona('Zoe');
  await conCierre('Elisa');
  todo.montar();
  await screen.findByLabelText('Teo');
  expect(loQueDice('Teo')).toBe(etapas.servicio.nombre);
  expect(loQueDice('Zoe')).toBeUndefined();
  seVeBien();

  await verParte(lista.ver.porEtapa);
  expect(titulos()).toEqual([
    titulo,
    paraBuscar.todas,
    etapas.primerContacto.nombre,
    etapas.servicio.nombre,
    sinEtapa,
    lista.sinProceso,
  ]);
  // Debajo de su etapa no hace falta repetirla. Y nada se cuenta ni se compara.
  expect(loQueDice('Teo')).toBeUndefined();
  expect(screen.queryByText(/\d+ (personas|de \d)|%/)).toBeNull();
  seVeBien();

  // Al volver de una ficha se sigue viendo igual.
  await act(async () => void fireEvent.press(screen.getByLabelText('Teo')));
  await cabecera('Teo');
  await pulsar(es.comun.volver);
  expect(await cabecera(etapas.servicio.nombre)).toBeTruthy();
});

it('quien terminó está aparte, plegado, y dice cómo fue', async () => {
  await enCamino('Teo', 'servicio');
  await conCierre('Elisa');
  todo.montar();
  await screen.findByLabelText('Teo');
  expect(screen.queryByLabelText('Elisa')).toBeNull();
  await pulsar(lista.terminados.titulo);
  expect(screen.getByLabelText('Elisa')).toBeTruthy();
  expect(loQueDice('Elisa')).toContain(cierres.caminaPorSuCuenta);
  await act(async () => void fireEvent.press(screen.getByLabelText('Elisa')));
  expect(await cabecera('Elisa')).toBeTruthy();
});

it('arriba, quien pidió hablar y a quien se quiere tener más presente, con una frase cada una', async () => {
  const marta = await enCamino('Marta', 'fundamentos');
  await todo.participa(marta, { hablar: { id: 'h1', dia: '2026-12-28' } });
  const luis = await todo.ponerPersona('Luis');
  await todo.anotar({
    clase: 'atencion',
    personaId: luis,
    desde: '2026-12-20',
    hasta: null,
    motivo: 'Murió su padre',
  });
  await enCamino('Teo', 'servicio', { objetivos: [objetivoDe({ revisar: '2026-12-28' })] });
  todo.montar();
  expect(await screen.findByText(paraBuscar.pidioHablar)).toBeTruthy();
  expect(screen.getByText(paraBuscar.atencion)).toBeTruthy();
  // Por qué se la tiene más presente es de dentro de su ficha.
  expect(screen.queryByText(/su padre/)).toBeNull();
  expect(screen.queryByText(/hace \d|\d+ días|desde el/i)).toBeNull();
  seVeBien();

  // «Ahora no» oculta las ideas, y no a quien lo ha pedido.
  await pulsar(paraBuscar.ocultarNombre);
  await esperarQueSeVaya(() => screen.queryByText(paraBuscar.atencion));
  expect(screen.getByText(paraBuscar.pidioHablar)).toBeTruthy();
  expect(boton(paraBuscar.ocultarNombre)).toBeNull();

  await pulsar(paraBuscar.abrir.replace('{{nombre}}', 'Marta'));
  await cabecera('Marta');
  await pulsar(es.personas.ficha.pideHablar.hablado);
  await pulsar(es.comun.volver);
  await cabecera(titulo);
  await esperarQueSeVaya(() => screen.queryByText(paraBuscar.pidioHablar));
});

it('a quien se apunta escribirle se dice una vez, aunque se la quiera tener más presente', async () => {
  const luis = await todo.ponerPersona('Luis');
  await todo.anotar({
    clase: 'atencion',
    personaId: luis,
    desde: '2026-12-20',
    hasta: null,
    motivo: '',
  });
  todo.montar();
  await pulsar(paraBuscar.queHace.mensaje.replace('{{nombre}}', 'Luis'));
  expect(
    await screen.findByText(paraBuscar.apuntado.mensaje.replace('{{nombre}}', 'Luis')),
  ).toBeTruthy();
  expect(screen.queryByText(new RegExp(paraBuscar.atencion))).toBeNull();
});

it('quien participa y no está en la lista sale discreto, y se dice quién es', async () => {
  await todo.ponerPersona('Marta');
  // Se quitó de la lista, y sigue participando.
  await todo.participa('b5a1f4c2-7f0e-4d2a-9d55-0a5f6c1b2e3d', { nombre: 'Marta G.' });
  todo.montar();
  const fila = enlazar.participa.replace('{{quien}}', 'Marta G.');
  await pulsar(fila);
  await cabecera(enlazar.titulo);
  await pulsar('Marta');
  await pulsar(enlazar.si);
  // A su ficha, y ya no falta nadie.
  await cabecera('Marta');
  const vinculos = (await act(todo.registros)).filter(({ clase }) => clase === 'vinculo');
  const [{ id } = { id: '' }] = (await act(todo.personas)) ?? [];
  expect(vinculos).toContainEqual(expect.objectContaining({ personaId: id }));
  await pulsar(es.comun.volver);
  await cabecera(titulo);
  await esperarQueSeVaya(() => boton(fila));
});

it('a quien ya tiene quien le acompañe no se le cuenta cómo se entra', async () => {
  await todo.ponerPersona('Marta');
  const primera = todo.montar();
  expect(await screen.findByText(es.personas.miProceso.titulo)).toBeTruthy();
  primera.unmount();
  await todo.anotar(mioDe('b5a1f4c2-7f0e-4d2a-9d55-0a5f6c1b2e3d'));
  todo.montar();
  await pulsar(es.miProceso.titulo);
  expect(todo.alSalir.alAbrirMiProceso).toHaveBeenCalled();
  expect(screen.queryByText(es.personas.miProceso.titulo)).toBeNull();
  expect(screen.queryByText(es.personas.miProceso.texto)).toBeNull();
});

it('sin red, la lista se ve igual', async () => {
  const marta = await enCamino('Marta', 'fundamentos');
  await todo.participa(marta, { hablar: { id: 'h1', dia: '2026-12-28' } });
  todo.sinRed();
  todo.montar();
  await waitFor(() => expect(loQueDice('Marta')).toBe(etapas.fundamentos.nombre));
  expect(screen.queryByText(paraBuscar.pidioHablar)).toBeNull();
});

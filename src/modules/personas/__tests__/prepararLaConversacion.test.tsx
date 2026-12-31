// Preparar la próxima conversación, por el camino entero: lo que se elige acaba en los puntos por
// tratar de su cita, y lo que no se puede enseñar no asoma.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { objetivoDe, procesoDe } from '@modules/acompanamiento/__tests__/registrosDeEjemplo';
import { TAREA } from '@modules/agenda/__tests__/enMemoria';
import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import es from '@shared/i18n/locales/es.json';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';

import {
  boton,
  cabecera,
  marcar,
  prepararPersonas,
  pulsar,
  verParte,
  type PersonasDePrueba,
} from './fichaMontada';

const mockAjustes = AJUSTES_POR_DEFECTO;
jest.mock('@modules/perfil/hooks/usePerfil', () => ({
  useAjustes: () => ({ data: mockAjustes }),
  useCopiaEnLaNube: () => ({ encendida: true, soloConWifi: false }),
  useGuardarAjustes: () => ({ error: null, reset: () => undefined, mutate: () => undefined }),
}));
jest.mock('@shared/services/auth/servicioAutenticacion', () => ({
  tokenAcceso: async (usuarioId: string) => usuarioId,
}));

const { ficha, preparar } = es.personas;
const { preguntas } = es.acompanamiento.etapas.primerContacto;

let todo: PersonasDePrueba;
beforeEach(async () => {
  todo = await prepararPersonas();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const prepararCon = async (nombre: string): Promise<void> => {
  todo.montar();
  const suya = await screen.findByLabelText(nombre);
  await act(async () => void fireEvent.press(suya));
  await pulsar(ficha.proxima.preparar);
  await cabecera(preparar.titulo);
};
const cosa = (nombre: string | RegExp) => screen.getByRole('checkbox', { name: nombre });
const puntosDe = async (apunteId: string): Promise<readonly string[]> =>
  (await todo.encuentros())
    .filter((uno) => uno.apunteId === apunteId)
    .flatMap(({ puntos }) => puntos.map(({ texto }) => texto));

it('la primera vez ya hay de qué hablar, y sin cita se ofrece ponerla sin perder lo elegido', async () => {
  await todo.ponerPersona('Marta');
  await prepararCon('Marta');
  // Nada de lo que no hay.
  expect(screen.queryByText(preparar.ultima)).toBeNull();
  expect(screen.queryByText(ficha.compromisos.titulo)).toBeNull();
  const vistos = interactivosDe(screen.UNSAFE_root);
  expect([sinNombre(vistos), sinRol(vistos), demasiadoPequenos(vistos)]).toEqual([[], [], []]);

  await marcar(preguntas.comoLlegaste);
  // También abajo, donde estaría el botón de llevarlo.
  const poner = screen.getAllByRole('button', { name: ficha.proxima.poner });
  expect(poner).toHaveLength(2);
  await act(async () => void fireEvent.press(poner[1]!));
  expect(todo.alSalir.alProponerCita).toHaveBeenCalledWith('Marta');
  expect(boton(preparar.llevarTodo_one)).toBeNull();
  // Leer lo de Marta con su Biblia, y no un texto metido en la aplicación.
  await pulsar('Juan 1:35-42');
  expect(todo.alSalir.alLeer).toHaveBeenCalledWith(expect.objectContaining({ libro: 'JHN' }));
  expect(cosa(preguntas.comoLlegaste).props.accessibilityState).toMatchObject({ checked: true });
});

it('reúne lo de las dos, y lo elegido pasa a los puntos de su cita una sola vez', async () => {
  const marta = await todo.ponerPersona('Marta');
  await todo.anotar(
    procesoDe(marta, {
      objetivos: [
        objetivoDe({ texto: 'Leer a Juan', revisar: '2026-12-20' }),
        objetivoDe({ texto: 'Ir al coro', estado: 'porHablar' }),
      ],
      temas: [{ id: 't1', texto: 'El perdón', desde: '2026-12-01', hasta: null }],
    }),
  );
  await todo.ponerCharla('2026-12-12', {
    notas: 'Está más tranquila.',
    puntos: [
      { id: 'q1', texto: 'Su trabajo', hecho: false },
      { id: 'q2', texto: 'Lo de casa', hecho: true },
    ],
  });
  await todo.ponerApunte({ titulo: 'Buscar un grupo', encargadaA: 'Marta' }, TAREA);
  await todo.ponerPeticion('Por su madre');
  const cita = await todo.ponerApunte({ titulo: 'Café', personas: ['Marta'] });
  await prepararCon('Marta');

  expect(screen.getByText('Está más tranquila.')).toBeTruthy();
  expect(cosa('Su trabajo')).toBeTruthy();
  // Lo que ya se habló no queda pendiente.
  expect(screen.queryByText('Lo de casa')).toBeNull();
  // Lo que falta por hablar, delante de lo que toca mirar.
  const objetivos = screen
    .getAllByRole('checkbox')
    .map(({ props }) => props.accessibilityLabel as string)
    .filter((nombre) => /^(Leer a Juan|Ir al coro)/.test(nombre));
  expect(objetivos).toEqual([
    `Ir al coro. ${es.acompanamiento.estados.porHablar}`,
    `Leer a Juan. ${es.acompanamiento.proceso.fila.mirar.ya}`,
  ]);
  await pulsar('Por su madre');
  expect(todo.alSalir.alAbrirOracion).toHaveBeenCalled();

  await marcar('Su trabajo');
  await marcar(/^Buscar un grupo/);
  await marcar('El perdón');
  // Elegir por error se deshace con otro toque.
  await marcar('El perdón');
  // Lo que se está escribiendo también se lleva, sin tener que añadirlo antes.
  fireEvent.changeText(screen.getByLabelText(preparar.propio.etiqueta), 'Darle las gracias');
  await pulsar(preparar.llevarTodo_other.replace('{{count}}', '3'));

  expect(await screen.findByText(preparar.llevado)).toBeTruthy();
  expect(await puntosDe(cita.id)).toEqual(['Su trabajo', 'Buscar un grupo', 'Darle las gracias']);
  // Ya no se puede llevar otra vez, y se dice dónde está.
  expect(cosa(`Su trabajo. ${preparar.yaEsta}`).props.accessibilityState).toMatchObject({
    disabled: true,
  });
  await pulsar(preparar.verCita);
  expect(todo.alSalir.alAbrirDeLaAgenda).toHaveBeenLastCalledWith(cita.id);
  // Está guardado: al salir no se pregunta nada.
  await pulsar(es.comun.volver);
  await cabecera('Marta');
});

it('con varias citas se propone la de los dos, y se puede elegir otra', async () => {
  await todo.ponerPersona('Marta');
  const reunion = await todo.ponerApunte({
    titulo: 'Reunión de grupo',
    personas: ['Marta', 'Luis', 'Ana'],
  });
  const cafe = await todo.ponerApunte({
    titulo: 'Café',
    personas: ['Marta'],
    fecha: '2027-01-02',
  });
  await prepararCon('Marta');
  await pulsar(`${preparar.cita}: Café`);
  await pulsar(/Reunión de grupo · .* · Con más gente$/);
  await marcar(preguntas.comoLlegaste);
  await pulsar(preparar.llevarTodo_one);
  await screen.findByText(preparar.llevado);
  expect(await puntosDe(reunion.id)).toEqual([preguntas.comoLlegaste]);
  expect(await puntosDe(cafe.id)).toEqual([]);
});

it('si no se puede guardar se dice, y sigue elegido', async () => {
  await todo.ponerPersona('Marta');
  await todo.ponerApunte({ titulo: 'Café', personas: ['Marta'] });
  await prepararCon('Marta');
  await marcar(preguntas.comoLlegaste);
  todo.noCabeMas();
  await pulsar(preparar.llevarTodo_one);
  expect(await screen.findByText(es.errores.guardar)).toBeTruthy();
  expect(cosa(preguntas.comoLlegaste).props.accessibilityState).toMatchObject({ checked: true });
  // Y no se pierde sin preguntar.
  await pulsar(es.comun.volver);
  expect(await screen.findByText(es.salida.titulo)).toBeTruthy();
});

it('de las notas protegidas no asoma nada, ni siquiera que las hay', async () => {
  const marta = await todo.ponerPersona('Marta');
  await prepararCon('Marta');
  const sinNotas = JSON.stringify(screen.toJSON());
  await pulsar(es.comun.volver);
  await todo.anotar({
    clase: 'nota',
    personaId: marta,
    dia: '2026-12-20',
    repasar: '2026-12-29',
    selloId: 'sello',
    sobre: {
      encryptedPayload: 'cerrada',
      encryptionVersion: 1,
      keyId: 'k',
      nonce: 'n',
      contentHash: 'h',
    },
  });
  await todo.releer();
  await verParte(ficha.partes.historia);
  await screen.findByRole('button', { name: es.personas.historia.nota });
  await verParte(ficha.partes.ahora);
  await pulsar(ficha.proxima.preparar);
  await cabecera(preparar.titulo);
  expect(JSON.stringify(screen.toJSON())).toBe(sinNotas);
});

it('lo que ella propone y lo que cuenta también se puede llevar', async () => {
  const marta = await todo.ponerPersona('Marta');
  const cita = await todo.ponerApunte({ titulo: 'Café', personas: ['Marta'] });
  await todo.participa(marta, {
    propuestos: [{ id: 'p1', texto: 'Servir en cocina', dia: '2026-12-27' }],
    avances: [{ id: 'a1', dia: '2026-12-28', texto: 'Hablé con mi hermana.', objetivoId: '' }],
    hablar: { id: 'h1', dia: '2026-12-28' },
  });
  todo.montar();
  const suya = await screen.findByLabelText('Marta');
  await act(async () => void fireEvent.press(suya));
  // Sin camino todavía no se puede acoger, pero sí hablarlo: ya sale elegido.
  await pulsar('Hablarlo antes: Servir en cocina');
  await cabecera(preparar.titulo);
  expect(screen.getByText('Marta quiere hablar contigo')).toBeTruthy();
  expect(cosa(/^Servir en cocina/).props.accessibilityState).toMatchObject({ checked: true });
  await marcar(/^Hablé con mi hermana/);
  await pulsar(preparar.llevarTodo_other.replace('{{count}}', '2'));
  await waitFor(async () =>
    expect(await puntosDe(cita.id)).toEqual(['Hablé con mi hermana.', 'Servir en cocina']),
  );
});

it('con algo ya elegido de fuera, salir no pregunta: no se ha perdido nada', async () => {
  const marta = await todo.ponerPersona('Marta');
  await todo.participa(marta, {
    propuestos: [{ id: 'p1', texto: 'Servir en cocina', dia: '2026-12-27' }],
  });
  todo.montar();
  const suya = await screen.findByLabelText('Marta');
  await act(async () => void fireEvent.press(suya));
  await pulsar('Hablarlo antes: Servir en cocina');
  await cabecera(preparar.titulo);
  await pulsar(es.comun.volver);
  await cabecera('Marta');
});

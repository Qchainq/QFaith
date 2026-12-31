// La ficha de alguien a quien se acompaña, por el camino entero: de lo cifrado en el teléfono a lo
// que se ve, y de lo que se toca a lo que queda guardado.
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { objetivoDe, procesoDe } from '@modules/acompanamiento/__tests__/registrosDeEjemplo';
import { CADA_SEMANA, TAREA } from '@modules/agenda/__tests__/enMemoria';
import { AJUSTES_POR_DEFECTO } from '@modules/perfil/use-cases/gestionPerfil';
import es from '@shared/i18n/locales/es.json';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';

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

const { ficha, historia, verMasDe } = es.personas;
const { partes, camino, objetivos, compromisos, sobre } = ficha;
const { etapas, cierres } = es.acompanamiento;
const SOBRE_MARTA = 'Sobre Marta';

let todo: PersonasDePrueba;
beforeEach(async () => {
  todo = await prepararPersonas();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const abrirA = async (nombre: string): Promise<void> => {
  todo.montar();
  // Arriba puede salir también entre a quienes buscar.
  const suya = await screen.findByLabelText(nombre);
  await act(async () => void fireEvent.press(suya));
  await cabecera(nombre);
};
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

describe('de quien todavía no hay nada', () => {
  it('invita a empezar su camino y a verse, y nada más', async () => {
    await todo.ponerPersona('Marta');
    await abrirA('Marta');
    expect(await cabecera('Un camino con Marta')).toBeTruthy();
    expect(titulos()).toEqual(['Marta', 'Un camino con Marta', ficha.proxima.titulo]);
    seVeBien();

    await pulsar(ficha.proxima.poner);
    expect(todo.alSalir.alProponerCita).toHaveBeenCalledWith('Marta');
    await pulsar(ficha.anotarCharla);
    expect(todo.alSalir.alAnotarCharla).toHaveBeenCalledWith('Marta');
    await pulsar('Pedir por Marta');
    expect(todo.alSalir.alPedirOracion).toHaveBeenCalledWith('Marta');
    // El primer toque lleva a empezarlo de verdad.
    await pulsar(camino.empezar);
    await esperarQueSeVaya(() => screen.queryByText('Un camino con Marta'));
  });

  it('su historia dice qué habrá, sin que falte nada', async () => {
    await todo.ponerPersona('Marta');
    await abrirA('Marta');
    await verParte(partes.historia);
    expect(await screen.findByText(historia.vacia)).toBeTruthy();
    expect(boton(/^Ver solo/)).toBeNull();
  });

  it('lo que no cambia está en su sitio, y no se dice que no participa', async () => {
    await todo.ponerPersona('Marta');
    await abrirA('Marta');
    await verParte(SOBRE_MARTA);
    expect(await screen.findByText(sobre.participarComo.sinInvitar)).toBeTruthy();
    expect(screen.queryByText(/^Cumple/)).toBeNull();
    expect(boton(sobre.terminar)).toBeNull();
    seVeBien();
    await pulsar(ficha.quitar);
    // Sin camino, no se habla de él.
    expect(screen.getByText(ficha.quitarPregunta)).toBeTruthy();
  });
});

describe('ahora', () => {
  it('dice por dónde va, qué viene y qué quedó, y cada cosa se abre en su sitio', async () => {
    const marta = await todo.ponerPersona('Marta');
    await todo.anotar(
      procesoDe(marta, {
        inicio: '2026-03-02',
        pasos: [
          { etapa: 'primerContacto', dia: '2026-03-02' },
          { etapa: 'fundamentos', dia: '2026-09-01' },
        ],
        objetivos: [
          objetivoDe({ texto: 'Orar por la mañana' }),
          objetivoDe({ texto: 'Leer a Juan', deElla: true }),
          objetivoDe({ texto: 'Ir al retiro', estado: 'logrado', logradoEl: '2026-10-01' }),
        ],
        temas: [
          { id: 'orar', texto: 'La oración', desde: '2026-10-01', hasta: null },
          { id: 'perdon', texto: 'El perdón', desde: '2026-04-01', hasta: '2026-08-01' },
        ],
      }),
    );
    const cafe = await todo.ponerApunte({ personas: ['Marta'] });
    await todo.ponerApunte({
      titulo: 'Discipulado',
      personas: ['Marta'],
      fecha: '2027-01-05',
      repeticion: CADA_SEMANA,
      hora: '08:00',
    });
    const suyo = await todo.ponerApunte(
      { titulo: 'Buscar un grupo', encargadaA: 'Marta', fecha: '2027-01-01' },
      TAREA,
    );
    const encuentro = await todo.ponerCharla('2026-12-12');
    const mio = await todo.ponerApunte(
      { titulo: 'Llevarle el libro', acuerdoDe: encuentro.id, fecha: null },
      TAREA,
    );
    const oracion = await todo.ponerPeticion('Por su madre');
    await abrirA('Marta');

    // Por su nombre y sin contar nada: ni cuál es de cuántas, ni cuántos días lleva.
    expect(await screen.findByText(etapas.fundamentos.nombre)).toBeTruthy();
    expect(screen.getByText('Empezó el 2 de marzo de 2026.')).toBeTruthy();
    expect(screen.queryByText(/\d+ (días|meses)|%|\d+ de \d+/)).toBeNull();
    expect(titulos()).toEqual([
      'Marta',
      ficha.proxima.titulo,
      objetivos.titulo,
      ficha.temas.titulo,
      compromisos.titulo,
      '1 oración por Marta',
    ]);
    seVeBien();

    // La próxima, y las demás al pedirlas.
    expect(boton('Discipulado')).toBeNull();
    await pulsar(ficha.proxima.mas_one);
    expect(boton('Discipulado')).toBeTruthy();
    await pulsar(cafe.titulo);
    expect(todo.alSalir.alAbrirDeLaAgenda).toHaveBeenLastCalledWith(cafe.id);

    // Los objetivos que siguen; los logrados ya son historia.
    expect(boton('Orar por la mañana')).toBeTruthy();
    expect(screen.getByText('Lo propuso Marta')).toBeTruthy();
    expect(screen.queryByText('Ir al retiro')).toBeNull();
    expect(boton('La oración')).toBeTruthy();
    expect(screen.queryByText('El perdón')).toBeNull();

    // De los dos, y se sabe de quién es cada uno. Son los de la agenda: marcar aquí es marcar allí.
    expect(screen.getByText('Marta · El viernes')).toBeTruthy();
    expect(screen.getByText('Tú')).toBeTruthy();
    await marcar(suyo.titulo);
    await waitFor(async () =>
      expect((await todo.apuntes()).find(({ id }) => id === suyo.id)?.completadaEn).not.toBeNull(),
    );
    await pulsar(mio.titulo);
    expect(todo.alSalir.alAbrirDeLaAgenda).toHaveBeenLastCalledWith(mio.id);
    await pulsar('Por su madre');
    expect(todo.alSalir.alAbrirOracion).toHaveBeenCalledWith(oracion.id);
  });

  it('si necesita más cuidado se dice por qué, y arriba del todo', async () => {
    const marta = await todo.ponerPersona('Marta');
    await todo.anotar({
      clase: 'atencion',
      personaId: marta,
      desde: '2026-12-20',
      hasta: null,
      motivo: 'Empieza en otro trabajo.',
    });
    await abrirA('Marta');
    expect(await screen.findByText('Empieza en otro trabajo.')).toBeTruthy();
    await pulsar(ficha.atencion.cambiar);
    await esperarQueSeVaya(() => boton(ficha.atencion.cambiar));
  });

  it('un camino terminado se dice con gratitud, y se puede empezar otro', async () => {
    const marta = await todo.ponerPersona('Marta');
    await todo.anotar(
      procesoDe(marta, {
        inicio: '2025-02-01',
        cierre: {
          dia: '2026-06-01',
          motivo: 'caminaPorSuCuenta',
          balance: 'Creció mucho.',
          palabras: '',
        },
      }),
    );
    todo.montar();
    await pulsar(/^Caminos terminados/);
    await pulsar('Marta');
    expect(await cabecera(camino.termino)).toBeTruthy();
    expect(
      screen.getByText(`${cierres.caminaPorSuCuenta}. Fue el 1 de junio de 2026.`),
    ).toBeTruthy();
    expect(boton(camino.otro)).toBeTruthy();
    // Sin camino en marcha no hay objetivos ni temas que poner.
    expect(screen.queryByText(objetivos.titulo)).toBeNull();
    await verParte(SOBRE_MARTA);
    expect(boton('Del 1 de febrero de 2025 al 1 de junio de 2026')).toBeTruthy();
  });
});

describe('si participa', () => {
  const enMarcha = async (): Promise<string> => {
    const marta = await todo.ponerPersona('Marta');
    await todo.anotar(procesoDe(marta, { objetivos: [objetivoDe({ texto: 'Leer a Juan' })] }));
    return marta;
  };

  it('que quiere hablar va lo primero, y «Ya hablamos» lo guarda sin decírselo', async () => {
    const marta = await enMarcha();
    const { id, ella } = await todo.participa(marta, {
      hablar: { id: 'h1', dia: '2026-12-28' },
    });
    await abrirA('Marta');
    expect(await screen.findByText('Marta quiere hablar contigo')).toBeTruthy();
    expect(screen.getByText(ficha.pideHablar.ayer)).toBeTruthy();
    const antes = await ella.loQueLeLlega(id);
    await pulsar(ficha.pideHablar.ponerCita);
    expect(todo.alSalir.alProponerCita).toHaveBeenCalledWith('Marta');
    await pulsar(ficha.pideHablar.hablado);
    await esperarQueSeVaya(() => screen.queryByText('Marta quiere hablar contigo'));
    expect(await todo.registros()).toContainEqual(
      expect.objectContaining({ clase: 'vinculo', hablarAtendido: 'h1' }),
    );
    expect(await ella.loQueLeLlega(id)).toEqual(antes);
  });

  it('lo que propone se acoge con un toque, y es un objetivo como los demás', async () => {
    const marta = await enMarcha();
    await todo.participa(marta, {
      propuestos: [{ id: 'p1', texto: 'Pedir perdón a mi hermana', dia: '2026-12-27' }],
    });
    await abrirA('Marta');
    expect(await screen.findByText(/^Lo propone Marta/)).toBeTruthy();
    await pulsar('Acoger: Pedir perdón a mi hermana');
    await esperarQueSeVaya(() => screen.queryByText(/^Lo propone Marta/));
    expect(boton('Pedir perdón a mi hermana')).toBeTruthy();
    expect(screen.getByText('Lo propuso Marta')).toBeTruthy();
    const proceso = (await todo.registros()).find(({ clase }) => clase === 'proceso');
    expect(proceso).toMatchObject({
      objetivos: [{ texto: 'Leer a Juan' }, { id: 'p1', deElla: true }],
    });
  });

  it('si dice que ya hizo lo suyo se dice, y lo marca quien acompaña', async () => {
    const marta = await enMarcha();
    const encargo = await todo.ponerApunte(
      { titulo: 'Buscar un grupo', encargadaA: 'Marta' },
      TAREA,
    );
    await todo.participa(marta, { hechos: [encargo.id] });
    await abrirA('Marta');
    expect(await screen.findByText('Marta dice que ya lo hizo')).toBeTruthy();
    // Que lo diga no lo marca solo.
    expect((await todo.apuntes())[0]?.completadaEn).toBeNull();
    await marcar(encargo.titulo);
    await waitFor(async () => expect((await todo.apuntes())[0]?.completadaEn).not.toBeNull());
  });

  it('lo que cuenta ella sale en su historia con su nombre, y no como apuntado por ti', async () => {
    const marta = await enMarcha();
    await todo.anotar({
      clase: 'avance',
      personaId: marta,
      dia: '2026-12-10',
      texto: 'Se le ve con ganas.',
      que: 'paso',
      objetivoId: '',
    });
    await todo.participa(marta, {
      avances: [{ id: 'a1', dia: '2026-12-15', texto: 'Hablé con mi hermana.', objetivoId: '' }],
    });
    await abrirA('Marta');
    expect(await screen.findByText('Marta te ha contado algo')).toBeTruthy();
    await verParte(partes.historia);
    expect(await screen.findByText('Hablé con mi hermana.')).toBeTruthy();
    expect(screen.getByText('15 dic · Te lo contó Marta')).toBeTruthy();
    // Lo suyo se lee, y no se abre para cambiarlo. Lo de uno, sí.
    expect(boton('Hablé con mi hermana.')).toBeNull();
    expect(boton('Se le ve con ganas.')).toBeTruthy();
  });

  it('al quitarla se ofrece terminar a la vez, y se termina para las dos', async () => {
    const marta = await enMarcha();
    await todo.participa(marta);
    await abrirA('Marta');
    await verParte(SOBRE_MARTA);
    await screen.findByText(sobre.participarComo.participa);
    await pulsar(ficha.quitar);
    expect(screen.getByText(/^Su ficha y su camino irán a la papelera/)).toBeTruthy();
    await pulsar(ficha.quitarYTerminar);
    await cabecera(es.personas.titulo);
    expect(await todo.personas()).toEqual([]);
    expect(await todo.registros()).toEqual([]);
    expect(todo.entreDos.datos.relaciones[0]?.status).toBe('ended');
  });

  it('sin red no se puede terminar: se dice, la ficha sigue, y se puede quitar igual', async () => {
    const marta = await enMarcha();
    await todo.participa(marta);
    await abrirA('Marta');
    await verParte(SOBRE_MARTA);
    await screen.findByText(sobre.participarComo.participa);
    todo.sinRed();
    await pulsar(ficha.quitar);
    await pulsar(ficha.quitarYTerminar);
    expect(await screen.findByText(ficha.quitarSinTerminar)).toBeTruthy();
    expect(await todo.personas()).toHaveLength(1);
    await pulsar(ficha.quitar);
    await pulsar(ficha.quitarSolo);
    await cabecera(es.personas.titulo);
    expect(await todo.personas()).toEqual([]);
    expect(todo.entreDos.datos.relaciones[0]?.status).toBe('active');
  });
});

describe('su historia', () => {
  it('lo cuenta todo en una línea, de lo último a lo primero, y se abre donde es', async () => {
    const marta = await todo.ponerPersona('Marta');
    await todo.anotar(
      procesoDe(marta, {
        inicio: '2026-03-02',
        puntoDePartida: 'Llegó por una amiga.',
        pasos: [
          { etapa: 'primerContacto', dia: '2026-03-02' },
          { etapa: 'fundamentos', dia: '2026-09-01' },
        ],
        objetivos: [
          objetivoDe({
            texto: 'Leer a Juan',
            estado: 'logrado',
            acordadoEl: '2026-04-10',
            logradoEl: '2026-11-20',
          }),
        ],
      }),
    );
    const charla = await todo.ponerCharla('2026-10-05', { notas: 'Habló de su trabajo.' });
    await todo.ponerApunte(
      { titulo: 'Traer su Biblia', acuerdoDe: charla.id, encargadaA: 'Marta' },
      TAREA,
    );
    const viaje = await todo.ponerPeticion('Por su viaje');
    await todo.responder(viaje.id);
    await todo.anotar({
      clase: 'nota',
      personaId: marta,
      dia: '2026-10-06',
      repasar: null,
      selloId: 'sello',
      sobre: {
        encryptedPayload: 'cerrada',
        encryptionVersion: 1,
        keyId: 'k',
        nonce: 'n',
        contentHash: 'h',
      },
    });
    await abrirA('Marta');
    await verParte(partes.historia);
    await screen.findByText(historia.inicio);

    const orden = interactivosDe(screen.UNSAFE_root)
      .filter(({ rol }) => rol === 'button')
      .map(({ nombre }) => nombre);
    const deElla = [
      'Por su viaje',
      'Leer a Juan',
      historia.nota,
      'Charla con Marta',
      etapas.fundamentos.nombre,
      'Leer a Juan',
      historia.inicio,
    ];
    expect(orden.filter((nombre) => deElla.includes(nombre))).toEqual(deElla);
    expect(screen.getByText('Llegó por una amiga.')).toBeTruthy();
    expect(screen.getByText('Marta: Traer su Biblia')).toBeTruthy();
    expect(screen.getByText('20 nov · Lo logró')).toBeTruthy();
    expect(screen.queryByText(/hace|días/)).toBeNull();
    seVeBien();

    await pulsar('Charla con Marta');
    expect(todo.alSalir.alAbrirDeLaAgenda).toHaveBeenLastCalledWith(`encuentro:${charla.id}`);

    // Solo una clase de cosas, y vuelta a todo.
    await pulsar(`${historia.solo}: ${historia.partes.oraciones}`);
    expect(screen.queryByText(historia.inicio)).toBeNull();
    await pulsar('Por su viaje');
    expect(todo.alSalir.alAbrirOracion).toHaveBeenCalledWith(viaje.id);
    await pulsar(`${historia.solo}: ${historia.todo}`);
    expect(screen.getByText(historia.inicio)).toBeTruthy();
  });

  it('con mucha, se ven las últimas y las demás al pedirlas; y al volver sigue donde iba', async () => {
    await todo.ponerPersona('Marta');
    for (let cual = 0; cual < 24; cual += 1) {
      const mes = String((cual % 12) + 1).padStart(2, '0');
      await todo.ponerCharla(`${cual < 12 ? 2025 : 2026}-${mes}-10`, { titulo: `Té ${cual}` });
    }
    await abrirA('Marta');
    await verParte(partes.historia);
    expect(await screen.findByRole('button', { name: 'Té 23' })).toBeTruthy();
    expect(boton('Té 0')).toBeNull();
    await pulsar(verMasDe.replace('{{que}}', partes.historia));
    expect(boton('Té 0')).toBeTruthy();
    // Repartida en dos años, por años.
    expect(await cabecera('2025')).toBeTruthy();
    // Abrir algo encima y volver: se sigue mirando lo mismo.
    await pulsar(es.personas.editar);
    await pulsar(es.comun.cerrar);
    expect(await screen.findByRole('button', { name: 'Té 0' })).toBeTruthy();
  });
});

it('de otra persona no se sigue donde se dejó la anterior', async () => {
  await todo.ponerPersona('Marta');
  await todo.ponerPersona('Julián');
  await abrirA('Marta');
  await verParte(partes.historia);
  await pulsar(es.comun.volver);
  await pulsar('Julián');
  expect(await cabecera('Un camino con Julián')).toBeTruthy();
});

it('con un nombre largo no se parte ninguna palabra: se dice de otra manera', async () => {
  await todo.ponerPersona('Maximiliano Restrepo');
  await abrirA('Maximiliano Restrepo');
  expect(screen.getByText(partes.susDatos)).toBeTruthy();
  expect(screen.getByRole('tab', { name: 'Sobre Maximiliano' })).toBeTruthy();
});

it('si antes viene una de muchos, también se ve la de los dos', async () => {
  await todo.ponerPersona('Marta');
  await todo.ponerApunte({
    titulo: 'Grupo',
    fecha: '2026-12-30',
    personas: ['Marta', 'Luis', 'Ana'],
  });
  await todo.ponerApunte({
    titulo: 'Coro',
    fecha: '2026-12-31',
    personas: ['Marta', 'Luis', 'Ana'],
  });
  await todo.ponerApunte({ titulo: 'Café', fecha: '2027-01-02', personas: ['Marta'] });
  await abrirA('Marta');
  expect(await screen.findByRole('button', { name: 'Grupo' })).toBeTruthy();
  expect(boton('Café')).toBeTruthy();
  expect(boton('Coro')).toBeNull();
  await pulsar(ficha.proxima.mas_one);
  expect(boton('Coro')).toBeTruthy();
});

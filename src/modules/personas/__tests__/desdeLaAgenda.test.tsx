// La vuelta: de una cita, o de lo que se habló, a la ficha de con quién era.
import { screen } from '@testing-library/react-native';

import { claveDeAcompanar } from '@modules/acompanamiento/models/claves';
import { claveDeEncuentro } from '@modules/agenda/models/clave';
import { AgendaContenedor } from '@modules/agenda/screens/AgendaContenedor';
import es from '@shared/i18n/locales/es.json';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';

import { proceso } from './deAcompanar';
import { boton, HOY, prepararPersonas, pulsar } from './fichaMontada';

const { agenda } = es;
const avanceDe = (nombre: string): string =>
  agenda.encuentro.avanceDe.replace('{{nombre}}', nombre);

let app: Awaited<ReturnType<typeof prepararPersonas>>;
const alAbrirPersona = jest.fn();

beforeEach(async () => {
  alAbrirPersona.mockClear();
  app = await prepararPersonas();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const sinIglesia = { misIglesias: async () => [], misMembresias: async () => [] } as never;
const enLaAgenda = (clave: string) =>
  app.montarOtra(
    <AgendaContenedor
      repositorioIglesia={sinIglesia}
      porSeguir={{ clave }}
      alAbrirFuera={jest.fn()}
      alAbrirPersona={alAbrirPersona}
    />,
  );
const cita = (personas: readonly string[], mas = {}) =>
  app.ponerApunte({ titulo: 'Café', fecha: HOY, personas: [...personas], ...mas });

it('de quien tiene ficha se va a ella; quien no la tiene se queda en su nombre', async () => {
  const marta = await app.ponerPersona('Marta Ruiz');
  const { id } = await cita(['Marta', 'Julián']);
  enLaAgenda(id);
  await pulsar('Marta');
  expect(alAbrirPersona).toHaveBeenCalledWith(marta);
  expect(screen.getByText('Julián')).toBeTruthy();
  expect(boton('Julián')).toBeNull();
  // Todavía no se ha hablado de nada.
  expect(boton(avanceDe('Marta'))).toBeNull();
});

it('si podría ser de varias no se adivina cuál', async () => {
  await app.ponerPersona('Marta Ruiz');
  await app.ponerPersona('Marta Soto');
  const { id } = await cita(['Marta']);
  enLaAgenda(id);
  expect(await screen.findByText('Marta')).toBeTruthy();
  expect(boton('Marta')).toBeNull();
});

it('de una reunión de muchos, los nombres van en una línea y se abren al pedirlo', async () => {
  const luis = await app.ponerPersona('Luis');
  const { id } = await cita(['Ana', 'Luis', 'Marta', 'Julián']);
  enLaAgenda(id);
  await pulsar(`${agenda.escribir.personas}: Ana, Luis, Marta, Julián`);
  expect(boton('Ana')).toBeNull();
  await pulsar('Luis');
  expect(alAbrirPersona).toHaveBeenCalledWith(luis);
});

it('escrito lo que se habló, se puede apuntar un avance de quien camina con uno', async () => {
  const marta = await app.ponerPersona('Marta');
  await app.ponerPersona('Luis');
  await app.anotar(proceso({ personaId: marta }));
  const charla = await app.ponerCharla('2026-12-20', {
    personas: ['Marta', 'Luis'],
    notas: 'Leyeron juntos.',
  });
  enLaAgenda(claveDeEncuentro(charla.id));
  await pulsar(avanceDe('Marta'));
  expect(alAbrirPersona).toHaveBeenCalledWith(
    claveDeAcompanar({ que: 'avance', de: marta, id: null }),
  );
  // Con Luis no se camina: nada le invita a empezar desde aquí.
  expect(boton(avanceDe('Luis'))).toBeNull();
  await pulsar('Luis');
  expect(alAbrirPersona).toHaveBeenCalledTimes(2);
});

it('de una cita ya pasada también, y de una reunión de muchos no', async () => {
  const marta = await app.ponerPersona('Marta');
  await app.anotar(proceso({ personaId: marta }));
  const { id } = await cita(['Marta']);
  const deMuchos = await cita(['Marta', 'Luis', 'Ana'], { titulo: 'Grupo' });
  for (const apunteId of [id, deMuchos.id]) {
    await app.ponerCharla(HOY, { apunteId, notas: 'Hablaron largo.' });
  }
  const vista = enLaAgenda(id);
  expect(await screen.findByRole('button', { name: avanceDe('Marta') })).toBeTruthy();
  vista.unmount();

  enLaAgenda(deMuchos.id);
  expect(await screen.findByText('Hablaron largo.')).toBeTruthy();
  await esperarQueSeVaya(() => boton(avanceDe('Marta')));
});

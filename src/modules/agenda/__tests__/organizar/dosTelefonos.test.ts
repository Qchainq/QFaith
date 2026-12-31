// El mismo horario, la misma semana y el mismo día en dos teléfonos.
import {
  prepararCuenta,
  USUARIO,
  type Aparato,
} from '@modules/borradores/__tests__/formulariosDePrueba';
import { clavesDerivadas, claveDeDominio } from '@shared/services/keys/servicioClaves';

import {
  esquemaOrganizacion,
  HORARIO_SUPUESTO,
  MI_INICIO_SUPUESTO,
  SIN_RETRATO,
  type ContenidoDiaPreparado,
  type ContenidoHorario,
  type ContenidoMiInicio,
  type ContenidoOrganizacion,
  type ContenidoSemana,
} from '../../models/organizacion';
import { crearRepositorioOrganizacion } from '../../repositories/repositorioOrganizacion';
import {
  juntarOrganizacion,
  juntarOrganizacionDeOtroTelefono,
} from '../../use-cases/organizar/juntarOrganizacion';
import { LUNES, MARTES } from './deEjemplo';

let telefono: Aparato;
let tableta: Aparato;

const delAparato = (aparato: Aparato) => ({
  ...aparato,
  usuarioId: USUARIO,
  clave: () => claveDeDominio('agenda'),
  claveHash: () => clavesDerivadas().claveHash,
});
const repo = (aparato: Aparato) => crearRepositorioOrganizacion(delAparato(aparato));
const igualar = async (): Promise<void> => {
  for (const aparato of [telefono, tableta, tableta, telefono]) {
    await aparato.motor.sincronizar();
    await juntarOrganizacionDeOtroTelefono(delAparato(aparato));
  }
};
const enCadaUno = (cual: ContenidoOrganizacion) =>
  Promise.all(
    [telefono, tableta].map(async (aparato) =>
      esquemaOrganizacion.parse(await repo(aparato).obtener(repo(aparato).idDe(cual))),
    ),
  );
const porDecidir = () =>
  Promise.all(
    [telefono, tableta].map(async ({ motor }) => (await motor.conflictosPendientes()).length),
  );

beforeEach(async () => {
  const estrenar = await prepararCuenta();
  telefono = await estrenar('telefono');
  tableta = await estrenar('tableta');
});

const cambiarHorario = (aparato: Aparato, cambios: Partial<ContenidoHorario>) =>
  repo(aparato).cambiar(HORARIO_SUPUESTO, (antes) => ({ ...antes, ...cambios }));

it('hay un solo horario, aunque se cambie muchas veces y muy seguido', async () => {
  const [uno, otro] = await Promise.all([
    cambiarHorario(telefono, { descanso: 1 }),
    cambiarHorario(telefono, { respiro: 15 }),
  ]);
  expect(uno.id).toBe(otro.id);
  expect(otro).toMatchObject({ descanso: 1, respiro: 15 });
  expect((await repo(telefono).leer()).todos).toHaveLength(1);
});

it('cada teléfono cambia una cosa del horario: valen las dos', async () => {
  await cambiarHorario(telefono, { respiro: 10 });
  await igualar();
  await cambiarHorario(telefono, {
    jornadas: HORARIO_SUPUESTO.jornadas.map((jornada, i) => (i === 5 ? null : jornada)),
  });
  await cambiarHorario(tableta, {
    descanso: 7,
    jornadas: HORARIO_SUPUESTO.jornadas.map((jornada, i) =>
      i === 0 ? { desde: '10:00', hasta: '14:00' } : jornada,
    ),
  });

  await igualar();

  expect(await porDecidir()).toEqual([0, 0]);
  const [aqui, alli] = await enCadaUno(HORARIO_SUPUESTO);
  expect(alli).toEqual(aqui);
  expect(aqui).toMatchObject({ respiro: 10, descanso: 7 });
  expect(aqui?.clase === 'horario' && [aqui.jornadas[0], aqui.jornadas[5]]).toEqual([
    { desde: '10:00', hasta: '14:00' },
    null,
  ]);
});

it('si los dos cambian lo mismo y no igual, decide la persona', async () => {
  await cambiarHorario(telefono, {});
  await igualar();
  await cambiarHorario(telefono, { descanso: 1 });
  await cambiarHorario(tableta, { descanso: 6 });

  await igualar();

  expect((await porDecidir()).some((cuantos) => cuantos > 0)).toBe(true);
});

it('lo importante de un día, elegido en los dos, se queda todo', async () => {
  const dia: ContenidoDiaPreparado = {
    clase: 'dia',
    dia: LUNES,
    importantes: ['a'],
    preparado: false,
    repasado: false,
  };
  await repo(telefono).cambiar(dia, (antes) => antes);
  await igualar();
  await repo(telefono).cambiar(dia, (antes) => ({ ...antes, importantes: ['a', 'b'] }));
  await repo(tableta).cambiar(dia, (antes) => ({
    ...antes,
    importantes: ['a', 'c'],
    preparado: true,
    repasado: false,
    aSabiendas: ['x|y'],
  }));

  await igualar();

  expect(await porDecidir()).toEqual([0, 0]);
  const [aqui] = await enCadaUno(dia);
  expect(aqui).toMatchObject({ preparado: true, aSabiendas: ['x|y'] });
  expect(aqui?.clase === 'dia' && [...aqui.importantes].sort()).toEqual(['a', 'b', 'c']);
});

it('una semana preparada en los dos guarda lo que se apuntó en cada uno', () => {
  const semana = (cambios: Partial<ContenidoSemana>): ContenidoSemana => ({
    clase: 'semana',
    lunes: LUNES,
    preparadaEl: null,
    apuntes: [],
    ...cambios,
  });
  const junta = (aqui: ContenidoSemana, alli: ContenidoSemana) =>
    juntarOrganizacion({ antes: semana({}), aqui, alli });
  expect(
    junta(
      semana({ preparadaEl: LUNES, apuntes: ['x'] }),
      semana({ preparadaEl: MARTES, apuntes: ['y'] }),
    ),
  ).toEqual(semana({ preparadaEl: MARTES, apuntes: ['x', 'y'] }));
});

it('Inicio cambiado en los dos se junta sin preguntar: son ajustes, y no hay nada escrito', async () => {
  const cambiar = (aparato: Aparato, cambio: Partial<ContenidoMiInicio>) =>
    repo(aparato).cambiar(MI_INICIO_SUPUESTO, (antes) => ({ ...antes, ...cambio }));
  await cambiar(telefono, { experiencia: 'espiritual' });
  await igualar();
  await cambiar(telefono, { experiencia: 'liderazgo', ritmo: 'breve', rapidos: ['gasto'] });
  await cambiar(tableta, { experiencia: 'discipulado', accesos: ['diario'] });

  await igualar();

  expect(await porDecidir()).toEqual([0, 0]);
  const [aqui, alli] = await enCadaUno(MI_INICIO_SUPUESTO);
  expect(alli).toEqual(aqui);
  expect(aqui).toMatchObject({ ritmo: 'breve', accesos: ['diario'], rapidos: ['gasto'] });
  expect(['liderazgo', 'discipulado']).toContain(aqui?.clase === 'inicio' && aqui.experiencia);
});

describe('la foto', () => {
  const poner = (aparato: Aparato, foto: string | null) =>
    repo(aparato).cambiar(SIN_RETRATO, (antes) => ({ ...antes, foto }));
  const enLosDos = async () =>
    (await enCadaUno(SIN_RETRATO)).map((uno) => uno.clase === 'retrato' && uno.foto);

  it('puesta o quitada en uno, en el otro también', async () => {
    await poner(telefono, 'Primera');
    await igualar();
    expect(await enLosDos()).toEqual(['Primera', 'Primera']);
    await poner(tableta, null);
    await igualar();
    expect(await enLosDos()).toEqual([null, null]);
    expect(await porDecidir()).toEqual([0, 0]);
  });

  it('la misma puesta en los dos antes de verse no es una pregunta', async () => {
    await Promise.all([poner(telefono, 'Primera'), poner(tableta, 'Primera')]);
    await igualar();
    expect(await porDecidir()).toEqual([0, 0]);
    expect(await enLosDos()).toEqual(['Primera', 'Primera']);
  });

  it('quitada en uno y cambiada en el otro, se queda la que hay', async () => {
    await poner(telefono, 'Primera');
    await igualar();
    await poner(telefono, null);
    await poner(tableta, 'Segunda');
    await igualar();
    expect(await porDecidir()).toEqual([0, 0]);
    expect(await enLosDos()).toEqual(['Segunda', 'Segunda']);
  });

  it.each([
    ['cambiada', 'Primera'],
    ['puesta por primera vez', null],
  ])('%s en los dos con dos distintas, ninguna se pierde: decide la persona', async (_, antes) => {
    if (antes !== null) {
      await poner(telefono, antes);
      await igualar();
    }
    await poner(telefono, 'Segunda');
    await poner(tableta, 'Tercera');
    await igualar();
    expect((await porDecidir()).some((cuantos) => cuantos > 0)).toBe(true);
    expect((await enLosDos()).every((foto) => foto === 'Segunda' || foto === 'Tercera')).toBe(true);
  });
});

it('dos cosas distintas no se juntan', () => {
  const dia: ContenidoDiaPreparado = {
    clase: 'dia',
    dia: LUNES,
    importantes: [],
    preparado: false,
    repasado: false,
  };
  expect(juntarOrganizacion({ antes: dia, aqui: dia, alli: HORARIO_SUPUESTO })).toBeNull();
});

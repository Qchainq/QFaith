// Los temas de lo mismo puestos en dos teléfonos: se juntan solos, y nadie tiene que elegir
// entre dos listas que no le dicen nada.
import {
  prepararCuenta,
  USUARIO,
  type Aparato,
} from '@modules/borradores/__tests__/formulariosDePrueba';
import { claveDeDominio } from '@shared/services/keys/servicioClaves';

import type { Tema } from '../models/biblioteca';
import { crearRepositorioBiblioteca } from '../repositories/repositorioBiblioteca';
import { juntarTemas, juntarTemasDeOtroTelefono } from '../use-cases/juntarCorrecciones';

const ENTRADA = { origen: 'diario', id: '11111111-1111-4111-8111-111111111111' } as const;
const OTRA = { origen: 'oracion', id: '22222222-2222-4222-8222-222222222222' } as const;

let telefono: Aparato;
let tableta: Aparato;

const fichas = (aparato: Aparato) =>
  crearRepositorioBiblioteca({
    ...aparato,
    usuarioId: USUARIO,
    claveBiblioteca: () => claveDeDominio('bibliotecaVida'),
  });
const igualar = async (): Promise<void> => {
  for (const aparato of [telefono, tableta, tableta, telefono]) {
    await aparato.motor.sincronizar();
    await juntarTemasDeOtroTelefono({
      ...aparato,
      usuarioId: USUARIO,
      clave: () => claveDeDominio('bibliotecaVida'),
    });
  }
};
/** Los de la entrada en cada uno, y cuánto queda por decidir. */
const comoQuedan = () =>
  Promise.all(
    [telefono, tableta].map(async (aparato) => ({
      temas: (await fichas(aparato).listar()).correcciones.find(
        ({ origenId }) => origenId === ENTRADA.id,
      )?.temas,
      porDecidir: (await aparato.motor.conflictosPendientes()).length,
    })),
  );
const enLosDos = (temas: readonly Tema[] | undefined) => [
  { temas, porDecidir: 0 },
  { temas, porDecidir: 0 },
];

beforeEach(async () => {
  const estrenar = await prepararCuenta();
  telefono = await estrenar('telefono');
  tableta = await estrenar('tableta');
});

it('cada tema vale lo que hizo quien lo cambió', () => {
  expect(juntarTemas([], ['familia'], ['fe'])).toEqual(['fe', 'familia']);
  expect(juntarTemas(['familia', 'fe'], ['fe'], ['familia', 'fe', 'gozo'])).toEqual(['fe', 'gozo']);
  expect(juntarTemas(['familia'], [], [])).toEqual([]);
});

it('lo que se pone en uno llega al otro', async () => {
  await fichas(telefono).corregir(ENTRADA, ['familia']);
  await igualar();
  expect(await comoQuedan()).toEqual(enLosDos(['familia']));
});

it('los dos la corrigen por primera vez sin verse, y se suma', async () => {
  await fichas(telefono).corregir(ENTRADA, ['familia']);
  await fichas(tableta).corregir(ENTRADA, ['perdon']);
  await fichas(tableta).corregir(OTRA, ['gozo']);
  await igualar();
  expect(await comoQuedan()).toEqual(enLosDos(['perdon', 'familia']));
});

it('el que se quita en uno no lo devuelve el otro', async () => {
  await fichas(telefono).corregir(ENTRADA, ['familia', 'fe']);
  await igualar();
  await fichas(telefono).corregir(ENTRADA, ['fe']);
  await fichas(tableta).corregir(ENTRADA, ['familia', 'fe', 'gozo']);
  await igualar();
  expect(await comoQuedan()).toEqual(enLosDos(['fe', 'gozo']));
});

it.each(['telefono', 'tableta'])(
  'si en uno se eligen y en el otro se dejan solos, se queda lo elegido (se eligen en: %s)',
  async (donde) => {
    await fichas(telefono).corregir(ENTRADA, ['familia']);
    await igualar();
    const [quienElige, quienLosDeja] =
      donde === 'telefono' ? [telefono, tableta] : [tableta, telefono];
    await fichas(quienLosDeja).volverALosSuyos(ENTRADA);
    await fichas(quienElige).corregir(ENTRADA, ['esperanza']);
    await igualar();
    expect(await comoQuedan()).toEqual(enLosDos(['esperanza']));
  },
);

it('y si en los dos se dejan solos, solos', async () => {
  await fichas(telefono).corregir(ENTRADA, ['familia']);
  await igualar();
  await fichas(telefono).volverALosSuyos(ENTRADA);
  await fichas(tableta).volverALosSuyos(ENTRADA);
  await igualar();
  expect(await comoQuedan()).toEqual(enLosDos(undefined));
  // Y se puede volver a corregir después.
  await fichas(tableta).corregir(ENTRADA, ['gozo']);
  await igualar();
  expect(await comoQuedan()).toEqual(enLosDos(['gozo']));
});

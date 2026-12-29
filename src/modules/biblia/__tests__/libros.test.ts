// En qué parte de la Biblia va cada libro.
import { LIBROS_COMUNES, PARTES, porPartes } from '../models/libros';

const enLinea = (codigos: readonly string[]): readonly string[] =>
  porPartes(codigos.map((codigo) => ({ codigo }))).map(
    ({ parte, libros }) => `${parte}: ${libros.map(({ codigo }) => codigo).join(' ')}`,
  );

it('los sesenta y seis tienen su parte, y ninguno está en dos', () => {
  const repartidos = Object.values(PARTES).flat();
  expect(repartidos).toHaveLength(66);
  expect([...repartidos].sort()).toEqual(LIBROS_COMUNES.map(({ codigo }) => codigo).sort());
});

it('se juntan en el orden en que los trae la traducción', () => {
  expect(enLinea(['GEN', 'EXO', 'JOB', 'PSA', 'ISA'])).toEqual([
    'ley: GEN EXO',
    'poesia: JOB PSA',
    'profetasMayores: ISA',
  ]);
  expect(enLinea(['MAT', 'ACT', 'ROM', 'HEB', 'REV'])).toEqual([
    'evangelios: MAT',
    'historia: ACT',
    'cartasDePablo: ROM',
    'otrasCartas: HEB',
    'profecia: REV',
  ]);
});

it('uno que las demás no traen sale igual', () => {
  expect(enLinea(['GEN', 'TOB'])).toEqual(['ley: GEN', 'otros: TOB']);
});

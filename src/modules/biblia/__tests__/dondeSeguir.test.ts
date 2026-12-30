// Qué se ha leído de un libro, y por dónde se sigue.
import {
  capitulosLeidos,
  claveDeNotaNueva,
  lugarDeClave,
  notasDeVersiculo,
  porDondeEmpezar,
  porDondeSeguir,
  versiculoDeClave,
  type Capitulo,
  type Marcador,
} from '../models/biblia';

const marcador = (
  libro: string,
  capitulo: number,
  { traduccionId = 't1', versiculo = null }: Partial<Marcador> = {},
): Marcador => ({
  id: [traduccionId, libro, capitulo, versiculo].join('-'),
  traduccionId,
  libro,
  capitulo,
  versiculo,
  creadoEn: '2026-08-01T10:00:00.000Z',
});

it('lo leído de un libro vale en cualquier traducción, y un favorito no es haberlo leído', () => {
  const marcadores = [
    marcador('RUT', 4),
    marcador('RUT', 1, { traduccionId: 't2' }),
    marcador('RUT', 3, { versiculo: 7 }),
    marcador('JHN', 2),
  ];
  expect([...capitulosLeidos(marcadores, 'RUT')]).toEqual([4, 1]);
  expect(capitulosLeidos(marcadores, 'GEN').size).toBe(0);
});

describe('por dónde se propone empezar', () => {
  const propone = (...codigos: readonly string[]) => {
    const lugar = porDondeEmpezar(codigos.map((codigo) => ({ codigo })));
    return lugar === null ? null : `${lugar.libro} ${lugar.capitulo}, ${lugar.porque}`;
  };

  it('por Marcos, por Juan si no lo trae, y si no por el primero que haya', () => {
    expect(propone('GEN', 'JHN', 'MRK')).toBe('MRK 1, elMasCorto');
    expect(propone('GEN', 'JHN')).toBe('JHN 1, laVidaDeJesus');
    expect(propone('RUT', 'OBA')).toBe('RUT 1, elPrimero');
  });

  it('sin libros no propone nada', () => {
    expect(propone()).toBeNull();
  });
});

describe('por dónde se sigue', () => {
  const libros = [
    { codigo: 'RUT', capitulos: 4 },
    { codigo: 'JHN', capitulos: 21 },
  ];
  const sigue = (ultimo: Capitulo | null, marcadores: readonly Marcador[] = []) => {
    const lugar = porDondeSeguir({ traduccionId: 't1', libros, ultimo, marcadores });
    return lugar === null ? null : `${lugar.traduccionId} ${lugar.libro} ${lugar.capitulo}`;
  };

  it('en lo último que se tuvo abierto', () => {
    expect(sigue({ libro: 'RUT', capitulo: 2 })).toBe('t1 RUT 2');
  });

  it('si ya se dio por leído, en lo siguiente, aunque sea otro libro', () => {
    const deOtra = { traduccionId: 't2' };
    expect(sigue({ libro: 'RUT', capitulo: 2 }, [marcador('RUT', 2, deOtra)])).toBe('t1 RUT 3');
    expect(sigue({ libro: 'RUT', capitulo: 4 }, [marcador('RUT', 4)])).toBe('t1 JHN 1');
  });

  it('acabada la Biblia, donde se acabó', () => {
    expect(sigue({ libro: 'JHN', capitulo: 21 }, [marcador('JHN', 21)])).toBe('t1 JHN 21');
  });

  it('sin haber abierto nada, o si esta traducción no trae ese libro, en ningún sitio', () => {
    expect(sigue(null)).toBeNull();
    expect(sigue({ libro: 'TOB', capitulo: 1 })).toBeNull();
  });
});

it('la clave de una nota que se está escribiendo dice de qué versículo es', () => {
  const lugar = { traduccionId: 't1', libro: 'RUT', capitulo: 2 };
  const deUno = claveDeNotaNueva(lugar, 4);
  const delCapitulo = claveDeNotaNueva(lugar, null);
  expect([lugarDeClave(deUno), versiculoDeClave(deUno)]).toEqual([lugar, 4]);
  expect([lugarDeClave(delCapitulo), versiculoDeClave(delCapitulo)]).toEqual([lugar, null]);
});

it('las notas de un versículo son las que lo nombran, no las del capítulo entero', () => {
  const nota = (versiculoInicio: number | null, versiculoFin: number | null = null) => ({
    libro: 'RUT',
    capitulo: 2,
    versiculoInicio,
    versiculoFin,
  });
  const [deTodo, deUno, deVarios] = [nota(null), nota(4), nota(3, 5)] as const;
  expect(notasDeVersiculo([deTodo, deUno, deVarios], 4)).toEqual([deUno, deVarios]);
  expect(notasDeVersiculo([deTodo, deUno, deVarios], 5)).toEqual([deVarios]);
  expect(notasDeVersiculo([deTodo, deUno, deVarios], 9)).toEqual([]);
});

// Lo que enseñan las pantallas de un acompañamiento entre dos.
import type { ALaQueAcompano, HojaDeQuienEsAcompanado, QuienMeAcompana } from '../models/hojas';
import { sinNadaMio, type Mio, type RespuestaAObjetivo } from '../models/registros';
import { loQueEnseno, resumenDeHoja } from '../use-cases/hojas';
import {
  codigoEscrito,
  comoLlega,
  comoParticipa,
  estaHecho,
  loQueCuenta,
  losMios,
  misAvances,
  misObjetivos,
  quienPuedeSer,
} from '../use-cases/participar';
import { AHORA } from './dosPersonas';
import { vinculoDe } from './registrosDeEjemplo';

const CUANDO = '2026-12-01T12:00:00.000Z';
const NADA: HojaDeQuienEsAcompanado = {
  nombre: 'Marta',
  respuestas: [],
  propuestos: [],
  avances: [],
  hechos: [],
  hablar: null,
};
const comun = {
  otraPersonaId: 'otra',
  iglesiaId: null,
  desde: CUANDO,
  publicaBase64: 'publica',
  miResumen: null,
  hoja: null,
  ilegible: false,
};
const conElla = (mas: Partial<ALaQueAcompano> = {}): ALaQueAcompano => ({
  ...comun,
  id: 'a1',
  soyMentor: true,
  invitacionId: null,
  ...mas,
});
const conmigo = (mas: Partial<QuienMeAcompana> = {}): QuienMeAcompana => ({
  ...comun,
  id: 'a1',
  soyMentor: false,
  ...mas,
});
const mioDe = (mas: Partial<Mio> = {}): Mio => ({
  ...sinNadaMio('a1', { quien: 'Elisa', desde: '2026-12-01', miNombre: 'Marta' }),
  id: 'mio',
  creadoEn: CUANDO,
  actualizadoEn: CUANDO,
  ...mas,
});
const respuesta = (mas: Partial<RespuestaAObjetivo> = {}): RespuestaAObjetivo => ({
  id: 'r1',
  objetivoId: 'o1',
  vuelta: 1,
  respuesta: 'acepto',
  dia: '2026-12-20',
  nota: '',
  ...mas,
});
const objetivo = {
  id: 'o1',
  texto: 'Leer un evangelio',
  estado: 'propuesto',
  vuelta: 1,
  revisar: null,
} as const;

describe('el código que se escribe', () => {
  it.each([
    ['ABCD2345', 'ABCD2345'],
    ['abcd-2345', 'ABCD2345'],
    ['  ab cd 23 45 ', 'ABCD2345'],
    ['Instálala, entra en Perfil y escribe este código: ABCD-2345', 'ABCD2345'],
    ['Escribe este código: ABCD2345.', 'ABCD2345'],
  ])('«%s»', (escrito, codigo) => {
    expect(codigoEscrito(escrito)).toBe(codigo);
  });

  it.each(['', 'ABCD234', 'ABCD23456', 'ABCD-2340', 'ILOVE234', 'Te invito a la aplicación'])(
    'en «%s» no hay ninguno',
    (escrito) => {
      expect(codigoEscrito(escrito)).toBeNull();
    },
  );
});

describe('cómo está la participación', () => {
  const invitacion = { id: 'i1', codigo: 'ABCD2345', vence: '2027-01-02T00:00:00.000Z' };

  it('sin invitar, con el código dado, caducado, y sin terminar de hacer', () => {
    const con = (mas: Parameters<typeof vinculoDe>[1]) =>
      comoParticipa(vinculoDe('p', mas), [], AHORA).que;
    expect(con({})).toBe('sinInvitar');
    expect(con({ invitacion })).toBe('invitada');
    expect(con({ invitacion: { ...invitacion, vence: '2026-12-29T00:00:00.000Z' } })).toBe(
      'caducada',
    );
    expect(con({ invitacion: { ...invitacion, vence: null } })).toBe('sinTerminar');
  });

  it('participa en cuanto acepta, aunque aquí todavía no se haya apuntado', () => {
    const recien = conElla({ invitacionId: 'i1' });
    expect(comoParticipa(vinculoDe('p', { invitacion }), [recien], AHORA)).toEqual({
      que: 'participa',
      el: recien,
      nada: true,
    });
  });

  it('sin red se sabe por lo apuntado, y no se dice que no enseñe nada', () => {
    expect(comoParticipa(vinculoDe('p', { acompanamientoId: 'a1' }), [], AHORA)).toEqual({
      que: 'participa',
      el: null,
      nada: false,
    });
    const cerrada = conElla({ ilegible: true });
    expect(comoParticipa(vinculoDe('p', { acompanamientoId: 'a1' }), [cerrada], AHORA)).toEqual({
      que: 'participa',
      el: cerrada,
      nada: false,
    });
  });
});

describe('lo que ha contado', () => {
  const hoja: HojaDeQuienEsAcompanado = {
    ...NADA,
    respuestas: [
      respuesta({ dia: '2026-12-20' }),
      // De uno que se quitó: sin nada escrito no hay qué leer.
      respuesta({ id: 'r2', objetivoId: 'ido' }),
      respuesta({ id: 'r3', objetivoId: 'ido', nota: 'Me cuesta' }),
    ],
    propuestos: [
      { id: 'p1', texto: 'Servir en cocina', dia: '2026-12-22' },
      { id: 'o1', texto: 'Leer un evangelio', dia: '2026-12-01' },
    ],
    avances: [{ id: 'v1', dia: '2026-12-28', texto: 'Oré con mi madre', objetivoId: 'o1' }],
    hechos: ['e1', 'e2', 'ido'],
  };
  const encargos = [
    { id: 'e1', texto: 'Llamar a Ana', dia: null, hecho: false },
    { id: 'e2', texto: 'Comprar un cuaderno', dia: null, hecho: true },
  ];

  it('lo más reciente delante, y de qué objetivo habla', () => {
    const contado = loQueCuenta(hoja, { objetivos: [objetivo], encargos, leido: [] });
    expect(contado.map(({ id, objetivo: de }) => [id, de])).toEqual([
      ['hecho:e1', null],
      ['v1', 'Leer un evangelio'],
      ['p1', null],
      ['r1', 'Leer un evangelio'],
      ['r3', null],
      ['o1', null],
    ]);
    expect(contado.find(({ id }) => id === 'o1')?.acogido).toBe(true);
    expect(contado.find(({ id }) => id === 'p1')?.acogido).toBe(false);
  });

  it('solo es nuevo lo que no se ha leído', () => {
    const contado = loQueCuenta(hoja, {
      objetivos: [objetivo],
      encargos,
      leido: ['v1', 'hecho:e1', 'r1', 'r3', 'o1'],
    });
    expect(contado.filter(({ nuevo }) => nuevo).map(({ id }) => id)).toEqual(['p1']);
  });
});

describe('si ya le ha llegado', () => {
  const clave = new Uint8Array(32).fill(7);
  const el = conmigo();
  const hoja = loQueEnseno(mioDe())!;
  const resumen = resumenDeHoja(clave, hoja, { acompanamientoId: 'a1', publicaBase64: 'publica' });

  it('está al día solo si lo que hay puesto es esto mismo', () => {
    expect(comoLlega({ ...el, miResumen: resumen }, hoja, clave)).toBe('alDia');
    expect(comoLlega({ ...el, miResumen: resumen }, { ...hoja, hechos: ['e'] }, clave)).toBe(
      'porLlegar',
    );
    expect(comoLlega(el, hoja, clave)).toBe('porLlegar');
    // Estrenó clave: lo que hay puesto ya no lo puede abrir.
    expect(comoLlega({ ...el, miResumen: resumen, publicaBase64: 'otra' }, hoja, clave)).toBe(
      'porLlegar',
    );
  });

  it('en pausa, hasta que se retira de verdad no se dice que no ve nada', () => {
    expect(loQueEnseno(mioDe({ enPausa: true }))).toBeNull();
    expect(comoLlega({ ...el, miResumen: resumen }, null, clave)).toBe('porRetirar');
    expect(comoLlega(el, null, clave)).toBe('alDia');
  });

  it('sin su clave no se le puede enviar', () => {
    expect(comoLlega({ ...el, publicaBase64: null }, hoja, clave)).toBe('sinClave');
  });
});

describe('quién me acompaña', () => {
  it('los que están en marcha, los que falta empezar y los que terminaron', () => {
    const fin = { dia: '2026-12-10', palabras: 'Sigue así' };
    const lista = losMios(
      [mioDe(), mioDe({ acompanamientoId: 'a2', quien: 'Pablo', fin })],
      [
        conmigo({ hoja: { ...hojaDeElisa, nombre: 'Elisa Ruiz' } }),
        conmigo({ id: 'a3', iglesiaId: 'iglesia' }),
        conElla({ id: 'a4' }),
      ],
      (id) => (id === 'a3' ? 'Rosa' : null),
    );
    // Con el nombre que tiene puesto ahora, y nunca con las que acompaña una misma.
    expect(lista.map(({ id, quien, como }) => [id, quien, como])).toEqual([
      ['a1', 'Elisa Ruiz', 'enMarcha'],
      ['a2', 'Pablo', 'terminado'],
      ['a3', 'Rosa', 'porEmpezar'],
    ]);
  });
});

const hojaDeElisa = {
  nombre: 'Elisa',
  objetivos: [],
  etapa: null,
  proxima: null,
  encargos: null,
  palabras: null,
  fin: null,
};

describe('mis objetivos', () => {
  const con = (respuestas: readonly RespuestaAObjetivo[], mas = {}) =>
    misObjetivos({ respuestas: [...respuestas], propuestos: [] }, [{ ...objetivo, ...mas }]);

  it('lo que no se ha contestado espera, y lo contestado está donde se dijo', () => {
    expect(con([]).porContestar).toHaveLength(1);
    expect(con([respuesta()]).enPie[0]?.estado).toBe('acordado');
    expect(con([respuesta({ respuesta: 'hablarlo' })]).enPie[0]?.estado).toBe('porHablar');
    expect(con([respuesta({ respuesta: 'ahoraNo' })]).aparte[0]?.estado).toBe('ahoraNo');
  });

  it('si cambia lo que dice, hay que volver a contestar', () => {
    expect(con([respuesta()], { vuelta: 2, texto: 'Leer dos' }).porContestar).toHaveLength(1);
    // Dos teléfonos lo cambiaron a la vez: la vuelta es la misma, y lo que dice no.
    expect(
      con([respuesta({ texto: 'Otra cosa' })], { texto: 'Leer dos' }).porContestar,
    ).toHaveLength(1);
  });

  it('manda lo que dice ella, aunque la otra persona lo tenga como acordado', () => {
    const { aparte } = con([respuesta({ respuesta: 'ahoraNo' })], { estado: 'acordado' });
    expect(aparte[0]).toMatchObject({ estado: 'ahoraNo', todaviaAcordado: true });
    expect(con([], { estado: 'acordado' }).enPie[0]?.todaviaAcordado).toBe(false);
  });

  it('lo logrado y lo que se dejó no se vuelve a preguntar', () => {
    expect(
      con([respuesta({ respuesta: 'hablarlo' })], { estado: 'logrado' }).aparte[0]?.estado,
    ).toBe('logrado');
    expect(con([], { estado: 'dejado' }).porContestar).toHaveLength(0);
  });

  it('lo que se propone se ve hasta que la otra persona lo añade, y entonces una vez', () => {
    const propuestos = [{ id: 'o1', texto: 'Leer un evangelio', dia: '2026-12-01' }];
    expect(misObjetivos({ respuestas: [], propuestos }, []).propuestos).toHaveLength(1);
    const ya = misObjetivos({ respuestas: [], propuestos }, [{ ...objetivo, estado: 'acordado' }]);
    expect(ya.propuestos).toHaveLength(0);
    expect(ya.enPie[0]?.loPropuseYo).toBe(true);
  });
});

it('los avances, el último delante, y del mismo día el último que se escribió', () => {
  const avance = (id: string, dia: string) => ({
    id,
    dia,
    texto: id,
    objetivoId: '',
    compartido: false,
  });
  expect(
    misAvances([
      avance('a', '2026-12-20'),
      avance('b', '2026-12-22'),
      avance('c', '2026-12-22'),
    ]).map(({ id }) => id),
  ).toEqual(['c', 'b', 'a']);
});

it('un encargo está hecho si lo dice cualquiera de las dos', () => {
  expect(estaHecho({ id: 'e', hecho: false }, { hechos: [] })).toBe(false);
  expect(estaHecho({ id: 'e', hecho: true }, { hechos: [] })).toBe(true);
  expect(estaHecho({ id: 'e', hecho: false }, { hechos: ['e'] })).toBe(true);
});

it('para enlazar, delante quien se llama igual, sin decidirlo', () => {
  const lista = ['Ana', 'Martín', 'Marta Gil', 'Marta Ruiz'].map((nombre) => ({ nombre }));
  expect(quienPuedeSer(lista, 'marta ruiz').map(({ nombre }) => nombre)).toEqual([
    'Marta Ruiz',
    'Marta Gil',
    'Ana',
    'Martín',
  ]);
  expect(quienPuedeSer(lista, '')).toHaveLength(4);
});

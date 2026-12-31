import type { Peticion } from '@modules/oracion/models/peticion';
import type { Repeticion } from '@shared/services/contenido/agenda';

import {
  historiaDe,
  partesConAlgo,
  porTramos,
  type DeDondeSale,
  type Suceso,
} from '../use-cases/historia';
import { repartir } from '../use-cases/repartir';
import { avance, hoja, loDe, nota, objetivo, proceso } from './deAcompanar';
import { charla, cita, persona, peticion } from './deEjemplo';

const MOMENTO = { hoy: '2026-12-29', hora: '08:41' };

const historia = ({
  apuntes = [],
  encuentros = [],
  peticiones = [],
  ...mas
}: {
  readonly apuntes?: readonly ReturnType<typeof cita>[];
  readonly encuentros?: readonly ReturnType<typeof charla>[];
  readonly peticiones?: readonly Peticion[];
} & Partial<Pick<DeDondeSale, 'lo' | 'hoja'>>): readonly Suceso[] =>
  historiaDe({
    suyo: repartir([persona('Marta')], { apuntes, encuentros, peticiones }).de('Marta'),
    lo: loDe(),
    hoja: null,
    apuntes,
    momento: MOMENTO,
    ...mas,
  });
const enBreve = (sucesos: readonly Suceso[]) => sucesos.map(({ dia, que }) => `${dia} ${que}`);

describe('la historia de alguien', () => {
  it('sin nada, está vacía', () => {
    expect(historia({})).toEqual([]);
  });

  it('cuenta el camino de lo más reciente a lo más antiguo', () => {
    const lo = loDe({
      proceso: proceso({
        puntoDePartida: '  Buscaba con quién hablar  ',
        pasos: [
          { etapa: 'primerContacto', dia: '2026-03-02' },
          { etapa: null, dia: '2026-04-10' },
          { etapa: 'fundamentos', dia: '2026-05-04' },
        ],
        objetivos: [
          objetivo('Leer Marcos', {
            estado: 'logrado',
            acordadoEl: '2026-05-04',
            logradoEl: '2026-07-20',
          }),
          objetivo('Ir al grupo', { estado: 'propuesto', acordadoEl: null }),
          objetivo('Correr', { estado: 'ahoraNo', acordadoEl: null }),
        ],
        temas: [
          { id: 'a', texto: 'El perdón', desde: '2026-05-04', hasta: '2026-06-15' },
          { id: 'b', texto: 'La oración', desde: '2026-05-04', hasta: null },
        ],
      }),
    });
    const sucesos = historia({ lo });
    expect(enBreve(sucesos)).toEqual([
      '2026-07-20 logrado',
      '2026-06-15 temasHablados',
      '2026-05-04 acordado',
      '2026-05-04 temas',
      '2026-05-04 etapa',
      '2026-03-02 inicio',
    ]);
    // Los temas de un mismo día son una sola cosa que pasó.
    expect(sucesos.find(({ que }) => que === 'temas')).toMatchObject({
      temas: ['El perdón', 'La oración'],
    });
    // Con la que se empezó va en el comienzo, y no otra vez aparte.
    expect(sucesos.at(-1)).toMatchObject({
      etapa: 'primerContacto',
      puntoDePartida: 'Buscaba con quién hablar',
      otraVez: false,
      enMarcha: true,
    });
  });

  it('un camino que terminó sigue ahí, con su cierre, y el siguiente es otra vez', () => {
    const lo = loDe({
      proceso: proceso({ id: 'dos', numero: 2, inicio: '2026-11-03', pasos: [] }),
      terminados: [
        proceso({
          id: 'uno',
          inicio: '2025-01-10',
          pasos: [],
          cierre: { dia: '2025-12-01', motivo: 'seMudo', balance: 'Creció', palabras: '' },
        }),
      ],
    });
    const sucesos = historia({ lo });
    expect(enBreve(sucesos)).toEqual([
      '2026-11-03 inicio',
      '2025-12-01 cierre',
      '2025-01-10 inicio',
    ]);
    expect(sucesos[0]).toMatchObject({ otraVez: true, etapa: null, enMarcha: true });
    expect(sucesos[2]).toMatchObject({ otraVez: false, enMarcha: false });
  });

  it('una cita en la que se escribió algo sale una vez, con lo que hablaron y lo que acordaron', () => {
    const tarea = (titulo: string, encargadaA: string) =>
      cita(titulo, [], { clase: 'tarea', fecha: null, encargadaA, acuerdoDe: 'e' });
    const sucesos = historia({
      apuntes: [
        cita('Café con Marta', ['Marta'], { id: 'cafe', fecha: '2026-12-10' }),
        cita('Paseo', ['Marta'], { fecha: '2026-11-02' }),
        cita('La próxima', ['Marta'], { fecha: '2027-01-05' }),
        tarea('Leer Marcos', 'Marta'),
        tarea('Mandarle el libro', ''),
        tarea('Traer sillas', 'Luis'),
      ],
      encuentros: [
        charla('2026-12-10', ['Marta'], {
          id: 'e',
          apunteId: 'cafe',
          titulo: 'Café con Marta',
          notas: 'Está más tranquila',
          puntos: [
            { id: '1', texto: 'El trabajo', hecho: true },
            { id: '2', texto: 'La familia', hecho: false },
          ],
        }),
      ],
    });
    expect(enBreve(sucesos)).toEqual(['2026-12-10 encuentro', '2026-11-02 cita']);
    expect(sucesos[0]).toMatchObject({
      tratados: ['El trabajo'],
      acuerdos: [
        { texto: 'Leer Marcos', suyo: true },
        { texto: 'Mandarle el libro', suyo: false },
      ],
    });
  });

  it('lo que se prepara para una cita que no ha llegado todavía no es historia', () => {
    const puntos = [{ id: '1', texto: 'El trabajo', hecho: false }];
    expect(
      historia({
        apuntes: [cita('Café', ['Marta'], { id: 'cafe', fecha: '2027-01-05' })],
        encuentros: [charla('2027-01-05', ['Marta'], { apunteId: 'cafe', puntos })],
      }),
    ).toEqual([]);
  });

  it('una que se repite sale el día en que empezó, y no cada martes', () => {
    const repeticion: Repeticion = {
      cada: 'semana',
      intervalo: 1,
      dias: [2],
      orden: null,
      hasta: null,
    };
    const sucesos = historia({
      apuntes: [
        cita('Café', ['Marta'], {
          fecha: '2025-01-07',
          repeticion,
        }),
      ],
    });
    expect(enBreve(sucesos)).toEqual(['2025-01-07 cita']);
  });

  it('lo que ella cuenta va aparte de lo que apunta quien acompaña', () => {
    const sucesos = historia({
      lo: loDe({ avances: [avance('Oró en voz alta', '2026-10-02')] }),
      hoja: hoja({
        avances: [{ id: 'x', dia: '2026-10-05', texto: 'Hablé con mi madre', objetivoId: '' }],
      }),
    });
    expect(sucesos.map(({ que, parte }) => [que, parte])).toEqual([
      ['loCuenta', 'avances'],
      ['avance', 'avances'],
    ]);
  });

  it('de las oraciones, las respondidas', () => {
    const sucesos = historia({
      peticiones: [
        {
          ...peticion('Su trabajo', ['Marta']),
          estado: 'answered',
          respondidaEn: '2026-08-01T10:00:00.000Z',
        },
        peticion('Su salud', ['Marta']),
      ],
    });
    expect(enBreve(sucesos)).toEqual(['2026-08-01 oracion']);
  });

  it('de una nota protegida se sabe el día y nada más, y no sale en ningún filtro', () => {
    const sucesos = historia({ lo: loDe({ notas: [nota('n', '2026-09-09')] }) });
    expect(sucesos).toEqual([
      { id: 'nota/n', dia: '2026-09-09', parte: null, que: 'nota', notaId: 'n' },
    ]);
    expect(partesConAlgo(sucesos)).toEqual([]);
  });

  it('se ofrecen solo las partes en las que hay algo', () => {
    const sucesos = historia({
      lo: loDe({ proceso: proceso(), avances: [avance('Oró', '2026-10-02')] }),
    });
    expect(partesConAlgo(sucesos)).toEqual(['camino', 'avances']);
  });
});

describe('por tramos', () => {
  const cuantos = (dias: readonly string[], ver = 100) =>
    porTramos(
      dias.map((dia): Suceso => ({
        id: dia,
        dia,
        parte: 'avances',
        que: 'loCuenta',
        texto: 'algo',
      })),
      ver,
    ).map(({ cuando, sucesos }) => `${cuando}: ${sucesos.length}`);

  it('con poco tiempo, por meses', () => {
    expect(cuantos(['2026-12-10', '2026-12-01', '2026-11-20'])).toEqual([
      '2026-12: 2',
      '2026-11: 1',
    ]);
  });

  it('si en cada mes pasó poco, por años', () => {
    expect(
      cuantos(['2026-12-10', '2026-10-01', '2026-06-20', '2025-11-20', '2025-03-04', '2025-01-02']),
    ).toEqual(['2026: 3', '2025: 3']);
  });

  it('enseña las primeras sin cambiar cómo se agrupan', () => {
    const dias = [
      '2026-12-10',
      '2026-10-01',
      '2026-06-20',
      '2025-11-20',
      '2025-03-04',
      '2025-01-02',
    ];
    expect(cuantos(dias, 2)).toEqual(['2026: 2']);
  });
});

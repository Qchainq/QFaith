import {
  citasParaHablar,
  comoPunto,
  preparar,
  yaLleva,
  type ParaPreparar,
} from '../use-cases/preparar';
import { repartir } from '../use-cases/repartir';
import { hoja, objetivo, proceso } from './deAcompanar';
import { charla, cita, persona, peticion } from './deEjemplo';

const MOMENTO = { hoy: '2026-12-29', hora: '08:41' };

const suyoDe = (
  apuntes: readonly ReturnType<typeof cita>[] = [],
  encuentros: readonly ReturnType<typeof charla>[] = [],
  peticiones: readonly ReturnType<typeof peticion>[] = [],
) => repartir([persona('Marta')], { apuntes, encuentros, peticiones }).de('Marta');

const conEsto = (mas: Partial<ParaPreparar> = {}) =>
  preparar({
    suyo: suyoDe(),
    proceso: null,
    hoja: null,
    apuntes: [],
    momento: MOMENTO,
    ...mas,
  });

describe('preparar la próxima conversación', () => {
  it('sin nada, todavía hay preguntas para empezar', () => {
    const { ultima, pendientes, preguntas, pasajes, etapa } = conEsto();
    expect([ultima, etapa]).toEqual([null, null]);
    expect(pendientes).toEqual([]);
    expect(preguntas).toHaveLength(3);
    expect(pasajes).toHaveLength(3);
  });

  it('la última vez es la de los dos, aunque después hubiera una reunión con más gente', () => {
    const suyo = suyoDe(
      [],
      [
        charla('2026-12-20', ['Marta', 'Luis', 'Ana'], { notas: 'El retiro' }),
        charla('2026-12-10', ['Marta'], {
          notas: 'Su trabajo',
          puntos: [
            { id: 'a', texto: 'La entrevista', hecho: true },
            { id: 'b', texto: 'Su hermana', hecho: false },
          ],
        }),
      ],
    );
    const { ultima, pendientes } = conEsto({ suyo });
    expect(ultima?.notas).toBe('Su trabajo');
    expect(pendientes.map(({ texto }) => texto)).toEqual(['Su hermana']);
  });

  it('delante, lo que ella quiere hablar y lo que toca mirar', () => {
    const { objetivos } = conEsto({
      proceso: proceso({
        objetivos: [
          objetivo('Más adelante', { revisar: '2027-02-01' }),
          objetivo('Propuesto', { estado: 'propuesto', acordadoEl: null }),
          objetivo('Toca mirarlo', { revisar: '2026-12-20' }),
          objetivo('Quiere hablarlo', { estado: 'porHablar', acordadoEl: null }),
          objetivo('Ya está', { estado: 'logrado' }),
          objetivo('Ahora no', { estado: 'ahoraNo' }),
        ],
      }),
    });
    expect(objetivos.map(({ texto }) => texto)).toEqual([
      'Quiere hablarlo',
      'Toca mirarlo',
      'Propuesto',
      'Más adelante',
    ]);
  });

  it('de lo que ella enseña, lo que falta por acoger y lo que ha contado desde la última vez', () => {
    const suHoja = hoja({
      propuestos: [
        { id: 'uno', texto: 'Aprender guitarra', dia: '2026-12-22' },
        { id: 'dos', texto: 'Dormir mejor', dia: '2026-12-23' },
      ],
      avances: [
        { id: 'n', dia: '2026-12-25', texto: 'Hablé con mi madre', objetivoId: '' },
        { id: 'v', dia: '2026-12-01', texto: 'Ya lo hablamos', objetivoId: '' },
      ],
    });
    const listo = conEsto({
      suyo: suyoDe([], [charla('2026-12-10', ['Marta'], { notas: 'Bien' })]),
      proceso: proceso({ objetivos: [objetivo('Aprender guitarra', { id: 'uno' })] }),
      hoja: suHoja,
    });
    expect(listo.propuestos.map(({ texto }) => texto)).toEqual(['Dormir mejor']);
    expect(listo.haContado.map(({ texto }) => texto)).toEqual(['Hablé con mi madre']);
  });

  it('las preguntas son las de su etapa, y los temas los que siguen abiertos', () => {
    const { etapa, preguntas, temas } = conEsto({
      proceso: proceso({
        pasos: [{ etapa: 'servicio', dia: '2026-03-02' }],
        temas: [
          { id: 'a', texto: 'Servir y descansar', desde: '2026-04-01', hasta: null },
          { id: 'b', texto: 'Sus dones', desde: '2026-04-01', hasta: '2026-05-01' },
        ],
      }),
    });
    expect(etapa).toBe('servicio');
    expect(preguntas).toContain('comoDescansas');
    expect(temas.map(({ texto }) => texto)).toEqual(['Servir y descansar']);
  });
});

describe('a qué cita se lleva', () => {
  it('se propone la próxima de los dos, aunque antes haya otra con más gente', () => {
    const suyo = suyoDe([
      cita('Ensayo', ['Marta', 'Luis', 'Ana'], { fecha: '2026-12-30' }),
      cita('Café', ['Marta'], { fecha: '2027-01-05' }),
      cita('Paseo', ['Marta'], { fecha: '2027-01-12' }),
      cita('De antes', ['Marta'], { fecha: '2026-12-01' }),
    ]);
    expect(citasParaHablar(suyo, MOMENTO).map(({ apunte }) => apunte.titulo)).toEqual([
      'Café',
      'Ensayo',
      'Paseo',
    ]);
  });

  it('si solo hay con más gente, la más cercana; y sin ninguna, nada', () => {
    const suyo = suyoDe([cita('Ensayo', ['Marta', 'Luis', 'Ana'], { fecha: '2026-12-30' })]);
    expect(citasParaHablar(suyo, MOMENTO)).toHaveLength(1);
    expect(citasParaHablar(suyoDe(), MOMENTO)).toEqual([]);
  });

  it('sabe qué puntos lleva ya esa vez, y no los de otra', () => {
    const cafe = cita('Café', ['Marta'], { id: 'cafe', fecha: '2027-01-05' });
    const encuentros = [
      charla('2027-01-05', ['Marta'], { apunteId: 'cafe', puntos: [comoPunto('a', 'Uno')] }),
      charla('2026-12-05', ['Marta'], { apunteId: 'cafe', puntos: [comoPunto('b', 'Dos')] }),
    ];
    expect([...yaLleva(encuentros, { apunte: cafe, dia: '2027-01-05' })]).toEqual(['a']);
  });

  it('un punto larguísimo se recorta para que quepa', () => {
    const { texto } = comoPunto('a', 'x'.repeat(2000));
    expect(texto).toHaveLength(300);
    expect(texto.endsWith('…')).toBe(true);
  });
});

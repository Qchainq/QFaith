import {
  conCompromiso,
  conEnsenanza,
  conLoEscrito,
  conPendiente,
  conPersona,
  seHaContestadoA,
} from '../../use-cases/organizar/contestarSemana';
import {
  semanaEnBlanco,
  type FormularioSemana,
  type PasoDeLaSemana,
} from '../../use-cases/organizar/formularioSemana';
import { entenderEnsenanza, entenderParaLaSemana } from '../../use-cases/organizar/paraLaSemana';
import { DOMINGO, JUEVES, LUNES } from './deEjemplo';

const VACIA = semanaEnBlanco(LUNES, 'vez-1', { descanso: null });
const entender = (frase: string) =>
  entenderParaLaSemana(frase, LUNES, { idioma: 'es', hoy: LUNES, ahora: 480 });
const con = (cambio: Partial<FormularioSemana>): FormularioSemana => ({ ...VACIA, ...cambio });

describe('lo que se escribe en cada pregunta', () => {
  it('un compromiso con su día, su hora y su gente', () => {
    const cambio = conCompromiso(VACIA, entender('Café con Marta el jueves a las 5'), JUEVES, 'c1');
    expect(cambio).toMatchObject({
      frase: '',
      compromisos: [{ id: 'c1', clase: 'cita', dia: JUEVES, hora: '17:00', personas: ['Marta'] }],
    });
  });

  it('el día que se toca manda, y lo que duraba hasta antes de él ya no', () => {
    const dicho = { ...entender('Retiro del lunes al miércoles'), fechaFin: JUEVES };
    expect(conCompromiso(VACIA, dicho, DOMINGO, 'c1').compromisos?.[0]).toMatchObject({
      dia: DOMINGO,
      fechaFin: null,
    });
  });

  it('una tarea entre los compromisos lleva su rato, y no a la que acaba', () => {
    const { compromisos } = conCompromiso(
      VACIA,
      { ...entender('Comprar pan el jueves'), clase: 'tarea', lleva: 20, horaFin: '12:00' },
      JUEVES,
      'c1',
    );
    expect(compromisos?.[0]).toMatchObject({ clase: 'tarea', lleva: 20, horaFin: null });
  });

  it('escribir el nombre de alguien propuesto es elegirle, y dos veces es una', () => {
    const propuestas = [{ id: 'p1', nombre: 'Julián Soto' }];
    const una = conPersona(VACIA, ' julian soto ', propuestas);
    expect(una.personas).toEqual([{ clave: 'p1', nombre: 'julian soto', como: 'visita' }]);
    expect(conPersona(con(una), 'Julián Soto', propuestas)).toEqual({ nombre: '' });
  });

  it('una enseñanza y una tarea, con lo que se diga de ellas', () => {
    expect(
      conEnsenanza(VACIA, entender('La clase de jóvenes, el domingo'), 'e1').ensenanzas,
    ).toEqual([
      { clave: 'e1', id: '', titulo: 'La clase de jóvenes', fecha: DOMINGO, minutos: 60 },
    ]);
    expect(conPendiente(VACIA, entender('Llamar al banco'), 't1').pendientes).toEqual([
      expect.objectContaining({
        clave: 't1',
        titulo: 'Llamar al banco',
        dia: null,
        minutos: 30,
        prioridad: 'normal',
      }),
    ]);
  });
});

describe('pasar a la siguiente con algo a medio añadir', () => {
  const escrito = (paso: PasoDeLaSemana, cambio: Partial<FormularioSemana>) =>
    conLoEscrito(con({ paso, ...cambio }), {
      entender,
      entenderEnsenanza: (frase) =>
        entenderEnsenanza(frase, LUNES, { idioma: 'es', hoy: LUNES, ahora: 480 }),
      propuestas: [],
      nuevoId: () => 'nuevo',
    });

  it('lo añade', () => {
    expect(escrito('compromisos', { frase: 'Dentista el jueves' }).compromisos).toHaveLength(1);
    expect(escrito('personas', { nombre: 'Ana' }).personas).toHaveLength(1);
    expect(escrito('ensenanza', { tema: 'La clase' }).ensenanzas).toHaveLength(1);
    expect(escrito('pendientes', { tarea: 'Llamar' }).pendientes).toHaveLength(1);
  });

  it('sin nada escrito no cambia nada, ni mira lo de otras preguntas', () => {
    expect(escrito('compromisos', { frase: '  ' })).toEqual({});
    expect(escrito('dios', { frase: 'Dentista' })).toEqual({});
  });
});

it('sabe si se ha dicho algo en cada pregunta', () => {
  const rato = { dias: [1], hora: '', momento: 'manana', minutos: 30 } as const;
  const dicho: Readonly<Record<PasoDeLaSemana, Partial<FormularioSemana>>> = {
    compromisos: { frase: 'Dentista' },
    personas: { nombre: 'Ana' },
    ensenanza: { tema: 'La clase' },
    dios: { oracion: { ...rato, dias: [...rato.dias] } },
    pendientes: { tarea: 'Llamar' },
    familia: { familia: [{ clave: '4', dia: 4, momento: 'noche', minutos: 60 }] },
    propuesta: {},
  };
  for (const [paso, cambio] of Object.entries(dicho)) {
    expect(seHaContestadoA(con({ paso: paso as PasoDeLaSemana, ...cambio }))).toBe(true);
    if (paso !== 'propuesta') {
      expect(seHaContestadoA(con({ paso: paso as PasoDeLaSemana }))).toBe(false);
    }
  }
});

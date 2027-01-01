// Lo que un plan guiado recuerda de un día a otro, y lo que calla.
import { planDeLaCasa } from '../contenido/planesDeLaCasa';
import type { DiaCompletado } from '../models/plan';
import {
  antesYDespues,
  cuantasHechas,
  loQueSePropuso,
  loQueSePropusoAlFinal,
  paraLaAgenda,
  semanaDeAhora,
  semanaPorDentro,
  seMiraLaSemana,
  tieneGuia,
  vuelveTrasUnosDias,
} from '../use-cases/loGuiado';
import { juntarLoEscrito } from '../use-cases/respuestas';
import { diaDePrueba, inscripcionDePrueba } from './planesDePrueba';

const HOY = '2026-08-10';
const AYER = '2026-08-09T18:00:00.000Z';
const abrir = (numero: number) => {
  const abierto = planDeLaCasa(numero, 'es');
  if (abierto === null) throw new Error(`No hay plan ${numero}`);
  return abierto;
};
const ORACION = abrir(19);

/** Lo que se contesta a la pregunta que se diga de ese día, guardado como lo guarda la pantalla. */
function contestado(numero: number, cual: number, respuesta: string): string {
  const preguntas = ORACION.dias[numero - 1]?.preguntas ?? [];
  return juntarLoEscrito(preguntas, {
    respuestas: preguntas.map((_, i) => (i === cual ? respuesta : '')),
    aparte: '',
  });
}

const llevando = (
  delUsuario: readonly DiaCompletado[],
  extra: Parameters<typeof inscripcionDePrueba>[0] = {},
) => ({ ...ORACION, delUsuario, inscripcion: inscripcionDePrueba(extra) });

describe('la semana', () => {
  it('trae lo que se busca, y de cada día lo leído, lo escrito y lo que se hizo', () => {
    const semana = semanaPorDentro(
      llevando(
        [
          diaDePrueba(1, AYER, { reflexion: contestado(1, 0, 'Hablar con Él'), practica: 'hecha' }),
          diaDePrueba(2, null, { ilegible: true }),
        ],
        { objetivos: [1] },
      ),
      1,
    );
    expect(semana).toMatchObject({ cual: 1, de: 3, cumplido: true });
    expect(semana?.objetivo).toBeTruthy();
    expect(semana?.dias).toHaveLength(7);
    expect(semana?.dias[0]).toMatchObject({
      titulo: '¿Qué significa orar?',
      leido: true,
      // Sin la pregunta: aquí se relee lo que uno dijo.
      escrito: 'Hablar con Él',
      practica: 'hecha',
    });
    expect(semana?.dias[1]).toMatchObject({ leido: false, escrito: '', ilegible: true });
    // Y de lo que no se ha hecho no se dice nada.
    expect(semana?.dias[2]).toMatchObject({ leido: false, escrito: '', practica: null });
  });

  it('la de ahora es la del día por el que se va; y sin guía no hay ninguna', () => {
    expect(semanaDeAhora(llevando([], { diaActual: 8 }))).toMatchObject({ cual: 2 });
    expect(semanaPorDentro(llevando([]), 9)).toBeNull();
    const { guia: _guia, ...sinGuia } = ORACION.plan;
    expect(semanaDeAhora({ ...llevando([]), plan: sinGuia })).toBeNull();
  });
});

describe('«la vez pasada te propusiste»', () => {
  const propuesta = (numero: number, cuando: string | null = AYER) =>
    diaDePrueba(numero, cuando, { practica: 'propuesta' });
  const de = (...delUsuario: readonly DiaCompletado[]) =>
    loQueSePropuso({ dias: ORACION.dias, delUsuario }, HOY);

  it('se pregunta por lo último, al día siguiente', () => {
    expect(de(propuesta(3))).toEqual({ numero: 3, accion: ORACION.dias[2]?.guia?.accion });
  });

  it('el mismo día no: todavía hay tiempo', () => {
    expect(de(propuesta(3, '2026-08-10T12:00:00.000Z'))).toBeNull();
  });

  it('quien se adelantó ese día leyó varios: vale lo de cualquiera de ellos', () => {
    expect(de(propuesta(3), diaDePrueba(4, '2026-08-09T20:00:00.000Z'))).toMatchObject({
      numero: 3,
    });
    // Si son dos, lo último: una sola cosa.
    expect(de(propuesta(3), propuesta(4, '2026-08-09T20:00:00.000Z'))).toMatchObject({ numero: 4 });
    // Y haber leído hoy no se lleva lo de ayer.
    expect(de(propuesta(3), diaDePrueba(4, '2026-08-10T12:00:00.000Z'))).toMatchObject({
      numero: 3,
    });
  });

  it('terminado el plan, lo del último día se pregunta unos días, y luego ya no', () => {
    const alFinal = (...delUsuario: readonly DiaCompletado[]) =>
      loQueSePropusoAlFinal({ dias: ORACION.dias, delUsuario }, HOY);
    expect(alFinal(propuesta(21))).toMatchObject({ numero: 21 });
    expect(alFinal(propuesta(21, '2026-07-20T12:00:00.000Z'))).toBeNull();
    expect(alFinal()).toBeNull();
  });

  it('una lista de cosas sin hacer sería una deuda: de las de antes no se dice nada', () => {
    expect(de(propuesta(1, '2026-08-07T12:00:00.000Z'), diaDePrueba(2, AYER))).toBeNull();
    expect(de(diaDePrueba(2, AYER, { practica: 'hecha' }))).toBeNull();
    expect(de(propuesta(2, null))).toBeNull();
    expect(de()).toBeNull();
    // Ni de un día que ya no está en el plan.
    expect(de(propuesta(400))).toBeNull();
  });
});

describe('la acción, a la agenda', () => {
  const con = (accion: string) => {
    const dia = ORACION.dias[0];
    if (dia === undefined || !tieneGuia(dia)) throw new Error('Sin guía');
    return paraLaAgenda('mio', { numero: 4, guia: { ...dia.guia, accion } });
  };

  it('va con el día del que es; si es larga, lo primero en la lista y entera en las notas', () => {
    expect(con('Llama a alguien.')).toEqual({ accion: 'Llama a alguien.', accionDe: 'mio:4' });
    const larga =
      'Escribe tres nombres de personas a las que quieres. Ora por ellas antes de dormir, una por una y sin prisa.';
    expect(con(larga)).toEqual({
      accion: 'Escribe tres nombres de personas a las que quieres',
      notas: larga,
      accionDe: 'mio:4',
    });
    const deUna = larga.replace('. Ora', ' y ora');
    expect(con(deUna)).toEqual({ accion: deUna, accionDe: 'mio:4' });
  });
});

describe('mirar la semana', () => {
  const seMira = (numero: number, de: number) => {
    const plan = abrir(de);
    const semana = semanaDeAhora({
      ...plan,
      delUsuario: [],
      inscripcion: inscripcionDePrueba({ diaActual: numero }),
    });
    const dia = plan.dias[numero - 1];
    if (semana === null || dia === undefined || !tieneGuia(dia)) throw new Error('Sin guía');
    return seMiraLaSemana(dia, semana);
  };

  it('en los que no traen un día para ello, al acabar la última lectura de cada semana', () => {
    // Marcos: dieciséis capítulos seguidos, sin día de repaso.
    expect([6, 7, 8, 16].map((numero) => seMira(numero, 13))).toEqual([false, true, false, true]);
  });

  it('en los que lo traen, ese día ya es el repaso; y en los de una semana, el final', () => {
    expect(seMira(7, 19)).toBe(false);
    expect(seMira(7, 1)).toBe(false);
  });
});

describe('un día del que no se deja rastro', () => {
  // Donde lo que se propone puede poner en peligro a quien lo escribe si otra persona lo lee.
  const plan = abrir(33);
  const reservado = plan.dias.find(({ guia }) => guia?.cuidado === 'reserva');
  const numero = reservado?.numero ?? 0;

  it('ni se pregunta por él otro día, ni sale su acción en la semana', () => {
    expect(reservado).toBeDefined();
    const delUsuario = [diaDePrueba(numero, AYER, { practica: 'propuesta' })];
    expect(loQueSePropuso({ dias: plan.dias, delUsuario }, HOY)).toBeNull();
    const semana = semanaDeAhora({
      ...plan,
      delUsuario,
      inscripcion: inscripcionDePrueba({ diaActual: numero }),
    });
    expect(semana?.dias.find((dia) => dia.numero === numero)).toMatchObject({
      accion: '',
      practica: null,
    });
  });
});

describe('volver', () => {
  it('después de unos días se da la bienvenida; de un día para otro se sigue', () => {
    expect(vuelveTrasUnosDias([diaDePrueba(1, '2026-08-05T18:00:00.000Z')], HOY)).toBe(true);
    expect(
      vuelveTrasUnosDias(
        [diaDePrueba(1, '2026-07-01T18:00:00.000Z'), diaDePrueba(2, '2026-08-08T18:00:00.000Z')],
        HOY,
      ),
    ).toBe(false);
    // Quien acaba de empezar no vuelve de ningún sitio.
    expect(vuelveTrasUnosDias([diaDePrueba(1, null)], HOY)).toBe(false);
  });
});

describe('al terminar', () => {
  it('se cuenta lo que se hizo, y solo eso', () => {
    expect(
      cuantasHechas([
        diaDePrueba(1, AYER, { practica: 'hecha' }),
        diaDePrueba(2, AYER, { practica: 'propuesta' }),
        diaDePrueba(3, AYER),
      ]),
    ).toBe(1);
  });

  it('lo primero que se escribió y lo último, juntos', () => {
    const delUsuario = [
      diaDePrueba(1, AYER, { reflexion: contestado(1, 0, 'No sé orar') }),
      diaDePrueba(21, AYER, { reflexion: contestado(21, 0, 'Le hablo cada mañana') }),
    ];
    expect(antesYDespues({ dias: ORACION.dias, delUsuario })).toEqual({
      pregunta: ORACION.dias[0]?.preguntas[0],
      antes: 'No sé orar',
      despues: {
        // La primera de ese día es la que invita a mirar atrás.
        pregunta: ORACION.dias[20]?.preguntas[0],
        respuesta: 'Le hablo cada mañana',
      },
    });
    expect(antesYDespues({ dias: ORACION.dias, delUsuario: delUsuario.slice(0, 1) })).toMatchObject(
      {
        despues: null,
      },
    );
  });

  it('si al empezar no se escribió, no se echa de menos', () => {
    expect(antesYDespues({ dias: ORACION.dias, delUsuario: [] })).toBeNull();
    expect(antesYDespues({ dias: [], delUsuario: [] })).toBeNull();
    const deUnDia = { dias: ORACION.dias.slice(0, 1) };
    const delUsuario = [diaDePrueba(1, AYER, { reflexion: contestado(1, 0, 'Algo') })];
    expect(antesYDespues({ ...deUnDia, delUsuario })?.despues).toBeNull();
  });
});

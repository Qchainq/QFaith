import { sinVinculo } from '../../models/registros';
import type { ALaQueAcompano } from '../../models/hojas';
import {
  avancesDe,
  comoQueda,
  conCualesTieneQueVer,
  cuandoRevisar,
  elQueDice,
  etapasDelCamino,
  loQueQueda,
  quePuedeDecir,
  suRespuesta,
  suyoDe,
  veElFinal,
} from '../../use-cases/enElCamino';
import { objetivoDe, procesoDe, registro, vinculoDe } from '../registrosDeEjemplo';
import type { Avance, Proceso } from '../../models/registros';

const MARTA = 'marta';
const HOY = '2026-12-29';

const proceso = (id: string, mas: Parameters<typeof procesoDe>[1] = {}): Proceso =>
  registro(procesoDe(MARTA, mas), id) as Proceso;

describe('cuándo mirar un objetivo', () => {
  it('cae siempre en el mismo día de la semana que hoy', () => {
    const dias = cuandoRevisar(HOY);
    expect(dias).toEqual([
      { cual: 'dosSemanas', dia: '2027-01-12' },
      { cual: 'mes', dia: '2027-01-26' },
      { cual: 'tresMeses', dia: '2027-03-30' },
    ]);
    for (const { dia } of dias) expect(new Date(dia).getUTCDay()).toBe(2);
  });
});

describe('qué se puede decir de un objetivo', () => {
  const estados = (estado: Parameters<typeof objetivoDe>[0], participa: boolean) =>
    quePuedeDecir(objetivoDe(estado), participa).map(({ que, estado: queda }) => [que, queda]);

  it('sin participar, quien acompaña apunta lo que acordaron al hablar', () => {
    expect(estados({ estado: 'propuesto' }, false)[0]).toEqual(['acordamos', 'acordado']);
    expect(estados({ estado: 'porHablar' }, false)[0]).toEqual(['acordamos', 'acordado']);
  });

  it('si participa, nunca se puede dar por acordado lo que no aceptó', () => {
    for (const estado of ['propuesto', 'porHablar', 'ahoraNo'] as const) {
      const puede = estados({ estado, acordadoEl: null }, true);
      expect(puede.map(([, queda]) => queda)).not.toContain('acordado');
    }
    expect(estados({ estado: 'dejado', acordadoEl: null }, true)).toEqual([
      ['retomar', 'propuesto'],
    ]);
  });

  it('uno que ya aceptó se puede retomar sin volver a preguntarle', () => {
    expect(estados({ estado: 'dejado' }, true)).toEqual([['retomar', 'acordado']]);
    expect(estados({ estado: 'logrado' }, true)).toEqual([['retomar', 'acordado']]);
  });

  it('acordado, se puede lograr, volver a hablar o dejar', () => {
    expect(estados({}, false).map(([que]) => que)).toEqual(['logrado', 'seguimos', 'dejamos']);
    expect(estados({}, true).map(([que]) => que)).toEqual(['logrado', 'proponer', 'dejamos']);
  });
});

describe('lo que hay en el camino', () => {
  it('una idea ya puesta se reconoce aunque se escribiera con otras mayúsculas', () => {
    const temas = [{ texto: 'Leer la Biblia' }];
    expect(elQueDice(temas, ' leer la biblia ')).toBe(temas[0]);
    expect(elQueDice(temas, 'Orar')).toBeUndefined();
  });

  it('dice qué sigue abierto, y no lo que ya quedó en algo', () => {
    const abierto = objetivoDe({ estado: 'porHablar' });
    const tema = { id: 't1', texto: 'El perdón', desde: HOY, hasta: null };
    expect(
      loQueQueda({
        objetivos: [abierto, objetivoDe({ estado: 'logrado' }), objetivoDe({ estado: 'ahoraNo' })],
        temas: [tema, { ...tema, id: 't2', hasta: HOY }],
      }),
    ).toEqual({ objetivos: [abierto], temas: [tema] });
  });

  it('por dónde pasó, sin los ratos en que no se dijo', () => {
    const pasos = [
      { etapa: 'integracion', dia: '2026-01-01' },
      { etapa: null, dia: '2026-03-01' },
      { etapa: 'primerContacto', dia: '2026-05-01' },
    ] as const;
    expect(etapasDelCamino({ pasos: [...pasos] })).toEqual([pasos[0], pasos[2]]);
  });

  it('los avances de un objetivo, y no los de otro', () => {
    const avances = [{ objetivoId: 'a' }, { objetivoId: '' }, { objetivoId: 'b' }] as Avance[];
    expect(avancesDe(avances, 'a')).toEqual([avances[0]]);
  });

  it('un avance puede ser de lo que hay en marcha, y conserva el que tenía', () => {
    const [vivo, logrado, dejado, viejo] = [
      objetivoDe({ estado: 'propuesto' }),
      objetivoDe({ estado: 'logrado' }),
      objetivoDe({ estado: 'dejado' }),
      objetivoDe({ estado: 'logrado' }),
    ] as const;
    const deAntes = procesoDe(MARTA, {
      objetivos: [viejo],
      cierre: { dia: HOY, motivo: 'seMudo', balance: '', palabras: '' },
    });
    const procesos = [procesoDe(MARTA, { objetivos: [vivo, logrado, dejado] }), deAntes];
    expect(conCualesTieneQueVer(procesos, '')).toEqual([vivo, logrado]);
    expect(conCualesTieneQueVer(procesos, viejo.id)).toEqual([vivo, logrado, viejo]);
  });

  it('lo que se dice al cerrar va a su sitio', () => {
    expect(
      comoQueda({ quedan: { a: 'logrado', b: 'dejado', c: 'logrado' }, temasHablados: true }),
    ).toEqual({ logrados: ['a', 'c'], dejados: ['b'], temasHablados: true });
  });
});

describe('lo que llega de la otra persona', () => {
  const respuesta = {
    id: 'r',
    objetivoId: 'o',
    vuelta: 2,
    respuesta: 'ahoraNo',
    dia: HOY,
    nota: 'Mejor en enero',
    texto: 'Orar',
  };
  const suyo = {
    soyMentor: true,
    id: 'ac',
    hoja: { respuestas: [respuesta] },
  } as unknown as ALaQueAcompano;

  it('su respuesta vale para lo que el objetivo dice ahora, no para lo de antes', () => {
    const objetivo = objetivoDe({ id: 'o', vuelta: 2, texto: 'Orar' });
    expect(suRespuesta(suyo, objetivo)).toBe(respuesta);
    expect(suRespuesta(suyo, { ...objetivo, vuelta: 3 })).toBeNull();
    expect(suRespuesta(suyo, { ...objetivo, texto: 'Leer' })).toBeNull();
    expect(suRespuesta(null, objetivo)).toBeNull();
  });

  it('se busca por su acompañamiento, y no vale uno en el que es quien acompaña', () => {
    const mio = { ...suyo, soyMentor: false } as never;
    expect(suyoDe([mio, suyo], { acompanamientoId: 'ac' })).toBe(suyo);
    expect(suyoDe([suyo], { acompanamientoId: 'otro' })).toBeNull();
    expect(suyoDe(undefined, { acompanamientoId: 'ac' })).toBeNull();
  });
});

describe('si verá el final', () => {
  const vinculo = vinculoDe(MARTA, {
    acompanamientoId: 'ac',
    participaDesde: '2026-06-01T10:00:00.000Z',
  });
  const cerrado = (id: string, hechoEn: string): Proceso =>
    proceso(id, {
      cierre: { dia: '2026-12-01', motivo: 'seMudo', balance: '', palabras: 'Gracias', hechoEn },
    });

  it('el que está en marcha, sí; sin participar, no', () => {
    const lo = { proceso: proceso('p'), terminados: [], vinculo };
    expect(veElFinal('p', lo)).toBe(true);
    expect(veElFinal('p', { ...lo, vinculo: sinVinculo(MARTA) })).toBe(false);
  });

  it('uno que terminó antes de que participara, no', () => {
    const antes = cerrado('p', '2026-05-01T10:00:00.000Z');
    const despues = cerrado('p', '2026-12-01T10:00:00.000Z');
    expect(veElFinal('p', { proceso: null, terminados: [antes], vinculo })).toBe(false);
    expect(veElFinal('p', { proceso: null, terminados: [despues], vinculo })).toBe(true);
  });

  it('con otro en marcha, el de antes ya no', () => {
    const terminados = [cerrado('p1', '2026-12-01T10:00:00.000Z')];
    expect(veElFinal('p1', { proceso: proceso('p2'), terminados, vinculo })).toBe(false);
  });
});

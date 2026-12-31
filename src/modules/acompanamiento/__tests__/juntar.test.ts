// Las reglas para juntar lo de dos teléfonos, una a una. Que lleguen a aplicarse de verdad, con
// su cifrado y sus servidores, está en `nadaSePierde.test.ts`.
import type { ContenidoAcompanamiento, Objetivo } from '../models/registros';
import { deLaNada, juntarAcompanamiento } from '../use-cases/juntar';
import { atencionDe, mioDe, notaDe, objetivoDe, procesoDe, vinculoDe } from './registrosDeEjemplo';

const MARTA = 'marta';

/** Junta partiendo de `antes`, y en los dos sentidos: da igual a qué teléfono le toque. */
function juntas<C extends ContenidoAcompanamiento>(
  antes: C,
  uno: Partial<C>,
  otro: Partial<C>,
): C | null {
  const [aqui, alli] = [
    { ...antes, ...uno },
    { ...antes, ...otro },
  ];
  const ida = juntarAcompanamiento({ antes, aqui, alli });
  const vuelta = juntarAcompanamiento({ antes, aqui: alli, alli: aqui });
  expect(vuelta === null).toBe(ida === null);
  return ida as C | null;
}

describe('un objetivo que movieron los dos', () => {
  const base = objetivoDe({ id: 'o1', estado: 'propuesto', acordadoEl: null });
  const queda = (uno: Partial<Objetivo>, otro: Partial<Objetivo>, antes: Objetivo = base) => {
    const con = (mas: Partial<Objetivo>) => ({ objetivos: [{ ...antes, ...mas }] });
    const proceso = procesoDe(MARTA, { objetivos: [antes] });
    const [ida, vuelta] = [
      juntas(proceso, con(uno), con(otro)),
      juntas(proceso, con(otro), con(uno)),
    ];
    expect(vuelta?.objetivos).toEqual(ida?.objetivos);
    return ida?.objetivos[0];
  };
  const LOGRADO = { estado: 'logrado', logradoEl: '2026-12-28' } as const;

  it.each([
    [
      'lo que ya se cerró no lo reabre lo que ella contestó',
      LOGRADO,
      { estado: 'acordado', acordadoEl: '2026-12-20', respuestaVista: 'r1' },
      { ...LOGRADO, acordadoEl: '2026-12-20', respuestaVista: 'r1' },
    ],
    [
      'logrado en los dos, el primer día',
      LOGRADO,
      { ...LOGRADO, logradoEl: '2026-12-29' },
      { ...LOGRADO, logradoEl: '2026-12-28' },
    ],
    [
      'lo que contestó a lo que decía antes no vale para lo que dice ahora',
      { texto: 'Otra cosa', vuelta: 2 },
      { estado: 'acordado', acordadoEl: '2026-12-20', respuestaVista: 'r1' },
      {
        texto: 'Otra cosa',
        vuelta: 2,
        estado: 'propuesto',
        acordadoEl: null,
        respuestaVista: 'r1',
      },
    ],
    [
      'si en el viejo no había pasado nada, vale el nuevo',
      { texto: 'Otra cosa', vuelta: 2, estado: 'acordado', acordadoEl: '2026-12-21' },
      { revisar: '2027-02-01' },
      { vuelta: 2, estado: 'acordado', acordadoEl: '2026-12-21', revisar: '2027-02-01' },
    ],
    [
      'lo que ha dicho ella va antes que lo que marcó quien acompaña',
      { estado: 'acordado', acordadoEl: '2026-12-22' },
      { estado: 'ahoraNo', respuestaVista: 'r1' },
      { estado: 'ahoraNo', acordadoEl: null, respuestaVista: 'r1' },
    ],
    [
      'dos días para mirarlo: el primero',
      { revisar: '2027-02-01' },
      { revisar: '2027-01-10' },
      { revisar: '2027-01-10', estado: 'propuesto' },
    ],
  ] as const)('%s', (_que, uno, otro, resultado) => {
    expect(queda(uno, otro)).toMatchObject(resultado);
  });

  it('retomado en los dos, en uno como acordado y en otro por hablar: falta hablarlo', () => {
    const dejado = { ...base, estado: 'dejado' as const, acordadoEl: '2026-12-20' };
    expect(
      queda({ estado: 'acordado' }, { estado: 'propuesto', acordadoEl: null, vuelta: 2 }, dejado),
    ).toMatchObject({ estado: 'propuesto', acordadoEl: null, vuelta: 2 });
  });

  it('logrado en uno y dejado en el otro, o dos textos distintos: decide la persona', () => {
    expect(queda(LOGRADO, { estado: 'dejado' })).toBeUndefined();
    expect(queda({ texto: 'Una cosa' }, { texto: 'Otra' })).toBeUndefined();
  });

  it('quitado en uno y cambiado en el otro: se queda, que quitarlo se puede repetir', () => {
    const proceso = procesoDe(MARTA, { objetivos: [base] });
    const cambiado = { objetivos: [{ ...base, texto: 'Otra cosa', vuelta: 2 }] };
    const junto = juntas(proceso, { objetivos: [] }, cambiado);
    // O se queda, o se pregunta. Lo que no puede es irse callando.
    if (junto !== null) expect(junto.objetivos).toHaveLength(1);
    // Sin tocar, sí se va.
    expect(juntas(proceso, { objetivos: [] }, {})?.objetivos).toEqual([]);
  });

  it('los dos acogieron lo mismo que propuso ella: uno solo', () => {
    const suya = objetivoDe({
      id: 'suya',
      deElla: true,
      desde: '2026-12-29',
      acordadoEl: '2026-12-29',
    });
    const antes = { ...suya, desde: '2026-12-28', acordadoEl: '2026-12-28' };
    const junto = juntas(procesoDe(MARTA), { objetivos: [suya] }, { objetivos: [antes] });
    expect(junto?.objetivos).toEqual([antes]);
    // Y si después cada uno hizo una cosa con él, sigue siendo uno.
    const logrado = { ...suya, estado: 'logrado', logradoEl: '2026-12-29' } as const;
    expect(
      juntas(procesoDe(MARTA), { objetivos: [logrado] }, { objetivos: [antes] })?.objetivos,
    ).toEqual([{ ...logrado, desde: '2026-12-28', acordadoEl: '2026-12-28' }]);
  });
});

describe('el proceso', () => {
  const cierre = {
    dia: '2026-12-29',
    motivo: 'loDejamos',
    balance: 'Fue bueno.',
    palabras: '',
    hechoEn: '2026-12-29T10:00:00.000Z',
  } as const;

  it('cerrado en los dos con lo mismo: se cerró cuando el primero', () => {
    const despues = { ...cierre, hechoEn: '2026-12-29T18:00:00.000Z' };
    expect(juntas(procesoDe(MARTA), { cierre }, { cierre: despues })?.cierre).toEqual(cierre);
    // Uno de una versión que no lo apuntaba.
    const { hechoEn: _hechoEn, ...sinSaber } = cierre;
    expect(juntas(procesoDe(MARTA), { cierre }, { cierre: sinSaber })?.cierre).toEqual(cierre);
  });

  it('cerrado en los dos con otras palabras: decide la persona', () => {
    const otro = { ...cierre, balance: 'Costó.' };
    expect(juntas(procesoDe(MARTA), { cierre }, { cierre: otro })).toBeNull();
  });

  it('cerrado en uno mientras en el otro se añadía algo: están las dos cosas', () => {
    const objetivos = [objetivoDe()];
    expect(juntas(procesoDe(MARTA), { cierre }, { objetivos })).toMatchObject({
      cierre,
      objetivos,
    });
  });

  it('reabierto en uno: lo que se escribió al cerrar viene con él', () => {
    const cerrado = procesoDe(MARTA, { cierre });
    const temas = [{ id: 't1', texto: 'El perdón', desde: '2026-12-01', hasta: null }];
    expect(juntas(cerrado, { cierre: null, cierreDeAntes: cierre }, { temas })).toMatchObject({
      cierre: null,
      cierreDeAntes: cierre,
      temas,
    });
  });

  it('las etapas quedan por días, vengan de donde vengan', () => {
    const paso = (etapa: 'fundamentos' | 'integracion', dia: string) => ({ etapa, dia });
    const junto = juntas(
      procesoDe(MARTA),
      { pasos: [paso('fundamentos', '2026-12-20')] },
      { pasos: [paso('integracion', '2026-12-10')] },
    );
    expect(junto?.pasos.map(({ dia }) => dia)).toEqual(['2026-12-10', '2026-12-20']);
    // El mismo día y dos distintas: solo puede estar en una.
    const mismoDia = [
      { pasos: [paso('fundamentos', '2026-12-20')] },
      { pasos: [paso('integracion', '2026-12-20')] },
    ] as const;
    expect(
      juntas(
        procesoDe(MARTA),
        { pasos: [...mismoDia[0].pasos] },
        { pasos: [...mismoDia[1].pasos] },
      ),
    ).toBeNull();
  });
});

describe('con quién se comparte', () => {
  const encendido = { etapa: true, proxima: true, encargos: true };
  const invitacion = { id: 'i1', codigo: 'ABCD2345', vence: '2027-01-05T00:00:00.000Z' };

  it('terminó en uno mientras en el otro se encendía algo: no aparece encendido en el siguiente', () => {
    const antes = vinculoDe(MARTA, { acompanamientoId: 'a1', leido: ['r1'] });
    const junto = juntas(
      antes,
      { acompanamientoId: '', leido: [] },
      { comparto: encendido, palabras: { texto: 'Ánimo', dia: '2026-12-29' }, leido: ['r1', 'r2'] },
    );
    expect(junto).toMatchObject({ acompanamientoId: '', palabras: null });
    expect(Object.values(junto?.comparto ?? encendido)).toEqual([false, false, false]);
  });

  it('en cada uno se hizo una invitación: vale una, y la otra se retira', () => {
    const otra = { ...invitacion, id: 'i2', codigo: 'EFGH6789' };
    const junto = juntas(vinculoDe(MARTA), { invitacion }, { invitacion: otra });
    const ids = [junto?.invitacion?.id, ...(junto?.porRetirar ?? [])].sort();
    expect(ids).toEqual(['i1', 'i2']);
    // Una que no llegó al servidor no gana a otra que sí.
    const sinLlegar = { ...otra, vence: null };
    expect(juntas(vinculoDe(MARTA), { invitacion }, { invitacion: sinLlegar })).toMatchObject({
      invitacion,
      porRetirar: ['i2'],
    });
  });

  it('retirada en uno: no vuelve', () => {
    const antes = vinculoDe(MARTA, { invitacion });
    expect(juntas(antes, { invitacion: null }, { miNombre: 'Elisa' })).toMatchObject({
      invitacion: null,
      porRetirar: [],
      miNombre: 'Elisa',
    });
  });

  it('dos acompañamientos distintos, o dos ánimos distintos: decide la persona', () => {
    const palabras = (texto: string) => ({ palabras: { texto, dia: '2026-12-29' } });
    expect(
      juntas(vinculoDe(MARTA), { acompanamientoId: 'a1' }, { acompanamientoId: 'a2' }),
    ).toBeNull();
    expect(juntas(vinculoDe(MARTA), palabras('Ánimo'), palabras('Vas bien'))).toBeNull();
  });
});

describe('lo de quien es acompañado', () => {
  const respuesta = (mas: object) => ({
    id: 'r1',
    objetivoId: 'o1',
    vuelta: 1,
    respuesta: 'acepto' as const,
    dia: '2026-12-28',
    nota: '',
    ...mas,
  });

  it('contestó a la vuelta de antes en uno y a la de ahora en el otro: vale la de ahora', () => {
    const vieja = respuesta({ id: 'r1', dia: '2026-12-29' });
    const nueva = respuesta({ id: 'r2', vuelta: 2, respuesta: 'hablarlo' });
    const junto = juntas(
      mioDe('a1'),
      { respuestas: [vieja], acepte: [{ id: 'o1', texto: 'Orar', dia: '2026-12-29' }] },
      { respuestas: [nueva] },
    );
    expect(junto?.respuestas).toEqual([nueva]);
    expect(junto?.acepte).toEqual([]);
  });

  it('cambió de idea en uno solo: vale esa', () => {
    const antes = mioDe('a1', { respuestas: [respuesta({})] });
    const otra = [respuesta({ id: 'r2', respuesta: 'ahoraNo' })];
    expect(juntas(antes, { respuestas: otra }, { hechos: ['e1'] })).toMatchObject({
      respuestas: otra,
      hechos: ['e1'],
    });
  });

  it('en los dos cambió de idea, y no igual: ante la duda, no ha dicho que sí', () => {
    const antes = mioDe('a1', { respuestas: [respuesta({ respuesta: 'hablarlo' })] });
    const junto = juntas(
      antes,
      { respuestas: [respuesta({ id: 'r2' })] },
      { respuestas: [respuesta({ id: 'r3', respuesta: 'ahoraNo' })] },
    );
    expect(junto?.respuestas.map(({ id }) => id)).toEqual(['r3']);
  });

  it('el mismo avance corregido de dos maneras: decide la persona', () => {
    const avance = { id: 'v1', dia: '2026-12-28', texto: 'Oré', objetivoId: '', compartido: false };
    const antes = mioDe('a1', { avances: [avance] });
    const con = (mas: object) => ({ avances: [{ ...avance, ...mas }] });
    expect(juntas(antes, con({ texto: 'Oré ayer' }), con({ texto: 'Oré hoy' }))).toBeNull();
    // Dejar de enseñarlo en uno vale aunque en el otro se cambiara el día.
    const ensenado = mioDe('a1', { avances: [{ ...avance, compartido: true }] });
    expect(
      juntas(ensenado, con({ compartido: false }), con({ compartido: true, dia: '2026-12-29' }))
        ?.avances,
    ).toEqual([{ ...avance, dia: '2026-12-29' }]);
  });

  it('en pausa en uno: no se vuelve a enseñar por lo que pasara en el otro', () => {
    expect(juntas(mioDe('a1'), { enPausa: true }, { hechos: ['e1'] })?.enPausa).toBe(true);
  });
});

describe('lo que no se junta', () => {
  it('dos textos para la misma nota protegida, ni medio sello de cada uno', () => {
    const antes = notaDe(MARTA);
    const [una, otra] = [notaDe(MARTA), notaDe(MARTA)];
    expect(juntas(antes, una, otra)).toBeNull();
    // Cambiado solo en uno, y el día de mirarla en el otro.
    expect(juntas(antes, una, { repasar: '2027-06-01' })).toMatchObject({
      selloId: una.selloId,
      sobre: una.sobre,
      repasar: '2027-06-01',
    });
  });

  it('dos cosas de clases distintas', () => {
    const antes = vinculoDe(MARTA);
    expect(juntarAcompanamiento({ antes, aqui: antes, alli: atencionDe(MARTA) })).toBeNull();
  });

  it('lo que junto no cabría en el servidor', () => {
    const lleno = (de: string) => ({
      avances: Array.from({ length: 400 }, (_, i) => ({
        id: `${de}${i}`,
        dia: '2026-12-28',
        texto: 'a'.repeat(2000),
        objetivoId: '',
        compartido: false,
      })),
    });
    expect(juntas(mioDe('a1'), lleno('x'), lleno('y'))).toBeNull();
    expect(juntas(mioDe('a1'), lleno('x'), {})?.avances).toHaveLength(400);
  });
});

describe('creado en los dos sin saber el uno del otro', () => {
  const desdeNada = <C extends ContenidoAcompanamiento>(aqui: C, alli: C): C | null => {
    const antes = deLaNada(aqui, alli);
    return antes === null ? null : (juntarAcompanamiento({ antes, aqui, alli }) as C | null);
  };

  it('el proceso, el vínculo, la atención y lo mío se juntan', () => {
    const [uno, otro] = [objetivoDe(), objetivoDe()];
    expect(
      desdeNada(procesoDe(MARTA, { objetivos: [uno] }), procesoDe(MARTA, { objetivos: [otro] }))
        ?.objetivos,
    ).toHaveLength(2);
    expect(
      desdeNada(vinculoDe(MARTA, { miNombre: 'Elisa' }), vinculoDe(MARTA, { leido: ['r1'] })),
    ).toMatchObject({ miNombre: 'Elisa', leido: ['r1'] });
    const atencion = atencionDe(MARTA, { desde: '2026-12-29' });
    expect(
      desdeNada(atencion, atencionDe(MARTA, { desde: '2026-12-29', motivo: 'Operación' })),
    ).toMatchObject({
      desde: '2026-12-29',
      motivo: 'Operación',
    });
    expect(
      desdeNada(mioDe('a1', { hechos: ['e1'] }), mioDe('a1', { hechos: ['e2'] }))?.hechos,
    ).toEqual(expect.arrayContaining(['e1', 'e2']));
  });

  it('un avance o una nota, solo si dicen lo mismo', () => {
    const avance = {
      clase: 'avance',
      personaId: MARTA,
      dia: '2026-12-28',
      texto: 'Se la ve bien',
      que: 'paso',
      objetivoId: '',
    } as const;
    expect(desdeNada(avance, { ...avance })).toEqual(avance);
    expect(desdeNada(notaDe(MARTA), notaDe(MARTA))).toBeNull();
  });
});

it('hagan lo que hagan los dos, nada de lo que añadió cada uno falta', () => {
  // Siempre las mismas vueltas: si falla, se puede repetir.
  let semilla = 7;
  const azar = (hasta: number): number => {
    semilla = (semilla * 48271) % 2147483647;
    return semilla % hasta;
  };
  const toque = (lo: ReturnType<typeof mioDe>, de: string) => {
    const id = `${de}${azar(1_000_000)}`;
    const dia = `2026-12-${10 + azar(19)}`;
    switch (azar(5)) {
      case 0:
        return {
          ...lo,
          avances: [
            ...lo.avances,
            { id, dia, texto: id, objetivoId: '', compartido: azar(2) === 0 },
          ],
        };
      case 1:
        return { ...lo, propuestos: [...lo.propuestos, { id, texto: id, dia }] };
      case 2:
        return { ...lo, hechos: [...lo.hechos, id] };
      case 3:
        return { ...lo, avances: lo.avances.slice(1) };
      default:
        return { ...lo, hablar: { id, dia } };
    }
  };
  const varios = (lo: ReturnType<typeof mioDe>, de: string) => {
    let queda = lo;
    for (let i = 0; i < 6; i += 1) queda = toque(queda, de);
    return queda;
  };
  for (let vez = 0; vez < 200; vez += 1) {
    const antes = varios(mioDe('a1'), 'antes');
    const [aqui, alli] = [varios(antes, 'uno'), varios(antes, 'otro')];
    const junto = juntarAcompanamiento({ antes, aqui, alli }) as ReturnType<typeof mioDe> | null;
    expect(junto).not.toBeNull();
    for (const lista of ['avances', 'propuestos'] as const) {
      const estan = new Set(junto?.[lista].map(({ id }) => id));
      const eran = new Set(antes[lista].map(({ id }) => id));
      const nuevos = [...aqui[lista], ...alli[lista]].filter(({ id }) => !eran.has(id));
      expect(nuevos.filter(({ id }) => !estan.has(id))).toEqual([]);
      expect(estan.size).toBe(junto?.[lista].length);
    }
    expect(junto?.hechos).toEqual(expect.arrayContaining([...aqui.hechos, ...alli.hechos]));
  }
});

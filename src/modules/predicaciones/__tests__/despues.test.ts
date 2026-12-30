// Series, ilustraciones, las veces que se dio y lo que se manda fuera.
import { inicializarI18n } from '@shared/i18n';
import { MAXIMO_DE_ENSAYOS, type Vez } from '@shared/services/contenido/predicacion';

import { esquemaContenidoPredicacion } from '../models/predicacion';
import { textoParaCompartir } from '../use-cases/compartir';
import {
  conEnsayo,
  conVez,
  laUltimaVez,
  seQuedoSinContar,
  vezPorContar,
} from '../use-cases/despues';
import { paraOtraVez, vecesDe } from '../use-cases/gestionPredicaciones';
import {
  bloqueDeIlustracion,
  buscarIlustraciones,
  ilustracionesConSusUsos,
  llenarConIlustracion,
  prepararIlustracion,
} from '../use-cases/ilustraciones';
import { otraDeLaSerie, serieDe, seriesDe } from '../use-cases/series';
import { bloque, ilustracion, juan10, predicacion } from './predicacionDePrueba';

const t = inicializarI18n().getFixedT('es');
const AHORA = new Date('2027-01-12T10:00:00.000Z');
const vez = (cambio: Partial<Vez> = {}): Vez => ({
  id: 'v1',
  fecha: '2026-06-01',
  lugar: 'En casa',
  minutos: 30,
  comoFue: 'Bien',
  cambiaria: '',
  ...cambio,
});

describe('las series', () => {
  const uno = predicacion({ id: 'uno', serie: 'Yo soy', fecha: '2027-01-10', minutos: 30 });
  const dos = predicacion({
    id: 'dos',
    serie: 'yo  soy ',
    fecha: '2027-01-17',
    lugar: 'Salón grande',
    minutos: 40,
    actualizadoEn: '2026-12-20T10:00:00.000Z',
  });
  const sinDia = predicacion({ id: 'sin-dia', serie: 'Yo Soy', fecha: null });
  const suelta = predicacion({ id: 'suelta' });

  it('van juntas aunque el nombre no se escribiera igual, y en orden', () => {
    const [serie, ...otras] = seriesDe([sinDia, dos, suelta, uno]);
    expect(otras).toEqual([]);
    expect(serie?.nombre).toBe('yo  soy');
    expect(serie?.suyas.map(({ id }) => id)).toEqual(['uno', 'dos', 'sin-dia']);
  });

  it('la que se ha tocado hace menos, primero', () => {
    const otra = predicacion({ serie: 'Salmos', actualizadoEn: '2026-12-25T10:00:00.000Z' });
    expect(seriesDe([uno, dos, otra]).map(({ nombre }) => nombre)).toEqual(['Salmos', 'yo  soy']);
    expect(serieDe([uno, dos, otra], uno)?.suyas).toHaveLength(2);
    expect(serieDe([uno, dos], suelta)).toBeNull();
  });

  it('otra de la misma ya trae el sitio y lo que suele durar', () => {
    expect(otraDeLaSerie({ nombre: 'Yo soy', suyas: [uno, dos] })).toEqual({
      serie: 'Yo soy',
      clase: 'predicacion',
      hora: '11:00',
      lugar: 'Salón grande',
      minutos: 40,
    });
  });
});

describe('las ilustraciones', () => {
  it('sin título se llama como empieza, y vacía no se guarda', () => {
    const borrador = { titulo: ' ', texto: ' El farero la encendía.\nSiempre. ', pasajes: [] };
    expect(prepararIlustracion(borrador)).toEqual({
      clase: 'ilustracion',
      titulo: 'El farero la encendía.',
      texto: 'El farero la encendía.\nSiempre.',
      pasajes: [],
    });
    expect(() => prepararIlustracion({ ...borrador, texto: '' })).toThrow();
  });

  it('al traerla se copia, y se sabe de cuál salió', () => {
    const una = ilustracion({ pasajes: [juan10] });
    const nuevo = bloqueDeIlustracion(una);
    expect(nuevo).toMatchObject({
      clase: 'ilustracion',
      titulo: una.titulo,
      texto: una.texto,
      pasajes: [juan10],
      deIlustracion: 'i1',
    });
    expect(nuevo.id).not.toBe(una.id);
    const hueco = bloque('hueco', { clase: 'ilustracion', texto: '', minutos: 4 });
    expect(llenarConIlustracion(hueco, una)).toMatchObject({ id: 'hueco', minutos: 4 });
  });

  it('se ve en cuáles se ha usado, aunque se use dos veces en la misma', () => {
    const una = ilustracion();
    const sinUsar = ilustracion({ id: 'i2', creadoEn: '2026-12-05T10:00:00.000Z' });
    const con = bloque('con', { deIlustracion: bloqueDeIlustracion(una).deIlustracion });
    const predicaciones = [
      predicacion({ id: 'enero', fecha: '2027-01-10', bloques: [con, { ...con, id: 'x' }] }),
      predicacion({ id: 'marzo', fecha: '2027-03-10', bloques: [con] }),
      predicacion({ id: 'ninguna', bloques: [bloque('a')] }),
    ];
    const lista = ilustracionesConSusUsos([una, sinUsar], predicaciones);
    expect(
      lista.map(({ ilustracion: suya, usadaEn }) => [suya.id, usadaEn.map(({ id }) => id)]),
    ).toEqual([
      ['i2', []],
      ['i1', ['marzo', 'enero']],
    ]);
    expect(buscarIlustraciones(lista, 'LAMPARA barcos')).toHaveLength(2);
    expect(buscarIlustraciones(lista, 'lámpara submarino')).toEqual([]);
    expect(buscarIlustraciones(lista, ' ')).toBe(lista);
  });
});

describe('las veces que se dio', () => {
  it('la que ya pasó cuenta aunque no se haya dicho cómo fue', () => {
    const una = predicacion({ veces: [vez()] });
    expect(vecesDe(una, AHORA).map(({ fecha }) => fecha)).toEqual(['2026-06-01', '2027-01-10']);
    expect(vecesDe(una, new Date('2027-01-01T10:00:00.000Z'))).toHaveLength(1);
    // Siempre es la misma: dos teléfonos no la cuentan dos veces.
    expect(vecesDe(una, AHORA)).toEqual(vecesDe(una, AHORA));
  });

  it('se pregunta una vez: contada, ya no', () => {
    const una = predicacion();
    expect(seQuedoSinContar(una, AHORA)).toBe(true);
    expect(seQuedoSinContar({ ...una, veces: [vez({ fecha: '2027-01-10' })] }, AHORA)).toBe(false);
    expect(seQuedoSinContar({ ...una, fecha: '2027-02-01' }, AHORA)).toBe(false);
    expect(seQuedoSinContar({ ...una, fecha: null }, AHORA)).toBe(false);
    // Se aplazó y ya se contó: no se pregunta por el día que no fue.
    expect(seQuedoSinContar({ ...una, veces: [vez({ fecha: '2027-01-11' })] }, AHORA)).toBe(false);
    // Las que trajo de la que se copió no son de esta.
    const deAntes = vez({ fecha: '2027-01-10', deAntes: true });
    expect(seQuedoSinContar({ ...una, veces: [deAntes] }, AHORA)).toBe(true);
  });

  it('ya viene puesto lo que se sabe: el día, el sitio y lo que duró', () => {
    expect(vezPorContar(predicacion(), AHORA, 1_900)).toMatchObject({
      fecha: '2027-01-10',
      lugar: 'Salón de arriba',
      minutos: 32,
      comoFue: '',
    });
    // Se adelantó: fue hoy, y no el día que ponía.
    expect(vezPorContar(predicacion({ fecha: '2027-02-01' }), AHORA)).toMatchObject({
      fecha: '2027-01-12',
      minutos: null,
    });
  });

  it('apuntarla otra vez la corrige, y quedan en orden', () => {
    const primera = conVez([vez({ id: 'nueva', fecha: '2027-01-10' })], vez());
    expect(primera.map(({ id }) => id)).toEqual(['v1', 'nueva']);
    const corregida = conVez(primera, vez({ comoFue: 'Mejor' }));
    expect(corregida).toHaveLength(2);
    expect(corregida[0]?.comoFue).toBe('Mejor');
    expect(() => conVez([], vez({ comoFue: 'a'.repeat(5_001) }))).toThrow();
  });

  it('al volver a prepararla está a mano lo que se apuntó, y al darla deja de estarlo', () => {
    const otraVez = { fecha: '2027-01-17', veces: [vez({ cambiaria: 'Menos introducción.' })] };
    expect(laUltimaVez(predicacion(otraVez), AHORA)?.cambiaria).toBe('Menos introducción.');
    expect(laUltimaVez(predicacion({ ...otraVez, fecha: '2027-01-10' }), AHORA)).toBeNull();
    // Sin nada que sirva para hacerla mejor, no se enseña.
    expect(
      laUltimaVez(predicacion({ ...otraVez, veces: [vez({ minutos: null })] }), AHORA),
    ).toBeNull();
    expect(laUltimaVez(predicacion({ fecha: '2027-01-17', veces: [] }), AHORA)).toBeNull();
  });

  it('de los ensayos se guardan los últimos', () => {
    const ensayo = (n: number) => ({
      fecha: new Date(Date.UTC(2027, 0, n)).toISOString(),
      segundos: n,
      porBloque: [],
    });
    let ensayos: ReturnType<typeof conEnsayo> = [];
    for (let n = 1; n <= MAXIMO_DE_ENSAYOS + 3; n += 1) ensayos = conEnsayo(ensayos, ensayo(n));
    expect(ensayos).toHaveLength(MAXIMO_DE_ENSAYOS);
    expect(ensayos.at(-1)?.segundos).toBe(MAXIMO_DE_ENSAYOS + 3);
  });

  it('usarla otra vez se lleva el bosquejo y su historia, y no los días ni los ensayos', () => {
    const una = predicacion({
      bloques: [bloque('a')],
      veces: [vez()],
      diasDePasos: [{ id: 'b', dia: '2027-01-05' }],
      ensayos: [{ fecha: '2027-01-09T18:00:00.000Z', segundos: 60, porBloque: [] }],
    });
    const nueva = paraOtraVez(una, AHORA);
    expect(nueva).toMatchObject({
      fecha: null,
      diasDePasos: [],
      ensayos: [],
      bloques: una.bloques,
    });
    expect(nueva.veces.map(({ fecha }) => fecha)).toEqual(['2026-06-01', '2027-01-10']);
    expect(esquemaContenidoPredicacion.safeParse(nueva).success).toBe(true);
  });
});

describe('lo que se comparte', () => {
  const una = predicacion({
    serie: 'Yo soy',
    estudio: {
      respuestas: [{ pregunta: 'queMeDice', texto: 'Algo muy mío' }],
      apuntes: 'Un apunte mío',
    },
    veces: [vez({ comoFue: 'Me puse nervioso' })],
    bloques: [
      bloque('a', { titulo: 'Las llama', texto: 'Por su nombre.', pasajes: [juan10] }),
      bloque('hueco', { clase: 'conclusion', texto: ' ', minutos: 3 }),
      bloque('b', { clase: 'libre', texto: 'Lo que se escribió de una pieza.' }),
    ],
  });

  it('entero: la idea y el bosquejo, y nada de lo que se guardó para sí', () => {
    const texto = textoParaCompartir(t, 'es', una, 'entero');
    expect(texto).toBe(
      [
        'El buen pastor',
        'Predicación · 10 de enero de 2027 · Salón de arriba',
        'Serie: Yo soy',
        'Juan 10:11-16',
        '',
        'La idea: Conoce a cada una',
        '',
        'Punto: Las llama',
        'Juan 10:11-16',
        'Por su nombre.',
        '',
        'Lo que se escribió de una pieza.',
      ].join('\n'),
    );
  });

  it('la hoja para el grupo: el título, los pasajes, la idea y de qué hablar', () => {
    const texto = textoParaCompartir(t, 'es', una, 'grupo');
    expect(texto.split('\n\n').slice(0, 3)).toEqual([
      'El buen pastor',
      'Juan 10:11-16',
      'Conoce a cada una',
    ]);
    expect(texto.match(/¿/g)).toHaveLength(3);
    for (const suyo of ['mío', 'nervioso', 'Las llama', 'Salón']) {
      expect(texto).not.toContain(suyo);
    }
  });

  it('una recién empezada no deja huecos', () => {
    const vacia = predicacion({ idea: '', fecha: null, lugar: '', pasajes: [] });
    expect(textoParaCompartir(t, 'es', vacia, 'entero')).toBe('El buen pastor\nPredicación');
  });
});

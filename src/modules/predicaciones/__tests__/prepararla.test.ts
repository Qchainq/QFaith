// Empezar una, estudiarla, saber por dónde se va y repartir lo que falta.
import { moverDia } from '@shared/i18n/calendario';
import { inicializarI18n } from '@shared/i18n';
import { esErrorApp } from '@shared/errores/erroresApp';

import { esquemaContenidoPredicacion, LARGO_DE_LA_IDEA, tallerVacio } from '../models/predicacion';
import { esPasoPorDefecto, paraEmpezar, soloLaIdea } from '../use-cases/empezar';
import {
  ETAPAS_DEL_ESTUDIO,
  llevarALosApuntes,
  PREGUNTAS_DE_LA_IDEA,
  PREGUNTAS_DEL_ESTUDIO,
  responder,
  respuestaA,
} from '../use-cases/estudio';
import { hayAlgoEn, PARADAS, paradaEnLaQueVa, siguienteParada } from '../use-cases/paradas';
import { repartirPasos } from '../use-cases/repartirPasos';
import { bloque, juan10, paso, predicacion } from './predicacionDePrueba';

const t = inicializarI18n().getFixedT('es');

const queDice = (hacer: () => unknown): string | null => {
  try {
    hacer();
    return null;
  } catch (causa) {
    return esErrorApp(causa) ? causa.claveMensaje : 'otro';
  }
};

describe('empezar una', () => {
  it('con un pasaje basta: se llama como él y lo lleva puesto', () => {
    const una = paraEmpezar(t, { sobre: ' juan 10 ' });
    expect(una).toMatchObject({
      titulo: 'Sobre Juan 10',
      clase: 'predicacion',
      fecha: null,
      pasajes: [{ libro: 'JHN', capitulo: 10, versiculoInicio: null, versiculoFin: null }],
      idea: '',
    });
    expect(una.pasos.length).toBeGreaterThan(0);
    expect(una.pasos.every(({ texto }) => esPasoPorDefecto(texto))).toBe(true);
    // Elegirlo ya está hecho. Con un tema, no.
    expect(una.pasos.map(({ hecho }) => hecho)).toEqual([true, false, false, false, false]);
    expect(paraEmpezar(t, { sobre: 'La viña' }).pasos.some(({ hecho }) => hecho)).toBe(false);
    // Se puede guardar tal cual.
    expect(esquemaContenidoPredicacion.safeParse({ ...tallerVacio(), ...una }).success).toBe(true);
  });

  it('con un tema, se llama como el tema, y lleva los pasajes que nombre', () => {
    expect(paraEmpezar(t, { sobre: 'La esperanza' })).toMatchObject({
      titulo: 'La esperanza',
      pasajes: [],
      idea: '',
    });
    expect(paraEmpezar(t, { sobre: 'La espera, con Juan 10:11' }).pasajes).toHaveLength(1);
  });

  it('un tema contado largo no se corta: entero va a la idea', () => {
    const largo = 'Que esperar no es quedarse quieto, sino seguir haciendo lo que toca '.repeat(3);
    const una = paraEmpezar(t, { sobre: largo });
    expect(una.titulo.length).toBeLessThan(100);
    expect(una.idea).toBe(largo.trim());
  });

  it('el título que se ponga manda, y lo demás se guarda si tiene sentido', () => {
    expect(
      paraEmpezar(t, {
        sobre: 'Juan 10',
        titulo: 'El buen pastor',
        clase: 'ensenanza',
        fecha: '2027-01-10',
        hora: '11:00',
        minutos: 35,
        serie: 'Yo soy',
        lugar: 'En casa',
      }),
    ).toMatchObject({
      titulo: 'El buen pastor',
      clase: 'ensenanza',
      hora: '11:00',
      minutos: 35,
      serie: 'Yo soy',
      lugar: 'En casa',
    });
    // Sin día, la hora no es de ninguno.
    expect(paraEmpezar(t, { sobre: 'Juan 10', hora: '11:00', aviso: 60 })).toMatchObject({
      hora: null,
      aviso: null,
    });
  });

  it('sin decir de qué, se pide', () => {
    expect(queDice(() => paraEmpezar(t, { sobre: '  ' }))).toBe('predicaciones.errores.sinTema');
    expect(queDice(() => soloLaIdea(t, '\n'))).toBe('predicaciones.errores.sinIdea');
  });

  it('solo la idea: se llama como empieza, y se guarda entera', () => {
    expect(soloLaIdea(t, 'El que llama a la puerta\nno la tira')).toMatchObject({
      titulo: 'El que llama a la puerta',
      idea: 'El que llama a la puerta\nno la tira',
      fecha: null,
    });
    const larga = 'a'.repeat(LARGO_DE_LA_IDEA + 1);
    expect(soloLaIdea(t, larga)).toMatchObject({ idea: '', estudio: { apuntes: larga } });
  });
});

describe('el estudio', () => {
  const vacio = tallerVacio().estudio;

  it('cada pregunta tiene su texto y su sitio', () => {
    const todas = [
      ...ETAPAS_DEL_ESTUDIO.flatMap((etapa) => PREGUNTAS_DEL_ESTUDIO[etapa]),
      ...PREGUNTAS_DE_LA_IDEA,
    ];
    expect(new Set(todas).size).toBe(todas.length);
    for (const pregunta of todas) {
      expect(t(`predicaciones.estudio.preguntas.${pregunta}`)).toMatch(/^¿.+\?$/);
      // Es lo que cabe en lo guardado.
      expect(pregunta.length).toBeLessThanOrEqual(40);
    }
  });

  it('contestar otra vez cambia la respuesta y no la repite', () => {
    const uno = responder(vacio, 'quienHabla', 'Él');
    const dos = responder(responder(uno, 'queSeRepite', 'La voz'), 'quienHabla', 'Él, a ellos');
    expect(dos.respuestas).toHaveLength(2);
    expect(respuestaA(dos, 'quienHabla')).toBe('Él, a ellos');
    expect(respuestaA(dos, 'queMeDice')).toBe('');
    expect(vacio.respuestas).toEqual([]);
  });

  it('lo que se lleva a los apuntes va aparte, y una sola vez', () => {
    const uno = llevarALosApuntes(vacio, ' Primera ');
    const dos = llevarALosApuntes(uno, 'Segunda');
    expect(dos.apuntes).toBe('Primera\n\nSegunda');
    expect(llevarALosApuntes(dos, 'Primera')).toBe(dos);
    expect(llevarALosApuntes(dos, ' ')).toBe(dos);
  });
});

describe('por cuál de las paradas se va', () => {
  const nueva = predicacion({ pasajes: [], idea: '' });

  it('sin nada, por el pasaje. Con el pasaje, por el estudio', () => {
    expect(paradaEnLaQueVa(nueva)).toBe('pasaje');
    expect(paradaEnLaQueVa({ ...nueva, pasajes: [juan10] })).toBe('estudio');
  });

  it('por donde se ha escrito lo último, y de la idea se pasa al bosquejo', () => {
    const estudio = { respuestas: [], apuntes: 'Algo' };
    expect(paradaEnLaQueVa({ ...nueva, estudio })).toBe('estudio');
    expect(paradaEnLaQueVa({ ...nueva, estudio, idea: 'Una' })).toBe('bosquejo');
    expect(paradaEnLaQueVa({ ...nueva, bosquejo: 'De antes' })).toBe('bosquejo');
    // Las preguntas que la buscan son de la idea, aunque se guarden con las del estudio.
    const buscandola = {
      respuestas: [{ pregunta: 'deQueHabla', texto: 'Del Pastor' }],
      apuntes: '',
    };
    expect(hayAlgoEn({ ...nueva, estudio: buscandola }, 'estudio')).toBe(false);
    expect(paradaEnLaQueVa({ ...nueva, estudio: buscandola })).toBe('idea');
    const ensayos = [{ fecha: '2027-01-09T18:00:00.000Z', segundos: 60, porBloque: [] }];
    expect(paradaEnLaQueVa({ ...nueva, ensayos })).toBe('ensayo');
  });

  it('una forma recién puesta, con sus huecos sin llenar, todavía no es un bosquejo', () => {
    const conHuecos = { ...nueva, bloques: [bloque('a', { texto: '' })] };
    expect(hayAlgoEn(conHuecos, 'bosquejo')).toBe(false);
  });

  it('cada una lleva a la siguiente, y la última a ninguna', () => {
    expect(PARADAS.map(siguienteParada)).toEqual([...PARADAS.slice(1), null]);
  });
});

describe('repartir los pasos hasta el día', () => {
  const hoy = '2027-01-04';
  const pasos = (cuantos: number) =>
    Array.from({ length: cuantos }, (_, i) => ({ ...paso(`p${i}`), dia: null }));
  const dias = (cuantos: number, faltan: number) =>
    repartirPasos(pasos(cuantos), { hoy, fecha: moverDia(hoy, faltan) })?.map(({ dia }) => dia);

  it('el primero hoy y el último la víspera, en orden', () => {
    expect(dias(5, 6)).toEqual([
      '2027-01-04',
      '2027-01-05',
      '2027-01-07',
      '2027-01-08',
      '2027-01-09',
    ]);
    expect(dias(1, 6)).toEqual(['2027-01-09']);
  });

  it('nunca antes de hoy, ni el mismo día si se puede evitar, ni al revés', () => {
    for (let cuantos = 1; cuantos <= 12; cuantos += 1) {
      for (let faltan = 1; faltan <= 20; faltan += 1) {
        const puestos = dias(cuantos, faltan) ?? [];
        expect([...puestos].sort()).toEqual(puestos);
        expect(puestos.every((dia) => dia! >= hoy && dia! < moverDia(hoy, faltan))).toBe(true);
      }
    }
  });

  it('si es hoy, todos hoy. Si ya pasó o no tiene día, no hay qué repartir', () => {
    expect(dias(3, 0)).toEqual([hoy, hoy, hoy]);
    expect(dias(3, -1)).toBeUndefined();
    expect(repartirPasos(pasos(2), { hoy, fecha: null })).toBeNull();
  });

  it('lo que ya está hecho no cambia de día, y sin nada pendiente no se toca', () => {
    const hechos = [{ ...paso('a', 'a', true), dia: '2027-01-02' }];
    const fecha = '2027-01-10';
    expect(repartirPasos([...hechos, ...pasos(1)], { hoy, fecha })?.[0]).toEqual(hechos[0]);
    expect(repartirPasos(hechos, { hoy, fecha })).toBeNull();
  });
});

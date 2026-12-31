// Lo que lee una persona de un registro cualquiera, en la papelera y al decidir entre dos
// versiones.
import i18n, { inicializarI18n } from '@shared/i18n';

import type { Descripcion, ValorVisible } from '../describirContenido';
import { presentar, textoDelDato } from '../enPalabras';

beforeAll(() => void inicializarI18n());
const t = () => i18n.getFixedT('es');

const dato = (campo: string, valor: ValorVisible) => textoDelDato(t(), 'es', { campo, valor });
const descripcion = (cambio: Partial<Descripcion> = {}): Descripcion => ({
  tipo: 'prayers',
  legible: true,
  titulo: '',
  texto: '',
  lista: [],
  referencia: null,
  identidad: null,
  datos: [],
  escritos: [],
  enlazado: null,
  protegida: false,
  cuelgaDe: null,
  ...cambio,
});
const presentada = (cambio: Partial<Descripcion>, de?: string) =>
  presentar(t(), 'es', descripcion(cambio), de);

it('una ilustración suelta se llama por lo que es', () => {
  expect(
    presentada({ tipo: 'teachings', queEs: 'ilustracion', titulo: 'La lámpara del faro' }),
  ).toEqual({ titulo: 'La lámpara del faro', detalle: 'Ilustración' });
});

describe('cada clase de valor se lee en palabras', () => {
  it.each<[string, ValorVisible, string]>([
    ['un texto', { clase: 'literal', texto: 'Tal cual' }, 'Categoría: Tal cual'],
    ['una fecha', { clase: 'fecha', dia: '2026-07-15' }, 'Categoría: 15 de julio de 2026'],
    ['nada', { clase: 'vacio' }, 'Categoría: Sin poner'],
    ['ningún día suelto', { clase: 'dias', dias: [] }, 'Categoría: Cada día'],
    ['unos días de la semana', { clase: 'dias', dias: [1, 3] }, 'Categoría: Lunes, Miércoles'],
    [
      'unos pasajes',
      {
        clase: 'pasajes',
        pasajes: [
          { libro: 'JHN', capitulo: 3, versiculoInicio: 16, versiculoFin: 16 },
          { libro: 'PSA', capitulo: 23, versiculoInicio: null, versiculoFin: null },
        ],
      },
      'Categoría: Juan 3:16, Salmo 23',
    ],
    ['un sí o un no', { clase: 'clave', clave: 'contenido.no', siFalta: '' }, 'Categoría: No'],
    // Un código que esta versión no conoce: se enseña antes que callarlo.
    ['una clave nueva', { clase: 'clave', clave: 'no.existe', siFalta: 'xyz' }, 'Categoría: xyz'],
  ])('%s', (_caso, valor, seLee) => {
    expect(dato('category_code', valor)).toBe(seLee);
  });

  it('lo de una predicación, con sus nombres y no con sus códigos', () => {
    const juan = { libro: 'JHN', capitulo: 10, versiculoInicio: 11, versiculoFin: null };
    expect(
      dato('bloques', {
        clase: 'bloques',
        bloques: [
          { clase: 'introduccion', titulo: '', minutos: 5, pasajes: [] },
          { clase: 'punto', titulo: 'Las llama', minutos: null, pasajes: [juan] },
          { clase: 'libre', titulo: '', minutos: null, pasajes: [] },
        ],
      }),
    ).toBe(
      'Partes del bosquejo: Introducción (5 min) · Punto: Las llama (Juan 10:11) · Texto libre',
    );
    expect(
      dato('respuestas', {
        clase: 'respuestas',
        respuestas: [
          { pregunta: 'queSeRepite', texto: 'La voz' },
          { pregunta: 'la que vendrá', texto: 'Otra' },
        ],
      }),
    ).toBe('Lo que contestaste: ¿Qué se repite? La voz · Otra');
    expect(dato('minutos', { clase: 'minutos', minutos: 35 })).toBe('Cuánto dura: 35 min');
    expect(
      dato('pasos', {
        clase: 'pasos',
        pasos: [
          { texto: 'Leerlo', hecho: true, dia: '2027-01-05' },
          { texto: 'Repasarlo', hecho: false },
        ],
      }),
    ).toBe('Preparación: Leerlo (hecho) (5 de enero de 2027) · Repasarlo');
    expect(
      dato('ensayos', {
        clase: 'ensayos',
        ensayos: [{ fecha: '2027-01-09T12:00:00.000Z', segundos: 1_690 }],
      }),
    ).toBe('Ensayos: 9 de enero de 2027 (28 min)');
    expect(
      dato('veces', {
        clase: 'veces',
        veces: [
          {
            fecha: '2027-01-10',
            lugar: 'Salón grande',
            minutos: null,
            comoFue: 'Bien',
            cambiaria: '',
          },
        ],
      }),
    ).toBe('Las veces que la diste: 10 de enero de 2027 (Salón grande · Bien)');
  });

  it('lo de organizarse de un apunte', () => {
    const clave = (cual: string): ValorVisible => ({ clase: 'clave', clave: cual, siFalta: '' });
    expect(dato('ambito', clave('agenda.ambitos.familia'))).toBe('De qué es: Familia');
    expect(dato('prioridad', clave('agenda.prioridades.urgente'))).toBe('Prioridad: Urgente');
    expect(dato('bloque', clave('agenda.bloques.oracion'))).toBe('Tiempo para: Oración');
    expect(dato('traslado', { clase: 'minutos', minutos: 20 })).toBe('Para llegar: 20 min');
    expect(dato('lleva', { clase: 'minutos', minutos: 90 })).toBe('Cuánto lleva: 90 min');
  });

  it('las horas con las que se cuenta: los días iguales, juntos', () => {
    const [larga, corta] = [
      { desde: '08:00', hasta: '21:00' },
      { desde: '09:00', hasta: '14:00' },
    ];
    const jornadas = (...cuales: readonly (typeof larga | null)[]) =>
      dato('jornadas', { clase: 'jornadas', jornadas: cuales });
    expect(jornadas(larga, larga, larga, larga, larga, corta, null)).toBe(
      'Horas con las que cuentas: Lunes–Viernes 08:00–21:00 · Sábado 09:00–14:00',
    );
    // Con un día suelto en medio no se juntan los de los lados.
    expect(jornadas(larga, null, larga)).toBe(
      'Horas con las que cuentas: Lunes 08:00–21:00 · Miércoles 08:00–21:00',
    );
    expect(jornadas(null, null)).toBe('Horas con las que cuentas: Sin poner');
  });

  it('de una foto, solo que está puesta: cuál es hay que verlo', () => {
    expect(dato('foto', { clase: 'foto', foto: 'VW5hIGNhcmE=' })).toBe('Foto: puesta');
    expect(dato('foto', { clase: 'vacio' })).toBe('Foto: Sin poner');
  });

  it('de muchos días sueltos, los últimos y cuántos más hay', () => {
    const dias = Array.from({ length: 7 }, (_, i) => `2026-07-0${i + 1}`);
    const seLee = dato('category_code', { clase: 'fechas', dias });
    expect(seLee).not.toContain('2 de julio');
    expect(seLee).toContain('3 de julio');
    expect(seLee).toMatch(/7 de julio.* y 2 más$/);
    expect(dato('category_code', { clase: 'fechas', dias: dias.slice(0, 2) })).not.toMatch(/más/);
  });
});

describe('cómo se presenta en una lista', () => {
  it('por su título, y qué es', () => {
    expect(presentada({ titulo: 'Por mi casa' })).toEqual({
      titulo: 'Por mi casa',
      detalle: 'Petición',
    });
  });

  it('sin título ni texto, por el pasaje que marca', () => {
    const referencia = { libro: 'JHN', capitulo: 3, versiculoInicio: 16, versiculoFin: 16 };
    expect(presentada({ tipo: 'bible_highlights', referencia }).titulo).toBe('Juan 3:16');
  });

  it('el horario, una semana o un día preparados, por lo que son y de cuándo', () => {
    const de = (queEs: string, dia?: string) =>
      presentada({
        tipo: 'agenda_plans',
        queEs,
        ...(dia === undefined
          ? {}
          : { identidad: { campo: 'dia', valor: { clase: 'fecha', dia } } }),
      });
    expect(de('agenda_horario')).toEqual({ titulo: 'Mi horario', detalle: '' });
    expect(de('agenda_semana', '2027-01-04')).toEqual({
      titulo: 'Semana preparada',
      detalle: 'Día: 4 de enero de 2027',
    });
    expect(de('agenda_dia', '2027-01-05').titulo).toBe('Lo importante de un día');
  });

  it('sin nada, solo qué es, y no dos veces', () => {
    const { titulo, detalle } = presentada({});
    expect(titulo).toBe('Petición');
    expect(detalle).toBe('');
  });

  it('dice de qué cuelga, el dato que lo identifica y si no se puede abrir', () => {
    const { titulo, detalle } = presentada(
      {
        tipo: 'habit_logs',
        legible: false,
        identidad: { campo: 'log_date', valor: { clase: 'fecha', dia: '2026-07-15' } },
      },
      'Leer',
    );
    expect(titulo).not.toBe('');
    expect(detalle).toContain('15 de julio de 2026');
    expect(detalle).toContain('De «Leer»');
    expect(detalle).toContain('Este dispositivo no puede abrirlo.');
  });

  it('de lo que está en el Arca no se dice ni el título', () => {
    const seVe = presentada({
      tipo: 'journal_entries',
      titulo: 'Lo que solo sé yo',
      texto: 'Y esto',
      protegida: true,
    });
    expect(JSON.stringify(seVe)).not.toMatch(/solo sé yo|Y esto/);
    expect(seVe.detalle).toContain('Protegida con el Arca');
  });
});

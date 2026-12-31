// Que se reconozca lo que se está mirando, sea lo que sea, y que nada nuevo se
// quede sin decidir si se enseña.
import { crearAlmacenEnMemoria } from '@shared/database/almacenEnMemoria';
import type { Metadatos } from '@shared/database/tipos';
import es from '@shared/i18n/locales/es.json';
import { cifrar, crearClaveContenido } from '@shared/services/crypto/servicioCriptografia';
import { MAPEO_ENTIDADES } from '@shared/services/supabase/puertoRemotoSupabase';
import { ANIMOS } from '@shared/services/supabase/repositorioLecturaEnGrupo';

import { AMBITOS, BLOQUES, PRIORIDADES } from '../agenda';
import { abrirContenido, cerrarConOtroId } from '../abrirContenido';
import { DOMINIO_POR_TIPO, TIPOS_DE_CONTENIDO, type TipoContenido } from '../catalogo';
import {
  claveDeQueEs,
  deQueCuelga,
  describirContenido,
  FICHAS,
  rotuloDe,
} from '../describirContenido';
import { CADA_CUANTO } from '../lider';

const USUARIO = 'usuario';
const ID = 'registro';
const claveHash = new Uint8Array(32).fill(7);

const claves = Object.fromEntries(
  TIPOS_DE_CONTENIDO.map((tipo) => [
    DOMINIO_POR_TIPO[tipo],
    crearClaveContenido(DOMINIO_POR_TIPO[tipo]),
  ]),
);
const llave = {
  usuarioId: USUARIO,
  claveDeDominio: (dominio: string) => claves[dominio]!,
  claveHash: () => claveHash,
};

const cerrar = (tipo: TipoContenido, contenido: unknown, id = ID) =>
  cifrar({
    contenido: JSON.stringify(contenido),
    clave: llave.claveDeDominio(DOMINIO_POR_TIPO[tipo]),
    claveHash,
    vinculo: { usuarioId: USUARIO, tipoEntidad: tipo, entidadId: id },
  });

const describir = (tipo: TipoContenido, contenido: unknown, metadatos: Metadatos = {}) =>
  describirContenido(llave, { tipo, id: ID, sobre: cerrar(tipo, contenido), metadatos });

const LO_DE_ORGANIZARSE = {
  ambito: 'familia',
  prioridad: 'urgente',
  bloque: 'oracion',
  traslado: 20,
  lleva: 90,
  esperaA: ['una', 'otra'],
  preparaA: 'sermon',
};

describe('la tabla cubre todo lo que se sincroniza', () => {
  it.each(TIPOS_DE_CONTENIDO)('%s: cada columna se enseña o se dice que es interna', (tipo) => {
    const { datos, internos } = FICHAS[tipo];
    // Una columna nueva sin clasificar dejaría a alguien eligiendo entre dos
    // versiones que parecen iguales.
    expect([...Object.keys(datos), ...internos].sort()).toEqual(
      [...MAPEO_ENTIDADES[tipo]!.columnasMetadatos].sort(),
    );
  });

  it.each(TIPOS_DE_CONTENIDO)('%s: todo lo que se enseña tiene su texto', (tipo) => {
    expect(es.contenido.tipos).toHaveProperty(tipo);
    Object.entries(FICHAS[tipo].datos).forEach(([campo, formato]) => {
      expect(es.contenido.campos).toHaveProperty(campo);
      if (typeof formato === 'object') expect(es).toHaveProperty(formato.opciones);
    });
  });
});

describe('lo de un líder, que va entero dentro', () => {
  const valores = (tipo: TipoContenido, contenido: unknown) =>
    Object.fromEntries(describir(tipo, contenido).datos.map(({ campo, valor }) => [campo, valor]));
  const PASOS = [
    { id: 'a', texto: 'Presupuesto', hecho: true },
    { id: 'b', texto: 'Retiro', hecho: false },
  ];

  it('de una reunión, su día y sus puntos', () => {
    const contenido = { dia: '2027-01-05', titulo: 'Líderes', puntos: PASOS, notas: 'Bien' };
    expect(describir('encounters', contenido)).toMatchObject({ titulo: 'Líderes', texto: 'Bien' });
    expect(valores('encounters', contenido)).toMatchObject({
      dia: { clase: 'fecha', dia: '2027-01-05' },
      puntos: {
        clase: 'pasos',
        pasos: [
          { texto: 'Presupuesto', hecho: true },
          { texto: 'Retiro', hecho: false },
        ],
      },
    });
  });

  it('de una persona, su cumpleaños; y de un aviso solo se habla si lo hay', () => {
    expect(valores('people', { nombre: 'Rosa', cumple: '01-14', avisoDeCumple: true })).toEqual({
      cumple: { clase: 'cumple', cumple: '01-14' },
      avisoDeCumple: expect.objectContaining({ clase: 'clave' }),
    });
    expect(valores('people', { nombre: 'Rosa', cumple: null })).toEqual({
      cumple: { clase: 'vacio' },
    });
  });

  it('de una persona, cada cuánto se la quiere ver, solo si se ha dicho', () => {
    const { cadaCuanto } = valores('people', { nombre: 'Rosa', cadaCuanto: 'dosSemanas' });
    expect(cadaCuanto).toMatchObject({ clave: 'personas.cadaCuanto.dosSemanas' });
    expect(es.personas.cadaCuanto).toHaveProperty('dosSemanas');
    expect(es.contenido.campos).toHaveProperty('cadaCuanto');
    // Ni sin decirlo, ni lo que pusiera un teléfono con otra versión.
    for (const otra of [null, 'cadaRato']) {
      expect(valores('people', { nombre: 'Rosa', cadaCuanto: otra })).not.toHaveProperty(
        'cadaCuanto',
      );
    }
  });

  it('de una predicación, todo lo que se elige', () => {
    expect(
      Object.keys(valores('teachings', { titulo: 'El sembrador', clase: 'predicacion' })).sort(),
    ).toEqual(
      [
        ...['apuntes', 'aviso', 'bloques', 'clase', 'ensayos', 'fecha', 'haga', 'hora', 'idea'],
        ...['lugar', 'minutos', 'pasos', 'respuestas', 'sepa', 'serie', 'sienta', 'veces'],
      ].sort(),
    );
  });

  it('de una predicación, su bosquejo entero aunque esté por partes', () => {
    const parte = { pasajes: [], minutos: 5, deIlustracion: null, guia: '' };
    const { texto, queEs, datos } = describir('teachings', {
      titulo: 'El sembrador',
      clase: 'predicacion',
      bosquejo: 'Lo que ya había',
      bloques: [
        { ...parte, id: 'a', clase: 'punto', titulo: 'La semilla', texto: 'Cae en todas partes' },
        { ...parte, id: 'b', clase: 'libre', titulo: '', texto: ' ' },
      ],
      pasos: [{ id: 'uno', texto: 'Leerlo', hecho: false }],
      diasDePasos: [{ id: 'uno', dia: '2027-01-05' }],
    });
    expect(texto).toBe('La semilla\nCae en todas partes\nLo que ya había');
    expect(queEs).toBeUndefined();
    expect(datos.find(({ campo }) => campo === 'pasos')?.valor).toEqual({
      clase: 'pasos',
      pasos: [{ texto: 'Leerlo', hecho: false, dia: '2027-01-05' }],
    });
  });

  it('si no se entiende una parte, se enseñan las demás', () => {
    const { texto, datos } = describir('teachings', {
      titulo: 'El sembrador',
      clase: 'predicacion',
      bosquejo: '',
      serie: 'Parábolas',
      bloques: [{ clase: 'la que vendrá', texto: 'Lo escrito', pasajes: 'otra cosa' }],
      veces: 'otra cosa',
    });
    expect(texto).toBe('Lo escrito');
    expect(datos.find(({ campo }) => campo === 'serie')?.valor).toMatchObject({
      texto: 'Parábolas',
    });
  });

  it('una ilustración suelta dice que lo es, y no lleva nada de una predicación', () => {
    const suelta = describir('teachings', {
      clase: 'ilustracion',
      titulo: 'La lámpara del faro',
      texto: 'La encendía también las noches sin barcos.',
      pasajes: [],
    });
    expect(suelta).toMatchObject({
      queEs: 'ilustracion',
      titulo: 'La lámpara del faro',
      texto: 'La encendía también las noches sin barcos.',
      datos: [],
    });
    expect(claveDeQueEs(suelta)).toBe('contenido.tipos.ilustracion');
    expect(es.contenido.tipos).toHaveProperty('ilustracion');
  });

  it.each(['encounters', 'people', 'teachings', 'agenda_items'] as const)(
    '%s: todo lo de dentro tiene su texto',
    (tipo) => {
      const lleno = {
        cumple: '01-14',
        cadaCuanto: 'mes',
        nombresDeAntes: ['Ro'],
        encargadaA: 'Marta',
        ...LO_DE_ORGANIZARSE,
      };
      for (const { campo } of describir(tipo, lleno).datos) {
        expect(es.contenido.campos).toHaveProperty(campo);
      }
    },
  );

  it('de una persona, cada cuánto se la quiere ver; y si no se dijo, nada', () => {
    const cada = CADA_CUANTO[0];
    expect(valores('people', { nombre: 'Rosa', cumple: null, cadaCuanto: cada })).toMatchObject({
      cadaCuanto: { clase: 'clave', clave: `personas.cadaCuanto.${cada}` },
    });
    CADA_CUANTO.forEach((una) => expect(es).toHaveProperty(`personas.cadaCuanto.${una}`));
    expect(valores('people', { nombre: 'Rosa', cumple: null })).not.toHaveProperty('cadaCuanto');
  });
});

describe('un plan de lectura', () => {
  const valoresDe = (contenido: unknown) =>
    Object.fromEntries(
      describir('user_reading_plans', contenido, { status: 'active' }).escritos.map(
        ({ campo, valor }) => [campo, valor],
      ),
    );

  it('a medida: cómo se llama, cuánto es y cuándo se lee', () => {
    const contenido = {
      nombre: 'Romanos con Marta',
      lecturas: ['ROM 1', 'ROM 2-3'],
      orden: 'seguido',
      empieza: '2026-08-03',
      dias: [1, 3, 5],
      aviso: '07:30',
    };
    expect(rotuloDe(describir('user_reading_plans', contenido))).toBe('Romanos con Marta');
    expect(valoresDe(contenido)).toEqual({
      lecturas: { clase: 'literal', texto: '2' },
      orden: { clase: 'clave', clave: 'planes.orden.seguido', siFalta: 'seguido' },
      empieza: { clase: 'fecha', dia: '2026-08-03' },
      dias: { clase: 'dias', dias: [1, 3, 5] },
      aviso: { clase: 'literal', texto: '07:30' },
    });
    expect(es).toHaveProperty('planes.orden.seguido');
    Object.keys(valoresDe(contenido)).forEach((campo) =>
      expect(es.contenido.campos).toHaveProperty(campo),
    );
  });

  it('del catálogo, solo lo que se elige; y si no se ha elegido nada, cada día y sin aviso', () => {
    expect(valoresDe({ aviso: '07:30', dias: [1, 2, 3, 4, 5, 6, 7] })).toEqual({
      dias: { clase: 'dias', dias: [] },
      aviso: { clase: 'literal', texto: '07:30' },
    });
    expect(valoresDe({})).toEqual({
      dias: { clase: 'dias', dias: [] },
      aviso: { clase: 'vacio' },
    });
    expect(rotuloDe(describir('user_reading_plans', {}))).toBeNull();
  });

  it('con las semanas cumplidas, si las hay', () => {
    expect(valoresDe({ nombre: 'Una vida de oración', lecturas: [], objetivos: [1, 3] })).toEqual(
      expect.objectContaining({ semanasCumplidas: { clase: 'literal', texto: '1, 3' } }),
    );
    expect(es.contenido.campos).toHaveProperty('semanasCumplidas');
    expect(valoresDe({ lecturas: [], objetivos: [] })).not.toHaveProperty('semanasCumplidas');
  });

  it('de un día, la acción y el ánimo que se dejó; de la que se pasó no se dice nada', () => {
    const delDia = (contenido: unknown) =>
      describir('reading_progress', { reflexion: '', ...(contenido as object) }).escritos;
    for (const practica of ['propuesta', 'hecha']) {
      expect(delDia({ practica })).toEqual([
        { campo: 'practica', valor: expect.objectContaining({ clase: 'clave' }) },
      ]);
      expect(es).toHaveProperty(`planes.guiado.practica.${practica}`);
    }
    for (const animo of ANIMOS) {
      expect(delDia({ animo })).toEqual([
        {
          campo: 'animo',
          valor: { clase: 'clave', clave: `planes.grupo.animo.${animo}`, siFalta: '' },
        },
      ]);
      expect(es).toHaveProperty(`planes.grupo.animo.${animo}`);
    }
    for (const campo of ['practica', 'animo']) expect(es.contenido.campos).toHaveProperty(campo);
    expect(delDia({ practica: 'paso' })).toEqual([]);
    expect(delDia({})).toEqual([]);
  });
});

describe('cuándo suena el recordatorio', () => {
  const datosDe = (aviso: unknown, reminder_enabled = true) =>
    describir('prayers', { titulo: 'Por el viaje', aviso }, { reminder_enabled })
      .datos.filter(({ campo }) => campo === 'reminder_time' || campo === 'reminder_days')
      .map(({ valor }) => valor);

  it('se dice, aunque vaya dentro de lo escrito', () => {
    // Dos versiones que solo cambian en la hora no son iguales.
    expect(datosDe({ hora: '06:15', dias: [1, 4], fecha: null })).toEqual([
      { clase: 'literal', texto: '06:15' },
      { clase: 'dias', dias: [1, 4] },
    ]);
    expect(datosDe({ hora: '06:15', dias: [], fecha: '2026-09-05' })).toEqual([
      { clase: 'literal', texto: '06:15' },
      { clase: 'fecha', dia: '2026-09-05' },
    ]);
  });

  it('apagado, o en otro tipo, no se dice nada', () => {
    const aviso = { hora: '06:15', dias: [], fecha: null };
    expect(datosDe(aviso, false)).toEqual([]);
    expect(datosDe(null)).toEqual([]);
    expect(
      describir('habits', { titulo: 'Leer', aviso }, { reminder_enabled: true }).datos.map(
        ({ campo }) => campo,
      ),
    ).toEqual(Object.keys(FICHAS.habits.datos));
  });

  it('tiene su texto', () => {
    expect(es.contenido.campos).toHaveProperty('reminder_days');
  });
});

describe('un apunte de la agenda', () => {
  const reunion = {
    clase: 'cita',
    titulo: 'Reunión',
    fecha: '2026-12-30',
    hora: '19:00',
    lugar: 'Salón',
    personas: ['Ana'],
    notas: 'Presupuesto',
    aviso: 60,
    repeticion: { cada: 'semana', intervalo: 1, dias: [], orden: null, hasta: null },
    saltadas: ['2027-01-06'],
  };
  const datosDe = (contenido: unknown) =>
    Object.fromEntries(
      describir('agenda_items', contenido).datos.map(({ campo, valor }) => [campo, valor]),
    );

  it('enseña el día, la hora y lo demás, aunque vaya todo dentro', () => {
    expect(describir('agenda_items', reunion)).toMatchObject({
      titulo: 'Reunión',
      texto: 'Presupuesto',
      lista: ['Ana'],
    });
    expect(datosDe(reunion)).toEqual({
      clase: { clase: 'clave', clave: 'agenda.clases.cita', siFalta: 'cita' },
      fecha: { clase: 'fecha', dia: '2026-12-30' },
      hora: { clase: 'literal', texto: '19:00' },
      fechaFin: { clase: 'vacio' },
      horaFin: { clase: 'vacio' },
      lugar: { clase: 'literal', texto: 'Salón' },
      repeticion: { clase: 'repeticion', repeticion: reunion.repeticion, fecha: '2026-12-30' },
      aviso: { clase: 'antelacion', minutos: 60 },
      saltadas: { clase: 'fechas', dias: ['2027-01-06'] },
      hechas: { clase: 'vacio' },
      completed_at: { clase: 'vacio' },
    });
  });

  it('cada dato tiene su texto, y lo que no se entiende no estorba', () => {
    const raro = datosDe({ ...reunion, hora: 'tarde', aviso: -3, repeticion: { cada: 'siglo' } });
    expect(raro.hora).toEqual({ clase: 'vacio' });
    expect(raro.aviso).toEqual({ clase: 'vacio' });
    expect(raro.repeticion).toEqual({ clase: 'vacio' });
    Object.keys(raro).forEach((campo) => expect(es.contenido.campos).toHaveProperty(campo));
  });

  it('de lo de organizarse, solo lo que se dijo', () => {
    const { ambito, prioridad, bloque, traslado, lleva, esperaA, preparaA } = datosDe({
      ...reunion,
      ...LO_DE_ORGANIZARSE,
    });
    expect({ ambito, prioridad, bloque, traslado, lleva, esperaA, preparaA }).toEqual({
      ambito: { clase: 'clave', clave: 'agenda.ambitos.familia', siFalta: 'familia' },
      prioridad: { clase: 'clave', clave: 'agenda.prioridades.urgente', siFalta: 'urgente' },
      bloque: { clase: 'clave', clave: 'agenda.bloques.oracion', siFalta: 'oracion' },
      traslado: { clase: 'minutos', minutos: 20 },
      lleva: { clase: 'minutos', minutos: 90 },
      // Son identificadores: a quien elige entre dos versiones solo le dice cuántas hay.
      esperaA: { clase: 'literal', texto: '2' },
      preparaA: { clase: 'clave', clave: 'contenido.si', siFalta: '' },
    });
    // Un teléfono sin actualizar no lo escribe, y uno más nuevo puede decir algo que aquí no se
    // sabe: se calla eso, y no el apunte.
    const deOtro = { ambito: 'otro', prioridad: 7, traslado: -5, esperaA: [], preparaA: '' };
    expect(datosDe({ ...reunion, ...deOtro })).toEqual(datosDe(reunion));
  });

  it('cada cosa que se puede elegir tiene su nombre', () => {
    AMBITOS.forEach((uno) => expect(es).toHaveProperty(`agenda.ambitos.${uno}`));
    PRIORIDADES.forEach((una) => expect(es).toHaveProperty(`agenda.prioridades.${una}`));
    BLOQUES.forEach((uno) => expect(es).toHaveProperty(`agenda.bloques.${uno}`));
  });

  it('lo que no se abre no dice nada de sí mismo', () => {
    const { escritos } = describirContenido(llave, {
      tipo: 'agenda_items',
      id: 'otro',
      sobre: cerrar('agenda_items', reunion),
      metadatos: {},
    });
    expect(escritos).toEqual([]);
  });
});

describe('cómo se organiza el tiempo', () => {
  const JORNADA = { desde: '08:00', hasta: '21:00' };
  const contar = (contenido: unknown) => describir('agenda_plans', contenido);
  const datosDe = (contenido: unknown) =>
    Object.fromEntries(contar(contenido).datos.map(({ campo, valor }) => [campo, valor]));
  const horario = {
    clase: 'horario',
    jornadas: [JORNADA, null],
    descanso: 1,
    respiro: 15,
    avisoDeSemana: '20:00',
    avisoDeManana: null,
    preparacion: { minutos: 240, rato: null },
  };
  const semana = { clase: 'semana', lunes: '2027-01-04', preparadaEl: null, apuntes: ['a', 'b'] };
  const dia = { clase: 'dia', dia: '2027-01-05', importantes: ['a'], preparado: true };

  it('no tiene título: se llama por lo que es, y de qué día', () => {
    expect(claveDeQueEs(contar(horario))).toBe('contenido.tipos.agenda_horario');
    expect(contar(horario).identidad).toBeNull();
    for (const [que, uno, cual] of [
      ['agenda_semana', semana, '2027-01-04'],
      ['agenda_dia', dia, '2027-01-05'],
    ] as const) {
      expect(claveDeQueEs(contar(uno))).toBe(`contenido.tipos.${que}`);
      expect(contar(uno).identidad).toEqual({
        campo: 'dia',
        valor: { clase: 'fecha', dia: cual },
      });
    }
    // Uno que traiga una versión más nueva sigue diciendo de qué va.
    expect(claveDeQueEs(contar({ clase: 'mes' }))).toBe('contenido.tipos.agenda_plans');
    [
      'agenda_horario',
      'agenda_semana',
      'agenda_dia',
      'agenda_inicio',
      'agenda_retrato',
      'agenda_plans',
    ].forEach((que) => expect(es.contenido.tipos).toHaveProperty(que));
  });

  it('de la foto, la foto: no sale escrita en letras', () => {
    const retrato = { clase: 'retrato', foto: 'VW5hIGNhcmE=' };
    expect(claveDeQueEs(contar(retrato))).toBe('contenido.tipos.agenda_retrato');
    expect(datosDe(retrato)).toEqual({ foto: { clase: 'foto', foto: retrato.foto } });
    const { titulo, texto, lista } = contar(retrato);
    expect([titulo, texto, lista]).toEqual(['', '', []]);
    expect(datosDe({ clase: 'retrato', foto: null })).toEqual({ foto: { clase: 'vacio' } });
  });

  it('de Inicio, para qué se quiere', () => {
    const inicio = { clase: 'inicio', experiencia: 'liderazgo', ritmo: 'breve' };
    expect(claveDeQueEs(contar(inicio))).toBe('contenido.tipos.agenda_inicio');
    expect(datosDe(inicio)).toEqual({
      experiencia: {
        clase: 'clave',
        clave: 'miInicio.experiencias.liderazgo.nombre',
        siFalta: 'liderazgo',
      },
    });
    expect(datosDe({ ...inicio, experiencia: null })).toEqual({ experiencia: { clase: 'vacio' } });
  });

  it('del horario, sus horas, su descanso y sus avisos', () => {
    expect(datosDe(horario)).toEqual({
      jornadas: { clase: 'jornadas', jornadas: [JORNADA, null] },
      descanso: { clase: 'dias', dias: [1] },
      respiro: { clase: 'minutos', minutos: 15 },
      preparar: { clase: 'minutos', minutos: 240 },
      avisoDeSemana: { clase: 'literal', texto: '20:00' },
      avisoDeManana: { clase: 'vacio' },
    });
  });

  it('de una semana y de un día, cuánto hay, y no con sus identificadores', () => {
    expect(datosDe(semana)).toEqual({
      dia: { clase: 'fecha', dia: '2027-01-04' },
      preparadaEl: { clase: 'vacio' },
      apuntados: { clase: 'literal', texto: '2' },
    });
    expect(datosDe(dia)).toEqual({
      dia: { clase: 'fecha', dia: '2027-01-05' },
      importantes: { clase: 'literal', texto: '1' },
    });
  });

  it('cada dato tiene su texto, y lo que no se entiende no estorba', () => {
    const raro = datosDe({ ...horario, jornadas: 'todas', respiro: 'poco', preparacion: 3 });
    expect(raro).toMatchObject({
      jornadas: { clase: 'vacio' },
      respiro: { clase: 'minutos', minutos: 0 },
      preparar: { clase: 'vacio' },
      descanso: { clase: 'dias', dias: [1] },
    });
    [horario, semana, dia].forEach((uno) =>
      Object.keys(datosDe(uno)).forEach((campo) =>
        expect(es.contenido.campos).toHaveProperty(campo),
      ),
    );
  });
});

describe('describir', () => {
  it('una petición: título, texto, personas y datos legibles', () => {
    const descripcion = describir(
      'prayers',
      { titulo: 'Por la entrevista ', detalle: 'Del martes', personas: ['Ana'] },
      {
        status: 'answered',
        category_code: null,
        reminder_enabled: true,
        // En Bogotá todavía es día 2.
        answered_at: '2026-08-03T02:00:00.000Z',
      },
    );

    expect(descripcion).toMatchObject({
      legible: true,
      titulo: 'Por la entrevista',
      texto: 'Del martes',
      lista: ['Ana'],
      referencia: null,
      identidad: null,
      protegida: false,
    });
    const valor = (campo: string) => descripcion.datos.find((dato) => dato.campo === campo)?.valor;
    expect(valor('status')).toMatchObject({ clave: 'oracion.estados.answered' });
    expect(valor('category_code')).toEqual({ clase: 'vacio' });
    expect(valor('reminder_enabled')).toMatchObject({ clave: 'contenido.si' });
    expect(valor('answered_at')).toEqual({ clase: 'fecha', dia: '2026-08-02' });
  });

  it('una opción que este teléfono no conoce se enseña tal cual, no como una clave', () => {
    const [categoria] = describir('habits', {}, { category_code: 'nueva' }).datos;
    expect(categoria?.valor).toMatchObject({ siFalta: 'nueva' });
  });

  it('un «sí o no» que nunca se tocó es «no», y no «sin poner»', () => {
    const { datos } = describir('memorials', {}, { occurred_on: null });
    expect(datos).toEqual([
      { campo: 'occurred_on', valor: { clase: 'vacio' } },
      { campo: 'is_favorite', valor: expect.objectContaining({ clave: 'contenido.no' }) },
    ]);
  });

  it('las horas se escriben sin segundos, vengan de aquí o del servidor', () => {
    const hora = (valor: string) =>
      describir('habits', {}, { reminder_time: valor }).datos.find(
        ({ campo }) => campo === 'reminder_time',
      )?.valor;
    expect(hora('08:30:00')).toEqual(hora('08:30'));
  });

  it.each([
    ['bible_notes', { chapter_number: 3, verse_start: 16, verse_end: 18 }, 16, 18],
    ['bible_notes', { chapter_number: 3, verse_start: null, verse_end: null }, null, null],
    ['bible_bookmarks', { chapter_number: 3, verse_number: 16 }, 16, null],
    ['bible_bookmarks', { chapter_number: 3, verse_number: null }, null, null],
  ] as const)('%s dice a qué pasaje pertenece', (tipo, pasaje, versiculoInicio, versiculoFin) => {
    const { referencia } = describir(tipo, {}, { book_code: 'JHN', ...pasaje });
    expect(referencia).toEqual({ libro: 'JHN', capitulo: 3, versiculoInicio, versiculoFin });
  });

  it('un día de un hábito se reconoce por el día', () => {
    const { identidad } = describir('habit_logs', { nota: '' }, { completion_date: '2026-08-01' });
    expect(identidad).toEqual({
      campo: 'completion_date',
      valor: { clase: 'fecha', dia: '2026-08-01' },
    });
  });

  const PASAJE = { libro: 'JHN', capitulo: 3, versiculoInicio: 16, versiculoFin: null };
  it.each([
    [
      'prayers',
      { pasajes: [PASAJE] },
      { campo: 'pasajes', valor: { clase: 'pasajes', pasajes: [PASAJE] } },
    ],
    [
      'journal_entries',
      { sermon: { sermonId: 's', titulo: 'Sobre el perdón' } },
      { campo: 'sermon', valor: { clase: 'literal', texto: 'Sobre el perdón' } },
    ],
    [
      'journal_entries',
      { sermon: { sermonId: 's', titulo: '' } },
      { campo: 'sermon', valor: { clase: 'clave', clave: 'contenido.unSermon', siFalta: '' } },
    ],
    [
      'journal_entries',
      { sermon: { notaId: 'n' } },
      { campo: 'sermon', valor: { clase: 'clave', clave: 'contenido.unaNota', siFalta: '' } },
    ],
  ] as const)('%s: %j se dice, y tiene texto', (tipo, contenido, dato) => {
    const { enlazado, datos } = describir(tipo, contenido);
    expect(enlazado).toEqual(dato);
    expect(datos[0]).toEqual(dato);
    expect(es.contenido.campos).toHaveProperty(dato.campo);
    if (dato.valor.clase === 'clave') expect(es).toHaveProperty(dato.valor.clave);
  });

  it.each([
    ['prayers', { pasajes: [] }],
    ['prayers', {}],
    ['journal_entries', { sermon: null }],
    ['journal_entries', {}],
    // Solo de lo que se puede enlazar.
    ['memorials', { pasajes: [PASAJE], sermon: { notaId: 'n' } }],
  ] as const)('%s: %j no tiene nada enlazado', (tipo, contenido) => {
    const { enlazado, datos } = describir(tipo, contenido);
    expect(enlazado).toBeNull();
    expect(datos.map(({ campo }) => campo)).not.toContain('pasajes');
    expect(datos.map(({ campo }) => campo)).not.toContain('sermon');
  });

  it('lo que no se puede abrir lo dice, y no inventa nada', () => {
    const ajeno = cerrar('prayers', { titulo: 'Secreto' }, 'otro-registro');
    const descripcion = describirContenido(llave, {
      tipo: 'prayers',
      id: ID,
      sobre: ajeno,
      metadatos: {},
    });
    expect(descripcion).toMatchObject({ legible: false, titulo: '', texto: '', lista: [] });
  });

  it('lo que no lleva nada escrito es legible', () => {
    const vacio = { ...cerrar('bible_bookmarks', {}), encryptedPayload: '' };
    expect(abrirContenido(llave, { tipo: 'bible_bookmarks', id: ID, sobre: vacio })).toEqual({
      legible: true,
      contenido: null,
    });
  });
});

describe('el rótulo para una lista', () => {
  it('es el título; si no hay, la primera línea', () => {
    expect(rotuloDe(describir('journal_entries', { titulo: 'Hoy', cuerpo: 'Texto' }))).toBe('Hoy');
    expect(rotuloDe(describir('journal_entries', { titulo: '', cuerpo: 'Una\nDos' }))).toBe('Una');
  });

  it('si no se escribió nada, no hay', () => {
    expect(rotuloDe(describir('spiritual_pulses', { nota: '' }))).toBeNull();
  });

  it('del pulso, cómo se sentía después si lo dijo: sin ello dos versiones serían iguales', () => {
    const despuesDe = (contenido: object) =>
      describir('spiritual_pulses', contenido).datos.find(({ campo }) => campo === 'despues');
    expect(despuesDe({ nota: '' })).toBeUndefined();
    expect(despuesDe({ nota: '', despues: 'pesa' })?.valor).toEqual({
      clase: 'clave',
      clave: 'pulso.ahora.opciones.pesa',
      siFalta: 'pesa',
    });
  });

  it('un texto largo se corta sin partir un emoji', () => {
    const rotulo = rotuloDe(describir('prayer_updates', { texto: '🙏'.repeat(100) }));
    expect(rotulo).toBe(`${'🙏'.repeat(80)}…`);
    expect(rotuloDe(describir('prayer_updates', { texto: 'a'.repeat(80) }))).toBe('a'.repeat(80));
  });

  it('de lo que está en el Arca no dice nada', () => {
    const protegida = describir('journal_entries', { titulo: 'Mío' }, { is_ark_protected: true });
    expect(protegida.protegida).toBe(true);
    expect(rotuloDe(protegida)).toBeNull();
  });
});

describe('de qué cuelga', () => {
  /** Lo que se sabe sin abrirlo: a estos no les hace falta. */
  const cerrado = { id: 'x', sobre: cerrar('prayer_updates', {}, 'x') };
  const guardar = async (tipo: TipoContenido, id: string, contenido: unknown) => {
    const almacen = crearAlmacenEnMemoria();
    await almacen.guardar({
      id,
      usuarioId: USUARIO,
      tipoEntidad: tipo,
      sobre: cerrar(tipo, contenido, id),
      metadatos: {},
      version: 1,
      revisionRemota: 1,
      estado: 'sincronizado',
      creadoEn: '2026-08-01T00:00:00.000Z',
      actualizadoEn: '2026-08-01T00:00:00.000Z',
      eliminadoEn: null,
      dispositivoId: null,
    });
    return { ...llave, almacen };
  };

  it('un avance dice de qué petición es', async () => {
    const dependencias = await guardar('prayers', 'p1', { titulo: 'Por la entrevista' });
    const de = (metadatos: Metadatos) =>
      deQueCuelga(dependencias, { ...cerrado, tipoEntidad: 'prayer_updates', metadatos });

    expect(await de({ prayer_id: 'p1' })).toBe('Por la entrevista');
    expect(await de({ prayer_id: 'no-está' })).toBeNull();
    expect(await de({})).toBeNull();
  });

  it('lo escrito en un día dice de qué plan es, si es a medida', async () => {
    const dia = {
      ...cerrado,
      tipoEntidad: 'reading_progress',
      metadatos: { user_plan_id: 'p1' },
    };
    const aMedida = await guardar('user_reading_plans', 'p1', { nombre: 'Romanos', lecturas: [] });
    expect(await deQueCuelga(aMedida, dia)).toBe('Romanos');
    expect(await deQueCuelga(await guardar('user_reading_plans', 'p1', {}), dia)).toBeNull();
  });

  it('lo que no cuelga de nada no lo dice', async () => {
    const dependencias = await guardar('prayers', 'p1', { titulo: 'x' });
    expect(
      await deQueCuelga(dependencias, {
        ...cerrado,
        tipoEntidad: 'memorials',
        metadatos: { prayer_id: 'p1' },
      }),
    ).toBeNull();
  });
});

describe('cerrar con otro identificador', () => {
  const contenido = { titulo: 'Dos veces', cuerpo: 'Lo mismo', etiquetas: [] };

  it('se abre con el nuevo y no con el viejo', () => {
    const sobre = cerrar('journal_entries', contenido);
    const copia = cerrarConOtroId(llave, { tipo: 'journal_entries', id: ID, sobre }, 'nuevo')!;

    const abrir = (id: string) =>
      abrirContenido(llave, { tipo: 'journal_entries', id, sobre: copia });
    expect(abrir('nuevo')).toEqual({ legible: true, contenido });
    expect(abrir(ID)).toEqual({ legible: false });
    expect(copia.contentHash).toBe(sobre.contentHash);
    expect(copia.encryptedPayload).not.toBe(sobre.encryptedPayload);
  });

  it('lo que no se puede abrir no se copia', () => {
    const sobre = cerrar('journal_entries', contenido, 'otro');
    expect(cerrarConOtroId(llave, { tipo: 'journal_entries', id: ID, sobre }, 'nuevo')).toBeNull();
  });
});

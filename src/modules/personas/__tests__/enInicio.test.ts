// Quiénes salen en Inicio. Lo que importa es lo que no se dice: alguien puede estar al lado.
import { registro, vinculoDe } from '@modules/acompanamiento/__tests__/registrosDeEjemplo';
import { reunirAcompanamientos } from '@modules/acompanamiento/use-cases/reunir';
import { CADA_SEMANA } from '@modules/agenda/__tests__/enMemoria';

import type { Porque, PorAcompanar } from '../use-cases/acompanar';
import { paraAcompanar, PORQUES, susAcompanamientos } from '../use-cases/acompanar';
import { quienesEnInicio, sinLasDeGrupo } from '../use-cases/enInicio';
import { enOrden, type EnLaLista, type LoQueSeDice } from '../use-cases/loQueViene';
import { repartir } from '../use-cases/repartir';
import { pide } from './deAcompanar';
import { cita as apunte, persona } from './deEjemplo';

const HOY = '2026-12-29';
const MANANA = '2026-12-30';

const con = (nombre: string, dice: LoQueSeDice | null, pronto = true): EnLaLista => ({
  persona: persona(nombre),
  dice,
  pronto,
});
const cita = (dia: string, hora: string | null = null): LoQueSeDice => ({
  que: 'cita',
  titulo: 'lo de su casa',
  dia,
  hora,
});
const propuesta = (nombre: string, porque: Porque): PorAcompanar => ({
  persona: persona(nombre),
  porque,
  dia: null,
  conAlgo: false,
});
const ver = (personas: readonly EnLaLista[], propuestas: readonly PorAcompanar[] = []) =>
  quienesEnInicio(personas, propuestas, HOY).map(({ persona: { nombre }, dice }) => [nombre, dice]);

it('dice cuándo se ven y quién cumple años, si es hoy o mañana', () => {
  expect(
    ver([
      con('Ana', cita(HOY, '17:00')),
      con('Luz', { que: 'cumple', dia: MANANA }),
      con('Teo', cita(MANANA)),
    ]),
  ).toEqual([
    ['Ana', { que: 'seVen', dia: 'hoy', hora: '17:00' }],
    ['Luz', { que: 'cumple', dia: 'manana' }],
    ['Teo', { que: 'seVen', dia: 'manana', hora: null }],
  ]);
});

it('ni lo de otros días ni lo que ya se habló', () => {
  expect(
    ver([
      con('Ana', cita('2026-12-31', '17:00')),
      con('Luz', { que: 'cumple', dia: '2027-01-02' }),
      con('Teo', { que: 'charla', dia: HOY }, false),
      con('Rosa', cita(HOY), false),
      con('Zoe', null, false),
    ]),
  ).toEqual([]);
});

it('de para qué se ven no se dice nada', () => {
  expect(JSON.stringify(ver([con('Ana', cita(HOY, '17:00'))]))).not.toContain('casa');
});

it.each(PORQUES.filter((porque) => porque !== 'cumple'))(
  'a quien se propone por «%s» se le dice lo mismo que a cualquiera',
  (porque) => {
    expect(ver([con('Ana', null, false)], [propuesta('Ana', porque)])).toEqual([
      ['Ana', { que: 'escribirle' }],
    ]);
  },
);

it('de las que se proponen, una sola: la primera que no salía ya', () => {
  expect(
    ver(
      [con('Ana', cita(HOY)), con('Luz', null, false), con('Teo', null, false)],
      [propuesta('Ana', 'atencion'), propuesta('Luz', 'toca'), propuesta('Teo', 'toca')],
    ),
  ).toEqual([
    ['Ana', { que: 'seVen', dia: 'hoy', hora: null }],
    ['Luz', { que: 'escribirle' }],
  ]);
});

it('un cumpleaños se dice en su día o la víspera, y no como quien propone escribir', () => {
  expect(
    ver([con('Ana', { que: 'cumple', dia: '2027-01-02' })], [propuesta('Ana', 'cumple')]),
  ).toEqual([]);
});

it('como mucho, tres', () => {
  const cinco = ['Ana', 'Luz', 'Teo', 'Rosa', 'Zoe'].map((nombre) => con(nombre, cita(HOY)));
  expect(ver(cinco, [propuesta('Otra', 'toca')]).map(([nombre]) => nombre)).toEqual([
    'Ana',
    'Luz',
    'Teo',
  ]);
});

it('la reunión del grupo no saca a medio grupo, y de cada quien queda lo que tienen a solas', () => {
  const personas = ['Ana', 'Luz', 'Teo', 'Zoe'].map((nombre) => persona(nombre));
  const reparto = repartir(personas, {
    apuntes: [
      apunte('Grupo', ['Ana', 'Luz', 'Teo'], { fecha: HOY, hora: '19:00' }),
      apunte('Café', ['Teo'], { fecha: MANANA, hora: '17:00' }),
      apunte('Cena', ['Ana', 'Zoe'], { fecha: MANANA, hora: '20:00' }),
    ],
    encuentros: [],
    peticiones: [],
  });
  expect(ver(enOrden(personas, sinLasDeGrupo(reparto), { hoy: HOY, hora: '08:00' }))).toEqual([
    ['Teo', { que: 'seVen', dia: 'manana', hora: '17:00' }],
    ['Ana', { que: 'seVen', dia: 'manana', hora: '20:00' }],
    ['Zoe', { que: 'seVen', dia: 'manana', hora: '20:00' }],
  ]);
});

it('quien pidió hablar y se ve hoy con el grupo sale, sin decir que se ven ni de qué se trata', () => {
  const nombres = ['Ana', 'Luz', 'Teo', 'Zoe'];
  const personas = nombres.map((nombre) => persona(nombre));
  const conEsto = (...mas: ReturnType<typeof apunte>[]) => {
    const momento = { hoy: HOY, hora: '08:00' };
    const grupo = { fecha: '2026-11-03', hora: '19:00', repeticion: { ...CADA_SEMANA } };
    const reparto = repartir(personas, {
      apuntes: [apunte('Grupo', nombres, grupo), ...mas],
      encuentros: [],
      peticiones: [],
    });
    const acompanamientos = susAcompanamientos(
      reunirAcompanamientos([registro(vinculoDe('Zoe', { acompanamientoId: 'uno' }))]),
      [pide('uno', { id: 'h', dia: HOY })],
    );
    return ver(
      enOrden(personas, sinLasDeGrupo(reparto), momento),
      paraAcompanar(personas, { reparto, acompanamientos }, momento, { hasta: '2027-01-04' }),
    );
  };
  expect(conEsto()).toEqual([['Zoe', { que: 'escribirle' }]]);
  // Con día para verse a solas, ya está: no hace falta acordarse.
  expect(conEsto(apunte('Café', ['Zoe'], { fecha: '2027-01-02' }))).toEqual([]);
});

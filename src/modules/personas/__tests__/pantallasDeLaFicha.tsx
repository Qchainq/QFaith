// La ficha de alguien y la próxima conversación tal como se ven, para las pruebas que miran todas
// las pantallas.
import type { ComponentProps } from 'react';

import type { ALaQueAcompano } from '@modules/acompanamiento/models/hojas';
import { sinVinculo } from '@modules/acompanamiento/models/registros';

import { PantallaFicha, type LoQueSeMira } from '../screens/PantallaFicha';
import { PantallaPreparar } from '../screens/PantallaPreparar';
import type { LoSuyo } from '../use-cases/repartir';
import { avance, hoja, loDe, nota, objetivo, proceso } from './deAcompanar';
import { charla, cita, persona, peticion } from './deEjemplo';

const nada = () => undefined;
const MOMENTO = { hoy: '2026-12-29', hora: '09:41' };

const NADA_SUYO: LoSuyo = {
  citas: [],
  encargos: [],
  tareas: [],
  encuentros: [],
  peticiones: [],
  dudosos: [],
  compartidos: [],
};

const TAREA = { clase: 'tarea', fecha: '2026-12-30' } as const;
const REUNION = charla('2026-12-12', ['Marta'], {
  notas: 'Está más tranquila, y quiere volver a leer.',
  puntos: [
    { id: 'q1', texto: 'Cómo va en el trabajo', hecho: false },
    { id: 'q2', texto: 'Lo que leyó esta semana', hecho: true },
  ],
});
const LIBRO = cita('Llevarle el libro', [], { ...TAREA, acuerdoDe: REUNION.id });
const SUYO: LoSuyo = {
  ...NADA_SUYO,
  citas: [
    cita('Café con Marta', ['Marta'], { hora: '17:00' }),
    cita('Reunión de grupo', ['Marta', 'Luis', 'Ana'], { fecha: '2027-01-03' }),
    cita('Paseo', ['Marta'], { fecha: '2026-11-20' }),
  ],
  encargos: [cita('Buscar un grupo', [], { ...TAREA, encargadaA: 'Marta' })],
  encuentros: [REUNION],
  peticiones: [peticion('Por su viaje', ['Marta'])],
  dudosos: ['Marta Ruiz'],
};
const HOJA = hoja({
  propuestos: [{ id: 'p1', texto: 'Servir en la cocina', dia: '2026-12-27' }],
  avances: [{ id: 'a1', texto: 'Hablé con mi hermana.', dia: '2026-12-26', objetivoId: '' }],
  hechos: ['Buscar un grupo'],
});
const PROCESO = proceso({
  puntoDePartida: 'Llegó por una amiga.',
  pasos: [
    { etapa: 'primerContacto', dia: '2026-03-02' },
    { etapa: 'fundamentos', dia: '2026-09-01' },
  ],
  objetivos: [
    objetivo('Leer a Juan', { revisar: '2026-12-28' }),
    objetivo('Orar cada mañana', { estado: 'porHablar', acordadoEl: null, deElla: true }),
    objetivo('Ir al retiro', { estado: 'logrado', logradoEl: '2026-10-04' }),
  ],
  temas: [
    { id: 't1', texto: 'La oración', desde: '2026-09-01', hasta: null },
    { id: 't2', texto: 'El perdón', desde: '2026-04-01', hasta: '2026-08-01' },
  ],
});
const LO = loDe({
  proceso: PROCESO,
  terminados: [
    proceso({
      id: 'otro',
      inicio: '2024-02-01',
      cierre: {
        dia: '2025-06-01',
        motivo: 'caminaPorSuCuenta',
        balance: 'Creció mucho.',
        palabras: '',
      },
    }),
  ],
  avances: [avance('Empezó a servir con los niños.', '2026-11-10')],
  notas: [nota('n1', '2026-10-06')],
  vinculo: { ...sinVinculo('Marta'), acompanamientoId: 'x' },
  atencion: {
    clase: 'atencion',
    personaId: 'Marta',
    desde: '2026-12-20',
    hasta: null,
    motivo: 'Empieza en otro trabajo.',
  },
});
const ELLA: ALaQueAcompano = {
  id: 'x',
  soyMentor: true,
  otraPersonaId: 'marta',
  iglesiaId: null,
  invitacionId: null,
  desde: '2026-05-01',
  publicaBase64: null,
  miResumen: null,
  ilegible: false,
  hoja: HOJA,
};

type PropsFicha = ComponentProps<typeof PantallaFicha>;

const laFicha = (mira: Partial<LoQueSeMira>, mas: Partial<PropsFicha> = {}): PropsFicha => ({
  persona: persona('Marta', {
    cumple: '03-14',
    cadaCuanto: 'dosSemanas',
    notas: 'Canta en el coro.',
  }),
  suyo: SUYO,
  apuntes: [...SUYO.citas, ...SUYO.encargos, LIBRO],
  lo: LO,
  participa: { que: 'participa', el: ELLA, nada: false },
  pide: { id: 'h1', dia: '2026-12-28' },
  haContado: true,
  pideOracion: true,
  momento: MOMENTO,
  mira: { parte: 'ahora', solo: null, cuantas: 20, ...mira },
  alMirar: nada,
  alProponerCita: nada,
  alAnotarCharla: nada,
  alPedirOracion: nada,
  alAbrirDeLaAgenda: nada,
  alAbrirOracion: nada,
  alAbrir: nada,
  alPreparar: nada,
  alMarcar: nada,
  alAcoger: nada,
  alDarPorHablado: nada,
  alEditar: nada,
  alQuitar: nada,
  alTerminarYQuitar: nada,
  alVolver: nada,
  ...mas,
});

const DE_NUEVAS: Partial<PropsFicha> = {
  persona: persona('Marta'),
  suyo: NADA_SUYO,
  apuntes: [],
  lo: loDe(),
  participa: { que: 'sinInvitar' },
  pide: null,
  haContado: false,
  pideOracion: false,
};

type PropsPreparar = ComponentProps<typeof PantallaPreparar>;

const preparando = (mas: Partial<PropsPreparar> = {}): PropsPreparar => ({
  persona: persona('Marta'),
  suyo: SUYO,
  proceso: PROCESO,
  hoja: HOJA,
  apuntes: [...SUYO.citas, ...SUYO.encargos, LIBRO],
  encuentros: [REUNION],
  pide: { id: 'h1', dia: '2026-12-28' },
  momento: MOMENTO,
  alLlevar: async () => undefined,
  alProponerCita: nada,
  alAbrirDeLaAgenda: nada,
  alAbrirOracion: nada,
  alLeer: nada,
  alTocar: nada,
  alVolver: nada,
  ...mas,
});

export const PANTALLAS_DE_LA_FICHA = [
  ['La ficha de una persona, ahora', () => <PantallaFicha {...laFicha({})} />],
  [
    'La ficha de una persona de la que no hay nada',
    () => <PantallaFicha {...laFicha({}, DE_NUEVAS)} />,
  ],
  [
    'La ficha de una persona, su historia',
    () => <PantallaFicha {...laFicha({ parte: 'historia' })} />,
  ],
  [
    'La ficha de una persona, sin historia todavía',
    () => <PantallaFicha {...laFicha({ parte: 'historia' }, DE_NUEVAS)} />,
  ],
  [
    'La ficha de una persona, lo que no cambia',
    () => <PantallaFicha {...laFicha({ parte: 'sobre' })} />,
  ],
  [
    'La próxima conversación, con todo lo que hay',
    () => <PantallaPreparar {...preparando({ elegido: 'p1' })} />,
  ],
  [
    'La próxima conversación, la primera',
    () => (
      <PantallaPreparar
        {...preparando({
          suyo: NADA_SUYO,
          proceso: null,
          hoja: null,
          apuntes: [],
          encuentros: [],
          pide: null,
        })}
      />
    ),
  ],
] as const;

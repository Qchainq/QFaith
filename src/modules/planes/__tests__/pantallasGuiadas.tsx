// Las pantallas de los planes guiados, en cada uno de sus momentos y con un plan de verdad. No es
// una suite: la usan las que recorren todas las pantallas.
import { planDeLaCasa, planesDeLaCasa } from '../contenido/planesDeLaCasa';
import type { PlanPorDentro } from '../hooks/usePlanes';
import type { DiaCompletado, Inscripcion } from '../models/plan';
import { PantallaDiaGuiado, type PropsPantallaDiaGuiado } from '../screens/PantallaDiaGuiado';
import { PantallaEncontrarPlan } from '../screens/PantallaEncontrarPlan';
import { PantallaExplorarPlanes } from '../screens/PantallaExplorarPlanes';
import { PantallaFichaDePlan } from '../screens/PantallaFichaDePlan';
import { PantallaPlanTerminado } from '../screens/PantallaPlanTerminado';
import { SIN_FILTRO } from '../use-cases/elegirPlan';
import { loQueSePropuso, semanaDeAhora, tieneGuia } from '../use-cases/loGuiado';
import { propioDeLaCasa } from '../use-cases/planGuiado';
import { loQueLlevas, recorridoDe } from '../use-cases/recorrido';
import { juntarLoEscrito } from '../use-cases/respuestas';
import { AVISOS, AYER, ESTA_MANANA, HOY, UnPlan } from './pantallasDelPlan';
import { diaDePrueba, inscripcionDePrueba } from './planesDePrueba';

const nada = () => undefined;
const nadaPronto = async () => undefined;

const abierto = (numero: number) => {
  const plan = planDeLaCasa(numero, 'es');
  if (plan === null) throw new Error(`No hay plan ${numero}`);
  return plan;
};

/** Uno de la casa, con lo leído que se diga. */
export function guiadoPorDentro(
  numero: number,
  extra: Partial<Inscripcion> = {},
  delUsuario: readonly DiaCompletado[] = [],
): PlanPorDentro {
  const { plan, dias } = abierto(numero);
  const inscripcion = inscripcionDePrueba({
    propio: propioDeLaCasa({ guia: numero, idioma: 'es', hoy: '2026-08-01' }),
    ...extra,
  });
  return {
    plan,
    dias,
    inscripcion,
    delUsuario,
    recorrido: recorridoDe({ inscripcion, total: dias.length, dias: delUsuario, hoy: HOY }),
    lleva: loQueLlevas(inscripcion.propio?.lecturas ?? [], delUsuario),
  };
}

const contestado = (numero: number, dia: number, respuesta: string): string => {
  const { dias } = abierto(numero);
  return juntarLoEscrito(dias[dia - 1]?.preguntas ?? [], { respuestas: [respuesta], aparte: '' });
};

/** Seis días de la vida de oración: uno escrito, otro que no se abre, y algo por contar. */
const SEIS_DIAS: readonly DiaCompletado[] = [
  diaDePrueba(1, '2026-08-03T18:00:00.000Z', {
    reflexion: contestado(19, 1, 'Hablarle como a quien me conoce.'),
    practica: 'hecha',
  }),
  diaDePrueba(2, '2026-08-04T18:00:00.000Z', { ilegible: true }),
  ...[3, 4, 5].map((numero) => diaDePrueba(numero, '2026-08-06T18:00:00.000Z')),
  diaDePrueba(6, AYER, { practica: 'propuesta' }),
];

export function DiaGuiado({
  de = 19,
  numero,
  delUsuario = [],
  ...extra
}: Partial<PropsPantallaDiaGuiado> & {
  readonly de?: number;
  readonly numero: number;
  readonly delUsuario?: readonly DiaCompletado[];
}) {
  const plan = guiadoPorDentro(de, { diaActual: numero }, delUsuario);
  const dia = plan.dias[numero - 1];
  const semana = semanaDeAhora(plan);
  if (dia === undefined || !tieneGuia(dia) || semana === null) throw new Error('Sin guía');
  return (
    <PantallaDiaGuiado
      dia={dia}
      totalDias={plan.dias.length}
      minutos={plan.plan.guia?.minutos ?? 5}
      semana={semana}
      leido={delUsuario.find((uno) => uno.numero === numero) ?? null}
      propuesto={loQueSePropuso(plan, HOY)}
      vuelve={false}
      alTerminar={nadaPronto}
      alReescribir={nadaPronto}
      alMarcarPasaje={nadaPronto}
      alPonerPractica={nadaPronto}
      alMarcarObjetivo={nadaPronto}
      alDesmarcar={nadaPronto}
      alSeguirDesdeAqui={null}
      alAnterior={numero === 1 ? null : nada}
      alSiguiente={numero === plan.dias.length ? null : nada}
      alVolver={nada}
      alLeer={nada}
      alApuntar={nada}
      alAbrirSitio={nada}
      {...extra}
    />
  );
}

/** El primer día que trae un cuidado, sea del plan que sea. */
export function diaCon(cuidado: 'ayuda' | 'reserva'): {
  readonly de: number;
  readonly numero: number;
} {
  for (const { guia } of planesDeLaCasa('es')) {
    const dia = abierto(guia.numero).dias.find((uno) => uno.guia?.cuidado === cuidado);
    if (dia !== undefined) return { de: guia.numero, numero: dia.numero };
  }
  throw new Error(`Ningún día lleva «${cuidado}»`);
}

const laFicha = (numero: number, suya: Inscripcion | null = null) => (
  <PantallaFichaDePlan
    {...abierto(numero)}
    suya={suya}
    avisos={AVISOS}
    ocupado={false}
    fallo={null}
    alEmpezar={nada}
    alSeguir={nada}
    alRepetir={nada}
    alHacerloEnGrupo={nada}
    alRecomendar={nada}
    alVolver={nada}
  />
);

export const PANTALLAS_GUIADAS = [
  [
    'Todos los planes',
    () => (
      <PantallaExplorarPlanes
        planes={planesDeLaCasa('es')}
        coleccion={null}
        filtro={{ ...SIN_FILTRO, minutos: 10 }}
        conocidos={new Map([[abierto(19).plan.id, 'sigue' as const]])}
        alFiltrar={nada}
        alAbrir={nada}
        alVolver={nada}
      />
    ),
  ],
  [
    'Encuentra el tuyo',
    () => (
      <PantallaEncontrarPlan
        planes={planesDeLaCasa('es')}
        conocidos={new Map()}
        contestado={{}}
        alContestar={nada}
        alAbrir={nada}
        alVerTodos={nada}
        alVolver={nada}
      />
    ),
  ],
  [
    'Encuentra el tuyo, de qué etapa',
    () => (
      <PantallaEncontrarPlan
        planes={planesDeLaCasa('es')}
        conocidos={new Map()}
        contestado={{ busco: 'etapa' }}
        alContestar={nada}
        alAbrir={nada}
        alVerTodos={nada}
        alVolver={nada}
      />
    ),
  ],
  [
    'Encuentra el tuyo, contestado',
    () => (
      <PantallaEncontrarPlan
        planes={planesDeLaCasa('es')}
        conocidos={new Map([[abierto(1).plan.id, 'termino' as const]])}
        contestado={{
          busco: 'momentoDificil',
          afina: 'ansiedad',
          minutos: 5,
          trato: 'empezando',
        }}
        alContestar={nada}
        alAbrir={nada}
        alVerTodos={nada}
        alVolver={nada}
      />
    ),
  ],
  ['La ficha de un plan', () => laFicha(19)],
  ['La ficha de uno terminado', () => laFicha(21, inscripcionDePrueba({ estado: 'completed' }))],
  ['Un día guiado', () => <DiaGuiado numero={1} />],
  ['Un día guiado, al volver', () => <DiaGuiado numero={8} delUsuario={SEIS_DIAS} vuelve />],
  [
    'Un día guiado, ya leído',
    () => <DiaGuiado numero={1} delUsuario={SEIS_DIAS} alSeguirDesdeAqui={nadaPronto} />,
  ],
  ['Un día guiado delicado', () => <DiaGuiado {...diaCon('ayuda')} />],
  ['Un día guiado reservado', () => <DiaGuiado {...diaCon('reserva')} />],
  ['El repaso de la semana', () => <DiaGuiado numero={7} delUsuario={SEIS_DIAS} />],
  [
    'Un plan guiado por dentro',
    () => <UnPlan plan={guiadoPorDentro(19, { diaActual: 7, objetivos: [1] }, SEIS_DIAS)} />,
  ],
  [
    'Un plan guiado, leído hoy',
    () => (
      <UnPlan
        plan={guiadoPorDentro(19, { diaActual: 2 }, [
          diaDePrueba(1, ESTA_MANANA, { practica: 'propuesta' }),
        ])}
      />
    ),
  ],
  [
    'Un plan guiado terminado',
    () => (
      <PantallaPlanTerminado
        plan={guiadoPorDentro(
          21,
          { diaActual: 7, estado: 'completed', completadoEn: ESTA_MANANA, objetivos: [1] },
          [1, 2, 3, 4, 5, 6, 7].map((numero) =>
            diaDePrueba(numero, ESTA_MANANA, {
              reflexion: contestado(21, numero, `Lo que me llevo del día ${numero}.`),
              practica: 'hecha',
            }),
          ),
        )}
        sePuedeRepetir
        guardado={false}
        ocupado={false}
        fallo={null}
        siguiente={abierto(20).plan}
        alAbrirSiguiente={nada}
        alCrearHabito={nada}
        alAbrir={nada}
        alVerTodas={nada}
        alGuardarEnMemorial={nada}
        alRepetir={nada}
        alCrearOtro={nada}
        alBorrar={nada}
        alVolver={nada}
      />
    ),
  ],
] as const;

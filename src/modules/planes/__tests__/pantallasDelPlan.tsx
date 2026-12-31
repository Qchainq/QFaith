// Un plan de lectura en cada uno de sus momentos, para mirar sus pantallas sin nada detrás. No
// es una suite: la usan las de los planes y las que recorren todas las pantallas.
import { useRef } from 'react';

import type { AvisosDelFormulario } from '@modules/notificaciones/components/SeccionRecordatorio';
import { inicializarI18n } from '@shared/i18n';

import type { PlanPorDentro } from '../hooks/usePlanes';
import type { DiaCompletado, Inscripcion } from '../models/plan';
import { PantallaAjustarPlan } from '../screens/PantallaAjustarPlan';
import { PantallaLecturas, type PropsPantallaLecturas } from '../screens/PantallaLecturas';
import { PantallaPlanTerminado } from '../screens/PantallaPlanTerminado';
import { PantallaUnPlan, type PropsPantallaUnPlan } from '../screens/PantallaUnPlan';
import { planDesdeLecturas } from '../use-cases/planDesdeLecturas';
import { loQueLlevas, recorridoDe } from '../use-cases/recorrido';
import { diaDePrueba, inscripcionDePrueba, planPropioDePrueba } from './planesDePrueba';

const nada = () => undefined;
const nadaPronto = async () => undefined;
const i18n = inicializarI18n();

/** El 10 de agosto de 2026 es lunes. */
export const HOY = '2026-08-10';
export const AYER = '2026-08-09T18:00:00.000Z';
export const ESTA_MANANA = '2026-08-10T12:00:00.000Z';

/** Rut y Judas a medida, con lo leído que se diga. */
export function planPorDentroDePrueba(
  extra: Partial<Inscripcion> = {},
  delUsuario: readonly DiaCompletado[] = [],
): PlanPorDentro {
  const inscripcion = inscripcionDePrueba({ propio: planPropioDePrueba(), ...extra });
  const hecho = planDesdeLecturas(i18n.t, i18n.language, inscripcion);
  if (hecho === null) throw new Error('El de prueba es a medida');
  return {
    ...hecho,
    inscripcion,
    delUsuario,
    recorrido: recorridoDe({
      inscripcion,
      total: hecho.dias.length,
      dias: delUsuario,
      hoy: HOY,
    }),
    lleva: loQueLlevas(inscripcion.propio?.lecturas ?? [], delUsuario),
  };
}

/** Rut entero leído, el último capítulo esta mañana. Queda Judas. */
export const conRutLeido = (): PlanPorDentro =>
  planPorDentroDePrueba({ diaActual: 5 }, [
    ...[1, 2, 3].map((numero) => diaDePrueba(numero, AYER)),
    diaDePrueba(4, ESTA_MANANA),
  ]);

export const terminado = (): PlanPorDentro =>
  planPorDentroDePrueba({ diaActual: 5, estado: 'completed', completadoEn: ESTA_MANANA }, [
    diaDePrueba(1, '2026-08-03T18:00:00.000Z', { reflexion: 'Quedarse también es amar.' }),
    diaDePrueba(2, AYER, { ilegible: true }),
    ...[3, 4, 5].map((numero) => diaDePrueba(numero, ESTA_MANANA)),
  ]);

export function UnPlan({ plan, ...extra }: Partial<PropsPantallaUnPlan>) {
  return (
    <PantallaUnPlan
      plan={plan ?? conRutLeido()}
      hoy={HOY}
      reemplazada={false}
      ocupado={false}
      fallo={null}
      alLeer={nada}
      alAbrir={nada}
      alMarcar={nada}
      alPonerPractica={nada}
      alMarcarObjetivo={nada}
      alDeshacer={nada}
      alRetomar={nada}
      alVerTodas={nada}
      alAjustar={nada}
      alBorrar={nada}
      alVolver={nada}
      {...extra}
    />
  );
}

export function LasLecturas({ plan, ...extra }: Partial<PropsPantallaLecturas>) {
  return (
    <PantallaLecturas
      plan={plan ?? conRutLeido()}
      hoy={HOY}
      como={{ manera: 'porLibro' }}
      sitio={useRef(0)}
      alMirar={nada}
      alAbrir={nada}
      alVolver={nada}
      {...extra}
    />
  );
}

export const AVISOS: AvisosDelFormulario = {
  situacionDe: () => null,
  silencio: { desde: '22:00', hasta: '07:00' },
  maximo: 3,
  detalle: 'generico',
  error: null,
  alEncender: nada,
  alAbrirAjustes: nada,
};

/** Para las que recorren todas las pantallas. */
export const PANTALLAS_DE_UN_PLAN = [
  ['Un plan por dentro', () => <UnPlan />],
  [
    'Un plan en pausa',
    () => <UnPlan plan={planPorDentroDePrueba({ estado: 'paused', diaActual: 2 })} />,
  ],
  ['Todas las lecturas, por libro', () => <LasLecturas />],
  ['Todas las lecturas, por mes', () => <LasLecturas como={{ manera: 'porMes' }} />],
  [
    'Ajustar el plan',
    () => (
      <PantallaAjustarPlan
        plan={conRutLeido()}
        hoy={HOY}
        avisos={AVISOS}
        alGuardar={nadaPronto}
        alCambiarEstado={nadaPronto}
        alBorrar={nadaPronto}
        alVolver={nada}
      />
    ),
  ],
  [
    'Un plan terminado',
    () => (
      <PantallaPlanTerminado
        plan={terminado()}
        sePuedeRepetir
        guardado={false}
        ocupado={false}
        fallo={null}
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

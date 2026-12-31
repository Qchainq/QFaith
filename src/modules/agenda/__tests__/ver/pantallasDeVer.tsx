// La Agenda con de todo a la vez y sus herramientas de mirar. No es una suite: la usan las que
// recorren todas las pantallas.
import { useMemo } from 'react';

import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';

import { DecirDeQue } from '../../components/ver/DecirDeQue';
import { LosChoques } from '../../components/ver/LoQueSeJunta';
import type { AgendaEntera } from '../../hooks/useAgenda';
import type { Organizado } from '../../hooks/useOrganizar';
import { useVista } from '../../hooks/useVista';
import { HORARIO_SUPUESTO, MI_INICIO_SUPUESTO } from '../../models/organizacion';
import { Compromisos } from '../../screens/organizar/Compromisos';
import { CuandoPuedo } from '../../screens/organizar/CuandoPuedo';
import type { PropsHerramienta } from '../../screens/organizar/herramienta';
import { Reparto } from '../../screens/organizar/Reparto';
import { PantallaAgenda } from '../../screens/PantallaAgenda';
import { reunirDias, reunirTareas } from '../../use-cases/reunirDias';
import { apunte, LUNES, MARTES } from '../organizar/deEjemplo';

const nada = (): undefined => undefined;

const salon = apunte({
  titulo: 'Reservar el salón',
  fecha: LUNES,
  prioridad: 'urgente',
  ambito: 'ministerio',
});
const APUNTES = [
  salon,
  apunte({ titulo: 'Llamar a Ana', fecha: LUNES, prioridad: 'importante', lleva: 15 }),
  apunte({ titulo: 'Avisar al coro', fecha: MARTES, esperaA: [salon.id] }),
  apunte({ titulo: 'Escribir a Daniel', fecha: '2027-01-02' }),
  apunte({ titulo: 'Buscar sillas', encargadaA: 'Marta', acuerdoDe: 'e1' }),
  apunte({
    clase: 'cita',
    titulo: 'Oración',
    fecha: LUNES,
    hora: '09:00',
    horaFin: '09:30',
    bloque: 'oracion',
    ambito: 'personal',
  }),
  apunte({
    clase: 'cita',
    titulo: 'Médico',
    fecha: LUNES,
    hora: '11:00',
    horaFin: '12:00',
    lugar: 'Centro de salud',
    traslado: 20,
    ambito: 'familia',
  }),
  apunte({ clase: 'cita', titulo: 'Ensayo', fecha: LUNES, hora: '11:30', horaFin: '12:30' }),
];

const agenda: AgendaEntera = {
  hay: { apuntes: APUNTES },
  ilegibles: 0,
  cargando: false,
  sinCargar: null,
  conHabitos: true,
  sinEventos: null,
};
const organizado: Organizado = {
  horario: HORARIO_SUPUESTO,
  conHorario: false,
  semanas: new Map(),
  dias: new Map(),
  inicio: MI_INICIO_SUPUESTO,
  retrato: null,
  ilegibles: 0,
  cargando: false,
  sinCargar: null,
};
const cuando = { hoy: LUNES, ahora: 8 * 60 };

const herramienta: PropsHerramienta = {
  agenda,
  organizado,
  cuando,
  pedida: null,
  conocidos: ['Marta'],
  alVolver: nada,
  alVerAgenda: nada,
  alIr: nada,
  alAbrir: nada,
  alAbrirApunte: nada,
  alAbrirEncuentro: nada,
  alEscribir: nada,
};

function LaAgenda({ vista }: { readonly vista: 'dia' | 'tareas' }) {
  const dias = useMemo(
    () => reunirDias(agenda.hay, { desde: LUNES, hasta: MARTES, hoy: LUNES }),
    [],
  );
  const tareas = useMemo(() => reunirTareas(agenda.hay, LUNES), []);
  const loQueSeVe = useVista({
    hay: agenda.hay,
    organizado,
    cuando,
    vista,
    dia: LUNES,
    dias,
    tareas,
  });
  return (
    <PantallaAgenda
      vista={vista}
      dia={LUNES}
      hoy={LUNES}
      loQueSeVe={loQueSeVe}
      alCambiarVista={nada}
      alElegirDia={nada}
      alVerMes={nada}
      alAbrir={nada}
      alMarcar={nada}
      alApuntar={nada}
      alApuntarEn={nada}
      alAbrirTarea={nada}
      alCambiar={nada}
      alDejarChoque={nada}
      alDecirDeQue={nada}
      alRepasar={nada}
      alSeguir={nada}
      alBuscar={nada}
      alOrganizar={nada}
    />
  );
}

/** Lo que va en sus hojas, a la vista. */
function LoDeLasHojas() {
  const dias = useMemo(
    () => reunirDias(agenda.hay, { desde: LUNES, hasta: LUNES, hoy: LUNES }),
    [],
  );
  const { elDia } = useVista({
    hay: agenda.hay,
    organizado,
    cuando,
    vista: 'dia',
    dia: LUNES,
    dias,
    tareas: reunirTareas(agenda.hay, LUNES),
  });
  return (
    <PantallaBase titulo="Agenda" forma="clara" alVolver={nada}>
      <Desplazable separacion="lg">
        <LosChoques choques={elDia.choques} alCambiar={nada} alDejar={nada} />
        <DecirDeQue
          porDecir={APUNTES.slice(1, 3).map((uno) => ({ apunte: uno, ids: [uno.id] }))}
          hoy={LUNES}
          alDecir={nada}
          alAcabar={nada}
        />
      </Desplazable>
    </PantallaBase>
  );
}

export const PANTALLAS_DE_VER = [
  ['Agenda: un día con de todo', () => <LaAgenda vista="dia" />],
  ['Agenda: las tareas', () => <LaAgenda vista="tareas" />],
  ['Agenda: lo que se junta y de qué es', () => <LoDeLasHojas />],
  ['Compromisos', () => <Compromisos {...herramienta} />],
  ['Encontrar un rato libre', () => <CuandoPuedo {...herramienta} />],
  ['En qué se va mi tiempo', () => <Reparto {...herramienta} />],
] as const;

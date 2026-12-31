// Preparar la semana, pregunta a pregunta y hasta el cierre, y el horario, con algo dentro. No es
// una suite: la usan las que recorren todas las pantallas.
import type { ReactElement } from 'react';

import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';

import { Cierre } from '../../components/semana/Cierre';
import type { PropsPregunta } from '../../components/semana/comun';
import { PreguntaDios } from '../../components/semana/PreguntaDios';
import { PreguntaEnsenanza } from '../../components/semana/PreguntaEnsenanza';
import { PreguntaFamilia } from '../../components/semana/PreguntaFamilia';
import { PreguntaPendientes } from '../../components/semana/PreguntaPendientes';
import { PreguntaPersonas } from '../../components/semana/PreguntaPersonas';
import { Propuesta } from '../../components/semana/Propuesta';
import { HORARIO_SUPUESTO, MI_INICIO_SUPUESTO } from '../../models/organizacion';
import type { PropsHerramienta } from '../../screens/organizar/herramienta';
import { MiHorario } from '../../screens/organizar/MiHorario';
import { PrepararSemana } from '../../screens/organizar/PrepararSemana';
import { entenderFrase } from '../../use-cases/entenderFrase';
import {
  proponerSemana,
  semanaEnBlanco,
  type FormularioSemana,
} from '../../use-cases/organizar/formularioSemana';
import {
  apunte,
  DOMINGO,
  dondeCon,
  JUEVES,
  LUNES,
  MARTES,
  MIERCOLES,
  renglon,
  SABADO,
  VIERNES,
} from './deEjemplo';

const nada = (): undefined => undefined;
const DIAS = [LUNES, MARTES, MIERCOLES, JUEVES, VIERNES, SABADO, DOMINGO];
const PREDICACION = { id: 'p1', titulo: 'El buen pastor', fecha: DOMINGO };
const PRESUPUESTO = 'Pedir presupuesto para el salón de la conferencia';

const conAlgo: PropsHerramienta = {
  agenda: {
    hay: {
      apuntes: [
        apunte({ clase: 'cita', titulo: 'Dentista', fecha: MARTES, hora: '17:00' }),
        apunte({ clase: 'cita', titulo: 'Visita a Daniel', fecha: JUEVES }),
      ],
    },
    ilegibles: 0,
    cargando: false,
    sinCargar: null,
    conHabitos: true,
    sinEventos: null,
  },
  organizado: {
    horario: HORARIO_SUPUESTO,
    conHorario: false,
    semanas: new Map(),
    dias: new Map(),
    inicio: MI_INICIO_SUPUESTO,
    retrato: null,
    ilegibles: 0,
    cargando: false,
    sinCargar: null,
  },
  cuando: { hoy: LUNES, ahora: 8 * 60 },
  pedida: LUNES,
  conocidos: ['Rosa', 'Daniel'],
  alVolver: nada,
  alVerAgenda: nada,
  alIr: nada,
  alAbrir: nada,
  alAbrirApunte: nada,
  alAbrirEncuentro: nada,
  alEscribir: nada,
};

const contestada: FormularioSemana = {
  ...semanaEnBlanco(LUNES, 'vez', HORARIO_SUPUESTO),
  personas: [{ clave: 'daniel', nombre: 'Daniel', como: 'visita' }],
  ensenanzas: [{ clave: 'p1', id: 'p1', titulo: '', fecha: null, minutos: 120 }],
  oracion: { dias: [1, 2, 3, 4, 5], hora: '', momento: 'manana', minutos: 30 },
  estudio: { dias: [2, 4], hora: '07:00', momento: 'manana', minutos: 45 },
  pendientes: [
    {
      clave: 't1',
      id: '',
      titulo: PRESUPUESTO,
      minutos: 60,
      prioridad: 'importante',
      personas: [],
      dia: null,
      hora: null,
      horaFin: null,
      fechaFin: null,
      repeticion: null,
      aviso: null,
    },
  ],
  familia: [{ clave: '5', dia: 5, momento: 'noche', minutos: 120 }],
  descanso: 6,
};

const plan = proponerSemana(contestada, {
  donde: dondeCon(
    [
      renglon({ titulo: 'Dentista', dia: MARTES, hora: '17:00', horaFin: '18:00' }),
      renglon({ titulo: 'Culto', de: 'iglesia', dia: DOMINGO, hora: '10:00', horaFin: '12:00' }),
    ],
    { ahora: 8 * 60 },
  ),
  apuntes: [],
  predicaciones: [PREDICACION],
  horario: HORARIO_SUPUESTO,
  titulos: {
    oracion: 'Tiempo de oración',
    estudio: 'Estudio de la Biblia',
    familia: 'Con mi familia',
    pendientes: 'Pendientes',
    acompanar: (_como, nombre) => `Visitar a ${nombre}`,
    preparar: (titulo) => `Preparar «${titulo}»`,
  },
});
const conAlgoQueNoCabe = {
  ...plan,
  sinSitio: plan.propuestas.slice(0, 1).map((una) => ({ ...una, minutos: 60, seMueve: true })),
  quitadas: plan.propuestas.slice(1, 2).map((una) => ({ ...una, minutos: 60, seMueve: true })),
};

const comunes: PropsPregunta = { valores: contestada, cambiar: nada, dias: DIAS, hoy: LUNES };
const entender = (frase: string) =>
  entenderFrase(frase, { idioma: 'es', hoy: LUNES, dia: LUNES, ahora: 8 * 60 });

const suelta = (dentro: ReactElement) => (
  <PantallaBase titulo="Preparar mi semana" forma="clara" alVolver={nada}>
    <Desplazable>{dentro}</Desplazable>
  </PantallaBase>
);

export const PANTALLAS_DE_SEMANA = [
  ['Mi horario', () => <MiHorario {...conAlgo} />],
  ['Preparar mi semana: los compromisos', () => <PrepararSemana {...conAlgo} />],
  [
    'Preparar mi semana: las personas',
    () =>
      suelta(<PreguntaPersonas {...comunes} propuestas={[]} conocidos={[]} sinPersonas={false} />),
  ],
  [
    'Preparar mi semana: la enseñanza',
    () =>
      suelta(
        <PreguntaEnsenanza
          {...comunes}
          cercanas={[{ ...PREDICACION, apartados: 60, quedan: 180 }]}
          preparacion={HORARIO_SUPUESTO.preparacion}
          entender={entender}
        />,
      ),
  ],
  [
    'Preparar mi semana: con Dios',
    () => suelta(<PreguntaDios {...comunes} ahora={480} yaPuesto={{ oracion: [], estudio: [] }} />),
  ],
  [
    'Preparar mi semana: los pendientes',
    () =>
      suelta(
        <PreguntaPendientes
          {...comunes}
          porHacer={{
            deOtroDia: [
              { id: 't2', titulo: PRESUPUESTO, dia: LUNES, minutos: 30, prioridad: 'normal' },
            ],
            sinDia: [
              { id: 't3', titulo: 'Leer el libro', dia: '', minutos: 90, prioridad: 'baja' },
            ],
            deLaSemana: [],
          }}
          entender={entender}
        />,
      ),
  ],
  [
    'Preparar mi semana: la familia',
    () =>
      suelta(
        <PreguntaFamilia
          {...comunes}
          yaPuesto={[]}
          descansoDeSiempre={null}
          alDejarSiempre={nada}
        />,
      ),
  ],
  [
    'Así queda tu semana',
    () =>
      suelta(
        <Propuesta
          plan={conAlgoQueNoCabe}
          valores={contestada}
          contestado
          dias={DIAS}
          hoy={LUNES}
          horario={HORARIO_SUPUESTO}
          conHorario={false}
          diaDeAntes={new Map()}
          alIrAMiHorario={nada}
          alAbrir={nada}
          alTocar={nada}
          alQuitar={nada}
          alVolverAPoner={nada}
        />,
      ),
  ],
  [
    'Tu semana está lista',
    () => (
      <Cierre
        lunes={LUNES}
        plan={plan}
        alVerAgenda={nada}
        alCerrar={nada}
        alDeshacer={async () => undefined}
      />
    ),
  ],
] as const satisfies readonly (readonly [string, () => ReactElement])[];

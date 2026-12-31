// El índice de «Organizar mi tiempo», preparar un día y repasar lo pendiente, con algo dentro. No
// es una suite: la usan las que recorren todas las pantallas.
import type { ReactElement } from 'react';

import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';

import { Despedida } from '../../components/manana/Despedida';
import { LasQueMasImportan } from '../../components/manana/LasQueMasImportan';
import { LoQueQuedo } from '../../components/manana/LoQueQuedo';
import { TarjetaDeLoQueToca } from '../../components/organizar/TarjetaDeLoQueToca';
import type { Decididas } from '../../hooks/useDecidir';
import { HORARIO_SUPUESTO, MI_INICIO_SUPUESTO } from '../../models/organizacion';
import { claveDe } from '../../models/renglon';
import type { PropsHerramienta } from '../../screens/organizar/herramienta';
import { Indice } from '../../screens/organizar/Indice';
import { PrepararManana } from '../../screens/organizar/PrepararManana';
import { Repasar } from '../../screens/organizar/Repasar';
import { apunte, LUNES, MARTES, renglon } from './deEjemplo';

const nada = (): undefined => undefined;
const siempre = async (): Promise<boolean> => true;

const conAlgo: PropsHerramienta = {
  agenda: {
    hay: {
      apuntes: [
        apunte({ titulo: 'Pedir presupuesto del salón', fecha: '2027-01-02', notas: 'El grande.' }),
        apunte({ titulo: 'Ordenar el armario', fecha: '2027-01-03' }),
        apunte({ titulo: 'Comprar el material', fecha: LUNES }),
        apunte({ titulo: 'Leer el libro de Julián' }),
        apunte({
          clase: 'cita',
          titulo: 'Visita a Daniel',
          fecha: MARTES,
          hora: '09:30',
          horaFin: '10:30',
          traslado: 20,
        }),
        apunte({
          clase: 'cita',
          titulo: 'Llamada',
          fecha: MARTES,
          hora: '10:00',
          horaFin: '10:30',
        }),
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
  cuando: { hoy: LUNES, ahora: 21 * 60 },
  pedida: null,
  conocidos: ['Rosa', 'Daniel'],
  alVolver: nada,
  alVerAgenda: nada,
  alIr: nada,
  alAbrir: nada,
  alAbrirApunte: nada,
  alAbrirEncuentro: nada,
  alEscribir: nada,
};

const compra = renglon({ de: 'tarea', titulo: 'Comprar el material', hecho: false });
const armario = renglon({ de: 'tarea', titulo: 'Ordenar el armario', hecho: false });
const libro = renglon({ de: 'tarea', titulo: 'Leer el libro de Julián', dia: '', hecho: false });

const decididas: Decididas = {
  puede: () => new Set(['pasar', 'sinDia', 'hecha']),
  de: (uno) => (uno === armario ? { que: 'pasar', a: MARTES } : undefined),
  decidir: siempre,
  decidirVarias: siempre,
  deshacer: siempre,
  error: null,
  enMarcha: false,
};

const suelta = (dentro: ReactElement) => (
  <PantallaBase titulo="Preparar mañana" forma="clara" alVolver={nada}>
    <Desplazable>{dentro}</Desplazable>
  </PantallaBase>
);

export const PANTALLAS_DE_MANANA = [
  ['Organizar mi tiempo', () => <Indice {...conAlgo} />],
  ['Repasar lo pendiente', () => <Repasar {...conAlgo} />],
  ['Preparar mañana: cómo viene', () => <PrepararManana {...conAlgo} />],
  [
    'Preparar mañana: lo que quedó',
    () =>
      suelta(
        <LoQueQuedo
          renglones={[compra, armario, libro]}
          decididas={decididas}
          dia={MARTES}
          hoy={LUNES}
        />,
      ),
  ],
  [
    'Preparar mañana: lo que más importa',
    () =>
      suelta(
        <LasQueMasImportan
          elegidas={[{ clave: claveDe(compra), renglon: compra }]}
          entre={{ suyas: [armario], pendientes: [libro] }}
          hoy={LUNES}
          esHoy={false}
          ratos={[
            { dia: MARTES, hora: '08:00', horaFin: '09:00' },
            { dia: MARTES, hora: '13:00', horaFin: '14:00' },
          ]}
          rato={null}
          alElegir={nada}
          alQuitar={nada}
          alEscribir={nada}
          alApartar={nada}
        />,
      ),
  ],
  [
    'Mañana está listo',
    () => (
      <Despedida
        esHoy={false}
        importantes={['Comprar el material', 'Visita a Daniel']}
        primero={{ renglon: compra, hora: '09:30', salir: '09:10' }}
        alCambiar={nada}
        alVerlo={nada}
        alCerrar={nada}
      />
    ),
  ],
  [
    'Tu día está listo',
    () => (
      <Despedida
        esHoy
        importantes={['Comprar el material']}
        primero={null}
        alCambiar={nada}
        alVerlo={nada}
        alCerrar={nada}
      />
    ),
  ],
  [
    'Lo que toca organizar',
    () =>
      suelta(
        <>
          {(
            [
              { que: 'semana', lunes: LUNES },
              { que: 'manana', dia: MARTES },
              { que: 'manana', dia: LUNES, esHoy: true },
              { que: 'repasar', cuantas: 4 },
            ] as const
          ).map((toca) => (
            <TarjetaDeLoQueToca
              key={`${toca.que}-${'dia' in toca ? toca.dia : ''}`}
              toca={toca}
              alEmpezar={nada}
              alDejar={nada}
            />
          ))}
        </>,
      ),
  ],
] as const satisfies readonly (readonly [string, () => ReactElement])[];

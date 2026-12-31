// Apuntar algo y verlo, con lo de organizarse a la vista. No es una suite: la usan las que recorren
// todas las pantallas.
import type { ReactElement } from 'react';

import type { AvisosDelFormulario } from '@modules/notificaciones/components/SeccionRecordatorio';
import { moverDia } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';

import { HORARIO_SUPUESTO } from '../models/organizacion';
import { PantallaApunte } from '../screens/PantallaApunte';
import { PantallaEscribir } from '../screens/PantallaEscribir';
import { formularioNuevo, type FormularioApunte } from '../use-cases/formularioApunte';

import { apunte } from './organizar/deEjemplo';

const nada = (): undefined => undefined;
const nunca = async (): Promise<void> => undefined;
const AVISOS: AvisosDelFormulario = {
  situacionDe: () => null,
  silencio: { desde: '22:00', hasta: '07:00' },
  maximo: 3,
  detalle: 'generico',
  error: null,
  alEncender: nada,
  alAbrirAjustes: nada,
};
// El formulario cuenta desde hoy: con un día fijo, un día dejaría de haber huecos.
const DIA = moverDia(diaDe(new Date().toISOString()), 2);

const presupuesto = apunte({ titulo: 'Pedir presupuesto del salón', lleva: 30 });
const ensayo = apunte({
  clase: 'cita',
  titulo: 'Ensayo',
  fecha: DIA,
  hora: '17:30',
  horaFin: '18:30',
  lugar: 'Salón 2',
  traslado: 20,
});

function Escribiendo(escrito: Partial<FormularioApunte>) {
  return (
    <PantallaEscribir
      partida={{ ...formularioNuevo({ clase: 'cita', fecha: DIA }), ...escrito }}
      esNuevo
      avisos={AVISOS}
      yaHay={{
        hay: { apuntes: [presupuesto, ensayo] },
        horario: {
          ...HORARIO_SUPUESTO,
          jornadas: Array.from({ length: 7 }, () => ({ desde: '09:00', hasta: '17:00' })),
          descanso: null,
        },
        conHorario: true,
      }}
      alGuardar={nunca}
      alCancelar={nada}
    />
  );
}

const otra = (titulo: string, hecha: boolean) => ({ id: titulo, titulo, hecha, alAbrir: nada });

export const PANTALLAS_DE_ESCRIBIR = [
  ['Apartar un bloque de tiempo', () => <Escribiendo bloque="familia" />],
  [
    'Apuntar algo donde ya hay algo',
    () => (
      <Escribiendo
        titulo="Café con Marta"
        hora="17:00"
        horaFin="18:00"
        lugar="Salón 2"
        aMano={['titulo', 'fecha', 'hora', 'lugar']}
      />
    ),
  ],
  [
    'Apuntar una tarea que espera a otra',
    () => (
      <Escribiendo
        clase="tarea"
        titulo="Reservar el salón"
        prioridad="urgente"
        lleva={45}
        ambito="ministerio"
        esperaA={[presupuesto.id]}
        aMano={['clase', 'titulo', 'prioridad', 'lleva', 'ambito', 'esperaA']}
      />
    ),
  ],
  [
    'Una tarea y las que dependen de ella',
    () => (
      <PantallaApunte
        ocasion={{
          apunte: apunte({ titulo: 'Reservar el salón', prioridad: 'importante', lleva: 45 }),
          dia: DIA,
        }}
        vanAntes={[otra('Pedir presupuesto', true), otra('Elegir la fecha', false)]}
        laEsperan={[otra('Mandar las invitaciones', false)]}
        quienes={[]}
        alVolver={nada}
        alEditar={nada}
        alMarcar={nada}
        alBorrar={nada}
      />
    ),
  ],
  [
    'Un rato para preparar una predicación',
    () => (
      <PantallaApunte
        ocasion={{
          apunte: apunte({ ...ensayo, titulo: 'Preparar', bloque: 'preparacion' }),
          dia: DIA,
        }}
        paraPreparar={{ titulo: 'El sembrador', dia: DIA, alAbrir: nada }}
        quienes={[{ nombre: 'Ana, la del coro', id: null, camina: false }]}
        alVolver={nada}
        alEditar={nada}
        alMarcar={nada}
        alBorrar={nada}
      />
    ),
  ],
] as const satisfies readonly (readonly [string, () => ReactElement])[];

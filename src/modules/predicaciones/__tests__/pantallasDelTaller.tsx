// Las pantallas del taller, llenas, para mirarlas con todas las demás.
import type { ReactElement } from 'react';

import type { Apunte } from '@modules/agenda/models/apunte';
import { HORARIO_SUPUESTO } from '@modules/agenda/models/organizacion';
import { ratoParaPreparar } from '@modules/agenda/use-cases/organizar/gestionOrganizar';
import { tiempoApartado } from '@modules/agenda/use-cases/organizar/prepararPredicacion';
import type { AvisosDelFormulario } from '@modules/notificaciones/components/SeccionRecordatorio';

import type { PropsDeParada } from '../components/deParada';
import { PantallaApartarTiempo } from '../screens/PantallaApartarTiempo';
import { PantallaBosquejo } from '../screens/PantallaBosquejo';
import { PantallaDatos } from '../screens/PantallaDatos';
import { PantallaDespues } from '../screens/PantallaDespues';
import { PantallaEnsayo } from '../screens/PantallaEnsayo';
import { PantallaEstudio } from '../screens/PantallaEstudio';
import { PantallaIdea } from '../screens/PantallaIdea';
import { PantallaIlustraciones } from '../screens/PantallaIlustraciones';
import { PantallaLeerBosquejo } from '../screens/PantallaLeerBosquejo';
import { PantallaPasaje } from '../screens/PantallaPasaje';
import { PantallaPasos } from '../screens/PantallaPasos';
import { PantallaPulpito } from '../screens/PantallaPulpito';
import { PantallaSerie } from '../screens/PantallaSerie';
import { PantallaTiempoApartado } from '../screens/PantallaTiempoApartado';
import { seriesDe } from '../use-cases/series';
import { bloque, ilustracion, predicacion } from './predicacionDePrueba';

const nada = (): undefined => undefined;

const VEZ = {
  id: 'v1',
  fecha: '2026-11-15',
  lugar: 'Salón de arriba',
  minutos: 40,
  comoFue: 'Con calma.',
  cambiaria: 'Menos introducción.',
};
const una = predicacion({
  serie: 'Yo soy',
  veces: [VEZ],
  bloques: [
    bloque('uno', { clase: 'introduccion', titulo: 'Una voz', minutos: 4 }),
    bloque('dos', { titulo: 'Las llama por su nombre', minutos: 8 }),
    bloque('tres', { clase: 'llamado', texto: '', minutos: 3 }),
  ],
});
const deParada: PropsDeParada = {
  predicacion: una,
  alTocar: nada,
  alLeer: nada,
  alIr: nada,
  alVolver: nada,
};
const AVISOS: AvisosDelFormulario = {
  situacionDe: () => null,
  silencio: { desde: '22:00', hasta: '07:00' },
  maximo: 3,
  detalle: 'generico',
  error: null,
  alEncender: nada,
  alAbrirAjustes: nada,
};
const letra = { letra: 1, alCambiarLetra: nada };
const AHORA = new Date('2026-12-29T09:41:00.000Z');

const DOMINGO = { ...una, fecha: '2027-01-10' };
const CUANDO = { hoy: '2026-12-29', ahora: 9 * 60 + 41 };
/** Uno por venir, uno que ya pasó y otro que se quedó después de su día. */
const RATOS = ['2027-01-05', '2026-12-28', '2027-01-12'].map((dia): Apunte => ({
  ...(ratoParaPreparar(
    { dia, hora: '10:00', horaFin: '12:00' },
    { predicacionId: una.id, titulo: 'Preparar «Yo soy»' },
  ) as Apunte),
  id: dia,
}));

export const PANTALLAS_DEL_TALLER: readonly (readonly [string, () => ReactElement])[] = [
  [
    'Apartar tiempo para una predicación',
    () => (
      <PantallaApartarTiempo
        predicacion={DOMINGO}
        donde={{ dias: new Map(), horario: HORARIO_SUPUESTO, cuando: CUANDO }}
        preparacion={HORARIO_SUPUESTO.preparacion}
        yaHay={0}
        porMover={[]}
        ahora={AHORA}
        avisos={AVISOS}
        alApartar={async () => undefined}
        alCancelar={nada}
      />
    ),
  ],
  [
    'El tiempo apartado para una predicación',
    () => (
      <PantallaTiempoApartado
        predicacion={DOMINGO}
        tiempo={tiempoApartado(RATOS, DOMINGO, CUANDO)}
        hoy={CUANDO.hoy}
        recien={undefined}
        quitar={async () => []}
        devolver={async () => undefined}
        alDeshacer={async () => undefined}
        alApartar={nada}
        alAbrirRato={nada}
        alVolver={nada}
      />
    ),
  ],
  ['El pasaje de una predicación', () => <PantallaPasaje {...deParada} />],
  ['El estudio', () => <PantallaEstudio {...deParada} />],
  ['La idea', () => <PantallaIdea {...deParada} />],
  [
    'El bosquejo',
    () => (
      <PantallaBosquejo
        {...deParada}
        ilustraciones={[ilustracion()]}
        alVerIlustraciones={nada}
        alAbrirOtra={nada}
      />
    ),
  ],
  ['El ensayo', () => <PantallaEnsayo {...deParada} {...letra} />],
  [
    'El púlpito',
    () => (
      <PantallaPulpito
        predicacion={una}
        {...letra}
        alTerminar={nada}
        alLeerSeguido={nada}
        alVolver={nada}
      />
    ),
  ],
  [
    'El bosquejo, para leerlo seguido',
    () => <PantallaLeerBosquejo predicacion={una} {...letra} alVolver={nada} />,
  ],
  [
    'Cómo fue',
    () => (
      <PantallaDespues
        predicacion={una}
        segundos={null}
        alTocar={nada}
        alCitar={nada}
        alRecordar={nada}
        alUsarOtraVez={async () => undefined}
        alVolver={nada}
      />
    ),
  ],
  [
    'Los datos de una predicación',
    () => (
      <PantallaDatos
        predicacion={una}
        series={['Yo soy']}
        avisos={AVISOS}
        alTocar={nada}
        alVolver={nada}
      />
    ),
  ],
  [
    'Los pasos de una predicación',
    () => <PantallaPasos predicacion={una} ahora={AHORA} alTocar={nada} alVolver={nada} />,
  ],
  [
    'Una serie',
    () => (
      <PantallaSerie
        serie={seriesDe([una])[0]!}
        ahora={AHORA}
        alAbrir={nada}
        alEmpezarOtra={nada}
        alVolver={nada}
      />
    ),
  ],
  [
    'Tus ilustraciones',
    () => (
      <PantallaIlustraciones
        ilustraciones={[ilustracion()]}
        predicaciones={[una]}
        buscado=""
        alBuscar={nada}
        alAbrir={nada}
        alApuntar={nada}
        alVolver={nada}
      />
    ),
  ],
];

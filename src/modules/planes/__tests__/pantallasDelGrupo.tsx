// Una lectura en grupo en cada uno de sus momentos, para mirar sus pantallas sin nada detrás. No
// es una suite: la usan las del grupo y las que recorren todas las pantallas.
import type { ReactElement } from 'react';

import type { LoDelServidor } from '@modules/sincronizacion/hooks/useLoDelServidor';

import { ConQuienSeLee } from '../components/ConQuienSeLee';
import type { PropsLoDeUnaDelGrupo } from '../components/LoDeUnaDelGrupo';
import { lecturasDelPlan, planDeLaCasa } from '../contenido/planesDeLaCasa';
import { dondeVaElGrupo } from '../models/grupo';
import type {
  LecturaDelGrupo,
  LecturasDelGrupo,
  LoDeUnaLectura,
  Pensamiento,
  SitioDeLectura,
} from '../models/loDelGrupo';
import { PantallaCodigoDelGrupo } from '../screens/PantallaCodigoDelGrupo';
import { PantallaConQuienLeer } from '../screens/PantallaConQuienLeer';
import { PantallaDescansosDelGrupo } from '../screens/PantallaDescansosDelGrupo';
import {
  PantallaLecturaEnGrupo,
  type PropsPantallaLecturaEnGrupo,
} from '../screens/PantallaLecturaEnGrupo';
import { PantallaLeerEnGrupo, type PropsPantallaLeerEnGrupo } from '../screens/PantallaLeerEnGrupo';
import { PantallaNombreDelGrupo } from '../screens/PantallaNombreDelGrupo';
import { PantallaObjetivosDelGrupo } from '../screens/PantallaObjetivosDelGrupo';
import { PantallaPensamientoDelGrupo } from '../screens/PantallaPensamientoDelGrupo';
import { PantallaPonerObjetivo } from '../screens/PantallaPonerObjetivo';
import { PantallaProponerGuiado } from '../screens/PantallaProponerGuiado';
import { PantallaReunionDelGrupo } from '../screens/PantallaReunionDelGrupo';
import { PantallaUnaDelGrupo } from '../screens/PantallaUnaDelGrupo';
import { PantallaUnirseAlGrupo } from '../screens/PantallaUnirseAlGrupo';
import { semanaDelGrupo } from '../use-cases/guiaDelGrupo';
import { HOY } from './grupoDePrueba';
import { AVISOS } from './pantallasDelPlan';
import { RUT_Y_JUDAS } from './planesDePrueba';

const nada = (): undefined => undefined;
const nadaPronto = async (): Promise<void> => undefined;

/** Rut y Judas con los jueves: empezó el lunes 28, y hoy, miércoles 30, van por Rut 3. */
export const lecturaDePrueba = (extra: Partial<LecturaDelGrupo> = {}): LecturaDelGrupo => ({
  id: 'lectura-1',
  iglesiaId: 'iglesia-1',
  grupoId: 'jueves',
  alcance: 'group',
  organizadorId: 'luis',
  titulo: 'Rut, entre amigos',
  lecturas: [...RUT_Y_JUDAS],
  empieza: '2026-12-28',
  dias: [1, 2, 3, 4, 5, 6, 7],
  descansos: [],
  cerrada: false,
  terminadaEn: null,
  creadaEn: '2026-12-27T10:00:00.000Z',
  codigo: null,
  personas: 3,
  participo: true,
  comparto: true,
  puedoRetirarla: false,
  iglesia: 'Iglesia de prueba',
  grupo: 'Los jueves en casa',
  organiza: 'Luis',
  seReune: null,
  guia: null,
  objetivos: [],
  ...extra,
});

/** Veintiún días de oración, con los jueves. Hoy van por el tercero. */
export const guiadaDePrueba = (extra: Partial<LecturaDelGrupo> = {}): LecturaDelGrupo =>
  lecturaDePrueba({
    titulo: planDeLaCasa(19, 'es')!.plan.titulo,
    guia: 19,
    lecturas: lecturasDelPlan(19),
    ...extra,
  });

const pensamiento = (usuarioId: string, nombre: string, texto: string): Pensamiento => ({
  id: `de-${usuarioId}`,
  usuarioId,
  nombre,
  soyYo: usuarioId === 'ana',
  texto,
  enviadoEn: `${HOY}T08:00:00.000Z`,
});

export const loDePrueba: LoDeUnaLectura = {
  hanLeido: [
    { usuarioId: 'luis', nombre: 'Luis', soyYo: false, animo: 'amen' },
    { usuarioId: 'ines', nombre: null, soyYo: false, animo: null },
    { usuarioId: 'ana', nombre: 'Ana', soyYo: true, animo: null },
  ],
  pensamientos: [
    pensamiento('ana', 'Ana', 'Rut se quedó cuando podía irse.'),
    pensamiento('luis', 'Luis', 'Noemí también vuelve.'),
  ],
  ilegibles: 1,
  hanCumplido: [{ usuarioId: 'luis', nombre: 'Luis', soyYo: false }],
};

export const delServidor = <T,>(
  datos: T,
  extra: Partial<LoDelServidor<T>> = {},
): LoDelServidor<T> => ({
  datos,
  cargando: false,
  sinCargar: null,
  deAntes: false,
  alDia: true,
  noDisponible: false,
  alReintentar: nada,
  ...extra,
});

export const deUna = (
  extra: Partial<PropsLoDeUnaDelGrupo> = {},
): Omit<PropsLoDeUnaDelGrupo, 'hoy' | 'trabajando'> => ({
  lo: delServidor(loDePrueba),
  esLaDeHoy: true,
  animo: { elegido: null, alElegir: nada },
  sePuedeEscribir: true,
  hecho: null,
  alEscribir: nada,
  alAbrirOpciones: nada,
  ...extra,
});

const SITIOS: readonly SitioDeLectura[] = [
  { alcance: 'group', id: 'jueves', nombre: 'Los jueves en casa', iglesia: 'Iglesia de prueba' },
  { alcance: 'church', id: 'iglesia-1', nombre: 'Iglesia de prueba', iglesia: 'Iglesia de prueba' },
  {
    alcance: 'invited',
    id: 'iglesia-1',
    nombre: 'Iglesia de prueba',
    iglesia: 'Iglesia de prueba',
  },
];

export function LaPuerta({
  lo,
  ...extra
}: {
  readonly lo?: Partial<LecturasDelGrupo> | null;
} & Partial<Omit<PropsPantallaLeerEnGrupo, 'lo'>>) {
  return (
    <PantallaLeerEnGrupo
      lo={lo === null ? null : { lecturas: [], sitios: SITIOS, esperando: null, ...lo }}
      hoy={HOY}
      deAntes={false}
      alReintentar={nada}
      alAbrir={nada}
      alProponer={nada}
      alEscribirCodigo={nada}
      alIrALaIglesia={nada}
      alVolver={nada}
      {...extra}
    />
  );
}

export function LaLectura({
  lectura: cual = lecturaDePrueba(),
  ...extra
}: Partial<Omit<PropsPantallaLecturaEnGrupo, 'lectura'>> & {
  readonly lectura?: LecturaDelGrupo | undefined;
}) {
  return (
    <PantallaLecturaEnGrupo
      lectura={cual}
      hoy={HOY}
      donde={dondeVaElGrupo(cual, HOY)}
      mio={{ actual: 1, leidas: new Set() }}
      aMiRitmo={false}
      faltaElPlan={false}
      deAntes={false}
      alReintentar={nada}
      hecho={null}
      fallo={null}
      trabajando={false}
      menu={[]}
      deUna={deUna()}
      objetivo={{
        semana: semanaDelGrupo(cual, 1, 'es'),
        mio: { cumplido: false, comparto: true, alMarcar: nada },
        hanCumplido: loDePrueba.hanCumplido,
        alVerTodos: nada,
        alPoner: nada,
      }}
      alLeer={nada}
      alAbrirUna={nada}
      alIrConElGrupo={nada}
      alSeguirAMiRitmo={nada}
      alPonerEnMarcha={nada}
      alCompartir={nada}
      alVerQuienes={nada}
      alPrepararReunion={nada}
      alInvitar={null}
      alContar={null}
      recienPropuesta={false}
      alProponerOtra={nada}
      alVolver={nada}
      {...extra}
    />
  );
}

const TODAS: Partial<LecturasDelGrupo> = {
  lecturas: [
    lecturaDePrueba(),
    lecturaDePrueba({ id: 'l2', titulo: 'Proverbios', participo: false, empieza: '2027-01-04' }),
    lecturaDePrueba({ id: 'l3', titulo: 'Filipenses', cerrada: true }),
  ],
};

const codigo = (
  extra: Partial<Parameters<typeof PantallaCodigoDelGrupo>[0]> = {},
): ReactElement => (
  <PantallaCodigoDelGrupo
    escrito="ABCD2345"
    buscando={false}
    fallo={null}
    resultado={null}
    alBuscar={nada}
    alCambiar={nada}
    alIrALaIglesia={nada}
    alVolver={nada}
    {...extra}
  />
);

export const PANTALLAS_DEL_GRUPO: readonly (readonly [string, () => ReactElement])[] = [
  ['Leer juntos', () => <LaPuerta lo={TODAS} deAntes />],
  ['Leer juntos, sin ninguna', () => <LaPuerta />],
  ['Leer juntos, sin iglesia', () => <LaPuerta lo={{ sitios: [] }} />],
  ['Leer juntos, sin el servidor al día', () => <LaPuerta lo={null} />],
  [
    'El código de una lectura',
    () =>
      codigo({
        resultado: { clase: 'otraIglesia', iglesia: 'La Viña', codigoDeIglesia: 'la-vina' },
      }),
  ],
  [
    '¿Con quién quieres leer?',
    () => <PantallaConQuienLeer sitios={SITIOS} alElegir={nada} alVolver={nada} />,
  ],
  [
    'Unirse a una lectura',
    () => (
      <PantallaUnirseAlGrupo
        lectura={lecturaDePrueba({ participo: false })}
        hoy={HOY}
        trabajando={false}
        fallo={null}
        menu={[]}
        miNombre=""
        alNombrarme={nada}
        alUnirse={nada}
        alVolver={nada}
      />
    ),
  ],
  [
    'Una lectura en grupo',
    () => <LaLectura lectura={lecturaDePrueba({ codigo: 'ABCD2345' })} alInvitar={nada} />,
  ],
  [
    'Una lectura en grupo, recién propuesta',
    () => (
      <LaLectura
        lectura={lecturaDePrueba({ empieza: '2027-01-04' })}
        hecho="Lista."
        recienPropuesta
        alContar={nada}
      />
    ),
  ],
  [
    'Una lectura en grupo, cerrada antes de acabar',
    () => (
      <LaLectura
        lectura={lecturaDePrueba({ cerrada: true, terminadaEn: `${HOY}T10:00:00.000Z` })}
      />
    ),
  ],
  [
    'Una lectura en grupo, sin el plan aquí',
    () => <LaLectura mio={null} faltaElPlan deAntes fallo="errores.cambio" />,
  ],
  [
    'Una lectura en grupo, terminada',
    () => <LaLectura lectura={lecturaDePrueba({ empieza: '2026-12-01' })} />,
  ],
  [
    'Una de las lecturas del grupo',
    () => (
      <PantallaUnaDelGrupo
        titulo="Rut 2"
        leer="Leer Rut 2"
        dia="2026-12-29"
        hoy={HOY}
        fallo={null}
        trabajando={false}
        deUna={deUna({ esLaDeHoy: false })}
        alLeer={nada}
        alVolver={nada}
      />
    ),
  ],
  [
    'Escribir lo que me llevo',
    () => (
      <PantallaPensamientoDelGrupo
        lectura="Rut 3"
        escrito="Rut se quedó."
        alEnviar={nadaPronto}
        alVolver={nada}
      />
    ),
  ],
  [
    'Semanas de descanso',
    () => (
      <PantallaDescansosDelGrupo
        calendario={lecturaDePrueba({
          descansos: [{ desde: '2027-01-02', hasta: '2027-01-08' }],
        })}
        hoy={HOY}
        trabajando={false}
        fallo={null}
        alPoner={nada}
        alQuitar={nada}
        alVolver={nada}
      />
    ),
  ],
  [
    'Unirse a un plan guiado en grupo',
    () => (
      <PantallaUnirseAlGrupo
        lectura={guiadaDePrueba({ participo: false })}
        hoy={HOY}
        trabajando={false}
        fallo={null}
        menu={[]}
        miNombre=""
        alNombrarme={nada}
        alUnirse={nada}
        alVolver={nada}
      />
    ),
  ],
  [
    'Un plan guiado en grupo',
    () => (
      <LaLectura
        lectura={guiadaDePrueba({
          objetivos: [{ id: 'o1', semana: 1, texto: 'Orar cada día por otra persona del grupo' }],
        })}
      />
    ),
  ],
  [
    'Los objetivos de cada semana, para quien organiza',
    () => (
      <PantallaObjetivosDelGrupo
        lectura={guiadaDePrueba()}
        hoy={HOY}
        ahora={2}
        organizo
        cumplidos={[1]}
        hecho="Objetivo guardado."
        fallo={null}
        alAbrir={nada}
        alVolver={nada}
      />
    ),
  ],
  [
    'Ponerle un objetivo a una semana',
    () => (
      <PantallaPonerObjetivo
        semana={semanaDelGrupo(
          guiadaDePrueba({
            objetivos: [{ id: 'o2', semana: 2, texto: 'Llamar a alguien que lo pase mal' }],
          }),
          2,
          'es',
        )}
        alGuardar={nadaPronto}
        alVolver={nada}
      />
    ),
  ],
  [
    'Proponer un plan guiado',
    () => (
      <PantallaProponerGuiado
        plan={planDeLaCasa(19, 'es')!.plan}
        lecturas={guiadaDePrueba().lecturas}
        hoy={HOY}
        avisos={AVISOS}
        conQuien={
          <ConQuienSeLee
            sitio={SITIOS[0]!}
            comparto={false}
            alCompartir={nada}
            miNombre="Luis"
            alNombrarme={nada}
          />
        }
        alProponer={nadaPronto}
        alVolver={nada}
      />
    ),
  ],
  [
    'El nombre de una lectura',
    () => <PantallaNombreDelGrupo nombre="Rut" alGuardar={nadaPronto} alVolver={nada} />,
  ],
  [
    'Preparar la reunión del grupo',
    () => (
      <PantallaReunionDelGrupo
        calendario={lecturaDePrueba()}
        nombre="Los jueves en casa"
        hoy={HOY}
        id="cita-1"
        alApuntar={nadaPronto}
        alAbrirEnLaAgenda={nada}
        alVolver={nada}
      />
    ),
  ],
];

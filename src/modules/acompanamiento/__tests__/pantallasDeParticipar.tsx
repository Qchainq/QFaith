// Que alguien participe en su propio proceso, por los dos lados, tal como se ve: para las pruebas
// que miran todas las pantallas.
import { AsiLoVe } from '../components/participar/AsiLoVe';
import { Invitar, type PropsInvitar } from '../components/participar/Invitar';
import { Participa } from '../components/participar/Participa';
import type { HojaDeQuienAcompana, QuienMeAcompana } from '../models/hojas';
import { EnlazarContenedor } from '../screens/EnlazarContenedor';
import { MiProcesoContenedor } from '../screens/MiProcesoContenedor';
import { DecidesContenedor } from '../screens/miProceso/DecidesContenedor';
import { PantallaAceptar } from '../screens/miProceso/PantallaAceptar';
import { PantallaAvance } from '../screens/miProceso/PantallaAvance';
import { PantallaAvances } from '../screens/miProceso/PantallaAvances';
import { PantallaCodigo } from '../screens/miProceso/PantallaCodigo';
import { PantallaDerechos } from '../screens/miProceso/PantallaDerechos';
import { PantallaObjetivo } from '../screens/miProceso/PantallaObjetivo';
import { PantallaProponer } from '../screens/miProceso/PantallaProponer';
import { PantallaQueVe } from '../screens/miProceso/PantallaQueVe';
import { PantallaRaiz } from '../screens/miProceso/PantallaRaiz';
import { PantallaRecuerdo } from '../screens/miProceso/PantallaRecuerdo';
import { PantallaUno, type PropsPantallaUno } from '../screens/miProceso/PantallaUno';
import { VistaParticipar } from '../screens/vistas/VistaParticipar';
import { loQueEnseno } from '../use-cases/hojas';
import { losMios, misObjetivos } from '../use-cases/participar';
import { mioDe, registro } from './registrosDeEjemplo';

const nada = () => undefined;
const hecho = async () => undefined;
const HOY = '2026-12-29';
const TODO = { etapa: true, proxima: true, encargos: true } as const;

const HOJA: HojaDeQuienAcompana = {
  nombre: 'Elisa',
  objetivos: [
    { id: 'o1', texto: 'Leer Marcos', estado: 'propuesto', vuelta: 1, revisar: '2027-01-20' },
    { id: 'o2', texto: 'Hablar con mi hermano', estado: 'acordado', vuelta: 1, revisar: null },
    { id: 'o3', texto: 'Orar por la mañana', estado: 'logrado', vuelta: 1, revisar: null },
  ],
  etapa: 'fundamentos',
  proxima: { dia: '2026-12-31', hora: '18:00' },
  encargos: [
    { id: 'e1', texto: 'Llamar a Ana', dia: '2026-12-30', hecho: false },
    { id: 'e2', texto: 'Traer el cuaderno', dia: null, hecho: true },
  ],
  palabras: { texto: 'Me alegra caminar contigo.', dia: '2026-12-29' },
  fin: null,
};
const EN_MARCHA = { desde: '2026-12-01T10:00:00Z', publicaBase64: 'publica', ilegible: false };
const ELISA: QuienMeAcompana = {
  ...EN_MARCHA,
  id: 'a1',
  otraPersonaId: 'elisa',
  iglesiaId: null,
  soyMentor: false,
  hoja: HOJA,
  miResumen: 'resumen',
};

const MIO = registro(
  mioDe('a1', {
    miNombre: 'Marta',
    respuestas: [
      { id: 'r1', objetivoId: 'o2', vuelta: 1, respuesta: 'acepto', dia: '2026-12-10', nota: '' },
    ],
    propuestos: [{ id: 'p1', texto: 'Servir en cocina', dia: '2026-12-20' }],
    avances: [
      { id: 'v1', dia: '2026-12-28', texto: 'Le escribí', objetivoId: 'o2', compartido: true },
      { id: 'v2', dia: '2026-12-27', texto: 'Solo para mí', objetivoId: '', compartido: false },
    ],
    hechos: ['e1'],
    acepte: [{ id: 'o2', texto: 'Hablar con mi hermano', dia: '2026-12-10' }],
    hablar: { id: 'h1', dia: HOY },
  }),
  'mio de Elisa',
);
if (MIO.clase !== 'mio') throw new Error('no es lo suyo');
const TERMINADO = { ...MIO, fin: { dia: '2026-12-28', palabras: 'Has crecido mucho.' } };
const OBJETIVOS = misObjetivos(MIO, HOJA.objetivos);

const UNO: PropsPantallaUno = {
  quien: 'Elisa',
  mio: MIO,
  el: ELISA,
  hoy: HOY,
  porLlegar: true,
  deAntes: false,
  noDisponible: false,
  trabajando: false,
  fallo: null,
  menu: [{ icono: 'anadir', etiqueta: 'Tengo otro código', alPulsar: nada }],
  alAbrirObjetivo: nada,
  alProponer: nada,
  alRetirarPropuesta: nada,
  alMarcarHecho: nada,
  alContar: nada,
  alAbrirAvance: nada,
  alVerAvances: nada,
  alPedirHablar: nada,
  alVolverACompartir: nada,
  alVerQueVe: nada,
  alVerDerechos: nada,
  alDecidir: nada,
};

const INVITAR: Omit<PropsInvitar, 'como'> = {
  nombre: 'Marta',
  miNombre: 'Elisa',
  sinProceso: true,
  noDisponible: false,
  trabajando: false,
  fallo: null,
  alInvitar: nada,
  alRetirar: nada,
  alHacerOtro: nada,
  alEmpezar: nada,
  alVolver: nada,
};

export const PANTALLAS_DE_PARTICIPAR = [
  // Quien es acompañado.
  ['Mi proceso', () => <MiProcesoContenedor alRegresar={nada} />],
  [
    'Mi proceso, con más de una persona y con lo de antes',
    () => (
      <PantallaRaiz
        mios={losMios(
          [MIO, { ...TERMINADO, id: 'otro', acompanamientoId: 'a3', quien: 'Pablo' }],
          [ELISA, { ...ELISA, id: 'a2', otraPersonaId: 'ruth', hoja: null }],
          () => 'Ruth',
        )}
        cargando={false}
        sinCargar={null}
        noDisponible={false}
        alAbrir={nada}
        alEscribirCodigo={nada}
        alVerDerechos={nada}
      />
    ),
  ],
  ['Quién me acompaña', () => <PantallaUno {...UNO} />],
  [
    'Quién me acompaña, en pausa y sin red',
    () => <PantallaUno {...UNO} mio={{ ...MIO, enPausa: true }} deAntes fallo="errores.cambio" />,
  ],
  [
    'Escribir el código',
    () => <PantallaCodigo mirando={false} fallo={null} alMirar={nada} alVolver={nada} />,
  ],
  [
    'Antes de aceptar',
    () => (
      <PantallaAceptar
        quien="Elisa"
        yaLeAcompana={false}
        miNombre="Marta"
        trabajando={false}
        fallo={null}
        alAceptar={nada}
        alVolver={nada}
      />
    ),
  ],
  ['Tus derechos', () => <PantallaDerechos alVolver={nada} />],
  [
    'Contestar a un objetivo',
    () => (
      <PantallaObjetivo
        objetivo={OBJETIVOS.porContestar[0]!}
        quien="Elisa"
        hoy={HOY}
        enPausa={false}
        alResponder={hecho}
        alContarAvance={nada}
        alVolver={nada}
      />
    ),
  ],
  ['Proponer un objetivo', () => <PantallaProponer enPausa alProponer={hecho} alVolver={nada} />],
  [
    'Corregir un avance',
    () => (
      <PantallaAvance
        avance={MIO.avances[0]}
        objetivos={OBJETIVOS.enPie}
        quien="Elisa"
        hoy={HOY}
        enPausa={false}
        alGuardar={hecho}
        alQuitar={hecho}
        alVolver={nada}
      />
    ),
  ],
  [
    'Todos mis avances',
    () => <PantallaAvances mio={MIO} quien="Elisa" hoy={HOY} alAbrir={nada} alVolver={nada} />,
  ],
  [
    'Qué ve de mí',
    () => (
      <PantallaQueVe
        quien="Elisa"
        hoja={loQueEnseno(MIO)}
        como="porLlegar"
        hoy={HOY}
        textoDe={() => 'Hablar con mi hermano'}
        encargos={HOJA.encargos ?? []}
        alVolverACompartir={nada}
        alVolver={nada}
      />
    ),
  ],
  [
    'Pausar, terminar o avisar',
    () => (
      <DecidesContenedor
        acompanamientoId="a1"
        quien="Elisa"
        hoy={HOY}
        enPausa={false}
        sePuedeTerminar
        fallo={null}
        alPausar={nada}
        alTerminado={nada}
        alVolver={nada}
      />
    ),
  ],
  [
    'El recuerdo de un acompañamiento',
    () => (
      <PantallaRecuerdo
        quien="Elisa"
        mio={TERMINADO}
        hoy={HOY}
        loVeHasta="2027-01-28"
        trabajando={false}
        fallo={null}
        alRetirar={nada}
        alDecidir={nada}
        alBorrar={nada}
        alVolver={nada}
      />
    ),
  ],
  // Quien acompaña.
  [
    'Que participe, desde su ficha',
    () => (
      <VistaParticipar
        persona={{ id: 'marta', nombre: 'Marta' }}
        hoy={HOY}
        agenda={null}
        alAbrir={nada}
        alVolver={nada}
        alLeer={nada}
        alTocar={nada}
      />
    ),
  ],
  ['Invitar a participar', () => <Invitar {...INVITAR} como={{ que: 'sinInvitar' }} />],
  [
    'El código para compartir',
    () => (
      <Invitar
        {...INVITAR}
        como={{ que: 'invitada', codigo: 'ABCD2345', vence: '2027-01-05T10:00:00Z' }}
      />
    ),
  ],
  [
    'Lo que cuenta quien participa',
    () => (
      <Participa
        nombre="Marta"
        hoy={HOY}
        el={{
          ...EN_MARCHA,
          id: 'a1',
          otraPersonaId: 'marta',
          iglesiaId: null,
          soyMentor: true,
          invitacionId: 'i1',
          hoja: loQueEnseno(MIO),
          miResumen: 'resumen',
        }}
        nada={false}
        porLlegar={false}
        deAntes
        cerrado={false}
        contado={[]}
        vinculo={{
          comparto: TODO,
          palabras: HOJA.palabras,
          hablarAtendido: '',
        }}
        etapa="fundamentos"
        agenda={{ proxima: HOJA.proxima, encargos: HOJA.encargos ?? [] }}
        oraciones={null}
        parar={{ filas: null, hoja: null }}
        hoja={null}
        trabajando={false}
        fallo={null}
        alAtender={nada}
        alCompartir={nada}
        alVerComoLoVe={nada}
        alEscribirPalabras={nada}
        alQuitarPalabras={nada}
        alAbrirGuia={nada}
        alVolver={nada}
      />
    ),
  ],
  [
    'Así lo ve quien participa',
    () => (
      <AsiLoVe
        nombre="Marta"
        hoja={{ ...HOJA, etapa: null, encargos: null }}
        comparto={{ ...TODO, etapa: false, encargos: false }}
        hoy={HOY}
        sinAgenda={false}
        como="alDia"
        alVolver={nada}
      />
    ),
  ],
  [
    'Decir de quién de la lista es',
    () => (
      <EnlazarContenedor
        acompanamientoId="a1"
        personas={[{ id: 'marta', nombre: 'Marta Gil' }]}
        alCrear={async () => 'nueva'}
        alEnlazada={nada}
        alVolver={nada}
      />
    ),
  ],
] as const;

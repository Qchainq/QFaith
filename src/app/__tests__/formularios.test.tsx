// Ningún formulario suelta lo escrito sin preguntar, cambie el campo que cambie.
//
// Va por todos a la vez porque el olvido típico es de uno solo: añadir un campo
// y no contarlo entre lo que se perdería.
import { fireEvent, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import type { NotaAbierta } from '@modules/biblia/models/biblia';
import { PantallaNota } from '@modules/biblia/screens/PantallaNota';
import { PantallaEntradaDiario } from '@modules/diario/screens/PantallaEntradaDiario';
import { PantallaHabito } from '@modules/habitos/screens/PantallaHabito';
import { PantallaEditarMemorial } from '@modules/memorial/screens/PantallaEditarMemorial';
import type { AvisosDelFormulario } from '@modules/notificaciones/components/SeccionRecordatorio';
import type { Peticion } from '@modules/oracion/models/peticion';
import { PantallaAvance } from '@modules/oracion/screens/PantallaAvance';
import { PantallaPeticion } from '@modules/oracion/screens/PantallaPeticion';
import { PantallaEditarPerfil } from '@modules/perfil/screens/PantallaEditarPerfil';
import { PantallaEditarPersona } from '@modules/personas/screens/PantallaEditarPersona';
import { HOY } from '@modules/planes/__tests__/grupoDePrueba';
import { lecturaDePrueba } from '@modules/planes/__tests__/pantallasDelGrupo';
import { PantallaNombreDelGrupo } from '@modules/planes/screens/PantallaNombreDelGrupo';
import { PantallaPensamientoDelGrupo } from '@modules/planes/screens/PantallaPensamientoDelGrupo';
import { PantallaReunionDelGrupo } from '@modules/planes/screens/PantallaReunionDelGrupo';
import { PantallaEditarNota } from '@modules/sermones/screens/PantallaEditarNota';
import { PantallaAccion } from '@modules/sermones/screens/PantallaAccion';
import { diaDe } from '@shared/i18n/fechas';
import es from '@shared/i18n/locales/es.json';
import { elegirDia, tocarDia } from '@shared/testing/calendario';
import { campoAbierto, ponerEtiquetas, ponerPersonas } from '@shared/testing/fichas';
import { renderizar } from '@shared/testing/renderizar';

// Las etiquetas que ya se usan salen de la base, que aquí no hay.
jest.mock('@modules/diario/hooks/useDiario', () => ({ useEtiquetas: () => ({}) }));

const salir = jest.fn();
const nada = async (): Promise<void> => undefined;

const AVISOS: AvisosDelFormulario = {
  situacionDe: () => null,
  silencio: { desde: '22:00', hasta: '07:00' },
  maximo: 3,
  detalle: 'generico',
  error: null,
  alEncender: () => undefined,
  alAbrirAjustes: () => undefined,
};

const NOTA: NotaAbierta = {
  texto: 'Me acompaña.',
  traduccionId: 't1',
  libro: 'PSA',
  capitulo: 23,
  versiculoInicio: null,
  versiculoFin: null,
};

const PETICION: Peticion = {
  id: 'p1',
  titulo: 'Por el viaje',
  detalle: '',
  personas: [],
  estado: 'active',
  categoria: null,
  aviso: null,
  pasajes: [],
  respondidaEn: null,
  archivadaEn: null,
  creadaEn: '2026-08-03T10:00:00.000Z',
  actualizadaEn: '2026-08-03T10:00:00.000Z',
};

const pulsar = (nombre: string): unknown =>
  fireEvent.press(screen.getByRole('button', { name: nombre }));
const escribir = (etiqueta: string, texto = 'algo nuevo') => ({
  que: etiqueta,
  hacer: (): void => void fireEvent.changeText(screen.getByLabelText(etiqueta), texto),
});
const elegir = (titulo: string, opcion: string) => ({
  que: titulo,
  hacer: (): void =>
    void fireEvent.press(screen.getByRole('button', { name: `${titulo}: ${opcion}` })),
});

const { diario, memorial, habitos, sermones, perfil, personas, oracion, biblia, comun, planes } =
  es;

const FORMULARIOS: readonly {
  readonly nombre: string;
  readonly pantalla: ReactElement;
  readonly cambios: readonly { readonly que: string; readonly hacer: () => void }[];
}[] = [
  {
    nombre: 'diario',
    pantalla: <PantallaEntradaDiario alGuardar={nada} alCancelar={salir} />,
    cambios: [
      escribir(diario.campoTitulo),
      escribir(diario.campoCuerpo),
      { que: diario.etiqueta, hacer: () => ponerEtiquetas('campo') },
      {
        que: 'una etiqueta sin terminar de poner',
        hacer: () => {
          pulsar(diario.nuevaEtiqueta);
          fireEvent.changeText(campoAbierto(diario.nuevaEtiqueta), 'cam');
        },
      },
      {
        que: diario.campoTipo,
        hacer: () => {
          pulsar(`${diario.campoTipo}: ${diario.tipos.general}`);
          pulsar(`${diario.campoTipo}: ${diario.tipos.gratitude}`);
        },
      },
      {
        que: diario.campoFecha,
        hacer: () => {
          fireEvent.press(
            screen.getByRole('button', { name: new RegExp(`^${diario.campoFecha}: `) }),
          );
          tocarDia('2026-03-14');
        },
      },
      {
        que: es.arca.guardar,
        hacer: () => {
          pulsar(diario.soloTu);
          fireEvent(screen.getByRole('switch'), 'valueChange', true);
        },
      },
    ],
  },
  {
    nombre: 'memorial',
    pantalla: <PantallaEditarMemorial alGuardar={nada} alCancelar={salir} />,
    cambios: [
      escribir(memorial.campoTitulo),
      escribir(memorial.campoRelato),
      { que: memorial.campoPersonas, hacer: () => ponerPersonas('Luis') },
      { que: memorial.campoFecha, hacer: () => elegirDia(memorial.campoFecha, '2026-03-14') },
    ],
  },
  {
    nombre: 'personas',
    pantalla: (
      <PantallaEditarPersona
        nombresDeOtras={[]}
        alGuardar={nada}
        alCancelar={salir}
        avisos={AVISOS}
      />
    ),
    cambios: [
      escribir(personas.escribir.nombre),
      escribir(personas.ficha.notas),
      {
        que: personas.escribir.cumple,
        hacer: () => {
          fireEvent.press(
            screen.getByRole('button', { name: new RegExp(`^${personas.escribir.cumple}`) }),
          );
          pulsar(`${personas.escribir.mes}: Enero`);
        },
      },
    ],
  },
  {
    nombre: 'hábitos',
    pantalla: <PantallaHabito alGuardar={nada} alCancelar={salir} avisos={AVISOS} />,
    cambios: [
      escribir(habitos.campoTitulo),
      escribir(habitos.campoDescripcion),
      elegir(habitos.campoFrecuencia, habitos.frecuencias.weekly),
      elegir(habitos.campoCategoria, habitos.categorias.lectura),
      {
        que: 'recordatorio',
        hacer: () => void fireEvent(screen.getByRole('switch'), 'valueChange', true),
      },
    ],
  },
  {
    nombre: 'nota de sermón',
    pantalla: <PantallaEditarNota alGuardar={nada} alProponer={nada} alCancelar={salir} />,
    cambios: [
      escribir(sermones.campoTema),
      escribir(sermones.campoTexto),
      escribir(sermones.campoDestacado),
      {
        que: sermones.anadirPasaje,
        hacer: () => {
          pulsar(sermones.anadirPasaje);
          fireEvent.changeText(screen.getByLabelText(biblia.enlazar.campo), 'Juan 3:16');
        },
      },
    ],
  },
  {
    nombre: 'acción de sermón',
    pantalla: <PantallaAccion avisos={AVISOS} alGuardar={nada} alCancelar={salir} />,
    cambios: [
      escribir(sermones.acciones.campoTexto),
      {
        que: sermones.acciones.campoFecha,
        hacer: () => elegirDia(sermones.acciones.campoFecha, diaDe(new Date().toISOString())),
      },
    ],
  },
  {
    nombre: 'perfil',
    pantalla: (
      <PantallaEditarPerfil
        perfil={{
          id: 'usuario-1',
          nombre: 'Ana',
          idioma: 'es',
          pais: null,
          anoNacimiento: null,
          onboardingCompletado: true,
        }}
        alGuardar={nada}
        alCancelar={salir}
      />
    ),
    cambios: [
      escribir(perfil.campoNombre),
      {
        que: perfil.campoPais,
        hacer: () => {
          fireEvent.press(
            screen.getByRole('button', { name: new RegExp(`^${perfil.campoPais}: `) }),
          );
          pulsar(perfil.paises.AF);
        },
      },
      escribir(perfil.campoAnoNacimiento),
      elegir(perfil.idioma.titulo, perfil.idioma.en),
    ],
  },
  {
    nombre: 'petición',
    pantalla: (
      <PantallaPeticion peticion={PETICION} avisos={AVISOS} alGuardar={nada} alCancelar={salir} />
    ),
    cambios: [
      escribir(oracion.campoTitulo),
      escribir(oracion.campoDetalle),
      { que: oracion.campoPersonas, hacer: () => ponerPersonas('Luis') },
      elegir(oracion.campoCategoria, oracion.categorias.salud),
      {
        que: biblia.enlazar.titulo,
        hacer: () => {
          pulsar(biblia.enlazar.campo);
          fireEvent.changeText(campoAbierto(biblia.enlazar.campo), 'Juan 3:16');
          pulsar(biblia.enlazar.anadir.replace('{{pasaje}}', 'Juan 3:16'));
        },
      },
      {
        que: 'recordatorio',
        hacer: () => void fireEvent(screen.getByRole('switch'), 'valueChange', true),
      },
    ],
  },
  {
    nombre: 'avance de una petición',
    pantalla: <PantallaAvance titulo="Por el viaje" alGuardar={nada} alCancelar={salir} />,
    cambios: [escribir(oracion.campoAvance)],
  },
  {
    nombre: 'nota de la Biblia',
    pantalla: (
      <PantallaNota
        nota={NOTA}
        alGuardar={nada}
        alEliminar={nada}
        alLeer={salir}
        alVolver={salir}
      />
    ),
    cambios: [escribir(biblia.nota.campo)],
  },
  {
    nombre: 'lo que me llevo de una lectura en grupo',
    pantalla: (
      <PantallaPensamientoDelGrupo lectura="Rut 1" escrito="" alEnviar={nada} alVolver={salir} />
    ),
    cambios: [escribir(planes.grupo.llevo.campo)],
  },
  {
    nombre: 'el nombre de una lectura en grupo',
    pantalla: <PantallaNombreDelGrupo nombre="Rut" alGuardar={nada} alVolver={salir} />,
    cambios: [escribir(planes.grupo.renombrar.campo)],
  },
  {
    nombre: 'la reunión de un grupo',
    pantalla: (
      <PantallaReunionDelGrupo
        calendario={lecturaDePrueba()}
        nombre="Los jueves en casa"
        hoy={HOY}
        id="cita-1"
        alApuntar={nada}
        alVolver={salir}
      />
    ),
    cambios: [
      escribir(planes.grupo.reunion.campo),
      {
        que: 'una de las preguntas',
        hacer: () =>
          void fireEvent.changeText(
            screen.getByDisplayValue(planes.grupo.reunion.pregunta1),
            '¿Qué te sorprendió?',
          ),
      },
    ],
  },
];

const pregunta = () => screen.queryByText(es.salida.titulo);

beforeEach(() => salir.mockClear());

describe.each(FORMULARIOS)('$nombre', ({ pantalla, cambios }) => {
  it('sin tocar nada se cierra sin más', () => {
    renderizar(pantalla);

    pulsar(comun.cerrar);

    expect(salir).toHaveBeenCalledTimes(1);
    expect(pregunta()).toBeNull();
  });

  it.each(cambios)('tras cambiar «$que», pregunta antes de cerrar', ({ hacer }) => {
    renderizar(pantalla);
    hacer();

    pulsar(comun.cerrar);

    expect(pregunta()).toBeTruthy();
    expect(salir).not.toHaveBeenCalled();
  });
});

it('ir a leer el pasaje también es salir de la nota: pregunta si hay cambios', () => {
  renderizar(
    <PantallaNota nota={NOTA} alGuardar={nada} alEliminar={nada} alLeer={salir} alVolver={nada} />,
  );
  const leer = () => fireEvent.press(screen.getByRole('button', { name: /^Salmo 23/ }));
  leer();
  expect(salir).toHaveBeenCalledTimes(1);
  fireEvent.changeText(screen.getByLabelText(biblia.nota.campo), 'Otra cosa');
  leer();
  expect(pregunta()).toBeTruthy();
  expect(salir).toHaveBeenCalledTimes(1);
  pulsar(es.salida.salir);
  expect(salir).toHaveBeenCalledTimes(2);
});

// Ningún formulario suelta lo escrito sin preguntar, cambie el campo que cambie.
//
// Va por todos a la vez porque el olvido típico es de uno solo: añadir un campo
// y no contarlo entre lo que se perdería.
import { fireEvent, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { PantallaCapitulo } from '@modules/biblia/screens/PantallaCapitulo';
import { PantallaEntradaDiario } from '@modules/diario/screens/PantallaEntradaDiario';
import { PantallaHabito } from '@modules/habitos/screens/PantallaHabito';
import { PantallaEditarMemorial } from '@modules/memorial/screens/PantallaEditarMemorial';
import type { AvisosDelFormulario } from '@modules/notificaciones/components/SeccionRecordatorio';
import type { Peticion } from '@modules/oracion/models/peticion';
import { PantallaPeticion } from '@modules/oracion/screens/PantallaPeticion';
import { PantallaEditarPerfil } from '@modules/perfil/screens/PantallaEditarPerfil';
import { PantallaEditarNota } from '@modules/sermones/screens/PantallaEditarNota';
import { PantallaAccion } from '@modules/sermones/screens/PantallaAccion';
import { diaDe } from '@shared/i18n/fechas';
import es from '@shared/i18n/locales/es.json';
import { elegirDia } from '@shared/testing/calendario';
import { renderizar } from '@shared/testing/renderizar';

const salir = jest.fn();
const nada = async (): Promise<void> => undefined;

const AVISOS: AvisosDelFormulario = {
  situacionDe: () => null,
  silencio: { desde: '22:00', hasta: '07:00' },
  maximo: 3,
  error: null,
  alEncender: () => undefined,
  alAbrirAjustes: () => undefined,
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

const escribir = (etiqueta: string, texto = 'algo nuevo') => ({
  que: etiqueta,
  hacer: (): void => void fireEvent.changeText(screen.getByLabelText(etiqueta), texto),
});
const elegir = (titulo: string, opcion: string) => ({
  que: titulo,
  hacer: (): void =>
    void fireEvent.press(screen.getByRole('button', { name: `${titulo}: ${opcion}` })),
});

const { diario, memorial, habitos, sermones, perfil, oracion, biblia } = es;
const peticion = (
  <PantallaPeticion
    peticion={PETICION}
    avisos={AVISOS}
    alGuardar={nada}
    alCancelar={salir}
    alCambiarEstado={async () => salir()}
    alAnotarAvance={nada}
  />
);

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
      escribir(diario.campoEtiquetas),
      elegir(diario.campoTipo, diario.tipos.gratitude),
    ],
  },
  {
    nombre: 'memorial',
    pantalla: <PantallaEditarMemorial alGuardar={nada} alCancelar={salir} />,
    cambios: [
      escribir(memorial.campoTitulo),
      escribir(memorial.campoRelato),
      escribir(memorial.campoPersonas),
      { que: memorial.campoFecha, hacer: () => elegirDia(memorial.campoFecha, '2026-03-14') },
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
    pantalla: <PantallaEditarNota alGuardar={nada} alCancelar={salir} />,
    cambios: [
      escribir(sermones.campoTexto),
      escribir(sermones.campoDestacado),
      {
        que: 'frase añadida',
        hacer: () => {
          fireEvent.changeText(screen.getByLabelText(sermones.campoDestacado), 'Una frase');
          fireEvent.press(screen.getByRole('button', { name: sermones.anadirDestacado }));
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
          zonaHoraria: 'America/Bogota',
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
      escribir(perfil.campoZonaHoraria),
      escribir(perfil.campoPais),
      escribir(perfil.campoAnoNacimiento),
      elegir(perfil.idioma.titulo, perfil.idioma.en),
    ],
  },
  {
    nombre: 'oración',
    pantalla: peticion,
    cambios: [
      escribir(oracion.campoTitulo),
      escribir(oracion.campoDetalle),
      escribir(oracion.campoPersonas),
      escribir(oracion.campoAvance),
      elegir(oracion.campoCategoria, oracion.categorias.salud),
    ],
  },
];

const pulsar = (nombre: string): unknown =>
  fireEvent.press(screen.getByRole('button', { name: nombre }));
const pregunta = () => screen.queryByText(es.salida.titulo);

beforeEach(() => salir.mockClear());

describe.each(FORMULARIOS)('$nombre', ({ pantalla, cambios }) => {
  it('sin tocar nada se cancela sin más', () => {
    renderizar(pantalla);

    pulsar('Cancelar');

    expect(salir).toHaveBeenCalledTimes(1);
    expect(pregunta()).toBeNull();
  });

  it.each(cambios)('tras cambiar «$que», pregunta antes de cancelar', ({ hacer }) => {
    renderizar(pantalla);
    hacer();

    pulsar('Cancelar');

    expect(pregunta()).toBeTruthy();
    expect(salir).not.toHaveBeenCalled();
  });
});

describe('una petición de oración', () => {
  it.each([oracion.marcarRespondida, oracion.archivar])(
    '«%s» también cierra el formulario: pregunta si hay cambios',
    (boton) => {
      renderizar(peticion);
      fireEvent.changeText(screen.getByLabelText(oracion.campoDetalle), 'Salen el martes');

      pulsar(boton);
      expect(pregunta()).toBeTruthy();
      expect(salir).not.toHaveBeenCalled();
      pulsar(es.salida.salir);

      expect(salir).toHaveBeenCalledTimes(1);
    },
  );
});

describe('la nota de un capítulo', () => {
  const capitulo = (
    <PantallaCapitulo
      titulo="Libro de prueba 2"
      versiculos={[]}
      notas={[]}
      alGuardarNota={nada}
      alAbrirNota={salir}
      alSubrayar={nada}
      alQuitarSubrayado={nada}
      alAlternarFavorito={nada}
      anterior={{ nombre: 'Libro de prueba 1', alIr: salir }}
      siguiente={{ nombre: 'Libro de prueba 3', alIr: salir }}
      alVolver={salir}
      alVerLibros={salir}
    />
  );

  it.each(['Volver', biblia.volverALibros, 'Libro de prueba 1', 'Libro de prueba 3'])(
    '«%s» pregunta si está a medias',
    (boton) => {
      renderizar(capitulo);
      fireEvent.changeText(screen.getByLabelText(biblia.campoNota), 'Para pensarlo');

      pulsar(boton);

      expect(pregunta()).toBeTruthy();
      expect(salir).not.toHaveBeenCalled();
    },
  );

  it('en blanco no pregunta nada', () => {
    renderizar(capitulo);
    fireEvent.changeText(screen.getByLabelText(biblia.campoNota), '  ');

    pulsar('Volver');

    expect(salir).toHaveBeenCalledTimes(1);
  });
});

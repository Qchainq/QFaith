// Las pantallas son puras: reciben datos y devuelven acciones. Se prueban sin
// base de datos ni red, que es justo lo que permite esa separación.
import { fireEvent, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { ErrorApp } from '@shared/errores/erroresApp';
import { campoAbierto, etiquetasPuestas } from '@shared/testing/fichas';
import { renderizar } from '@shared/testing/renderizar';

import type { EntradaDiario } from '../models/entradaDiario';
import { PantallaDiario } from '../screens/PantallaDiario';
import { PantallaEntradaDiario } from '../screens/PantallaEntradaDiario';

const mockConsulta = jest.fn();
const mockEtiquetas = jest.fn();
// Se sustituye la consulta y **no** `unirPaginas`: esa es lógica de verdad
// —suma los ilegibles de todas las páginas— y sustituirla dejaría sin probar
// justo lo que puede equivocarse al paginar.
jest.mock('../hooks/useDiario', () => ({
  ...jest.requireActual('../hooks/useDiario'),
  useEntradasDiario: () => mockConsulta(),
  useEtiquetas: () => mockEtiquetas(),
}));

/** Respuesta del hook con las páginas ya cargadas. */
const conPaginas = (
  ...paginas: readonly { entradas: readonly EntradaDiario[]; ilegibles: number }[]
) => ({
  isPending: false,
  isLoadingError: false,
  isFetchNextPageError: false,
  data: {
    pages: paginas.map((pagina, indice) => ({
      ...pagina,
      total: paginas.reduce((suma, p) => suma + p.entradas.length, 0),
      siguiente: indice === paginas.length - 1 ? null : (indice + 1) * 30,
    })),
  },
  hasNextPage: false,
  isFetchingNextPage: false,
  fetchNextPage: jest.fn(),
});

const ENTRADA: EntradaDiario = {
  id: 'entrada-1',
  titulo: 'Gratitud de hoy',
  cuerpo: 'Algo que quiero recordar.',
  etiquetas: ['fe'],
  tipo: 'gratitude',
  fecha: '2026-08-02',
  esFavorita: false,
  protegidaConArca: false,
  sermon: null,
  creadaEn: '2026-08-02T10:00:00.000Z',
  actualizadaEn: '2026-08-02T10:00:00.000Z',
};

type Props = ComponentProps<typeof PantallaDiario>;
const montarLista = (props: Partial<Props> = {}) =>
  renderizar(
    <PantallaDiario
      alFiltrar={jest.fn()}
      alCrear={jest.fn()}
      alAbrir={jest.fn()}
      alVerCalendario={jest.fn()}
      alVerEtiquetas={jest.fn()}
      {...props}
    />,
  );
beforeEach(() => mockEtiquetas.mockReturnValue({ data: undefined }));

describe('lista del diario', () => {
  it('avisa mientras abre el diario', () => {
    mockConsulta.mockReturnValue({ isPending: true });
    montarLista();

    expect(screen.getByText('Abriendo tu diario…')).toBeTruthy();
  });

  it('mientras llega lo de una etiqueta no se dice que no haya nada, y se puede quitar', () => {
    mockConsulta.mockReturnValue({ isPending: true });
    const alFiltrar = jest.fn();
    montarLista({ filtro: { por: 'etiqueta', clave: 'mar', nombre: 'Mar' }, alFiltrar });

    expect(screen.queryByText(/No hay ninguna entrada/)).toBeNull();
    // La que se mira está a la vista aunque sus etiquetas no hayan llegado.
    const suya = screen.getByRole('button', { name: 'Ver lo que hay de Mar' });
    expect(suya.props.accessibilityState).toMatchObject({ selected: true });
    fireEvent.press(screen.getByRole('button', { name: 'Todo' }));
    expect(alFiltrar).toHaveBeenCalledWith(null);
  });

  it('las cinco etiquetas más usadas se ven de un vistazo, y las demás en su pantalla', () => {
    mockConsulta.mockReturnValue(conPaginas({ entradas: [ENTRADA], ilegibles: 0 }));
    mockEtiquetas.mockReturnValue({
      data: {
        etiquetas: ['a', 'b', 'c', 'd', 'e', 'f'].map((nombre) => ({ clave: nombre, nombre })),
      },
    });
    const alVerEtiquetas = jest.fn();
    montarLista({ alVerEtiquetas });

    expect(screen.getAllByRole('button', { name: /^Ver lo que hay de/ })).toHaveLength(5);
    fireEvent.press(screen.getByRole('button', { name: 'Etiquetas' }));
    expect(alVerEtiquetas).toHaveBeenCalled();
  });

  it('se agrupan por meses, y cada una dice de qué día es', () => {
    const DE_JULIO = { ...ENTRADA, id: 'e2', titulo: 'En julio', fecha: '2026-07-31' };
    const DE_ANTES = { ...ENTRADA, id: 'e3', titulo: 'De antes', fecha: '2019-07-31' };
    mockConsulta.mockReturnValue(
      conPaginas({ entradas: [ENTRADA, DE_JULIO, DE_ANTES], ilegibles: 0 }),
    );
    jest.useFakeTimers({ now: new Date('2026-08-03T12:00:00Z') });
    montarLista();
    jest.useRealTimers();

    const meses = screen.getAllByRole('header').map(({ props }) => props.children);
    // El año, solo si no es este.
    expect(meses).toEqual(['Diario', 'Agosto', 'Julio', 'Julio de 2019']);
    expect(screen.getByRole('button', { name: 'En julio' }).props.accessibilityValue).toEqual({
      text: '31 de julio de 2026',
    });
    expect(screen.getAllByText('Viernes · Gratitud · fe')).toHaveLength(1);
  });

  it('el estado vacío invita sin culpabilizar', () => {
    mockConsulta.mockReturnValue(conPaginas({ entradas: [], ilegibles: 0 }));
    montarLista();

    expect(screen.getByText(/Aquí irá quedando lo que escribas/)).toBeTruthy();
  });

  it('permite reintentar cuando la lectura falla', () => {
    const refetch = jest.fn();
    mockConsulta.mockReturnValue({ isPending: false, isLoadingError: true, refetch });
    montarLista();

    fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

    expect(refetch).toHaveBeenCalled();
  });

  it('muestra las entradas y abre la que se pulsa', () => {
    const alAbrir = jest.fn();
    mockConsulta.mockReturnValue(conPaginas({ entradas: [ENTRADA], ilegibles: 0 }));
    montarLista({ alAbrir });

    fireEvent.press(screen.getByRole('button', { name: 'Gratitud de hoy' }));

    expect(alAbrir).toHaveBeenCalledWith(ENTRADA);
  });

  it('avisa de las entradas que este dispositivo no puede abrir', () => {
    mockConsulta.mockReturnValue(conPaginas({ entradas: [ENTRADA], ilegibles: 2 }));
    montarLista();

    expect(screen.getByText(/2 entradas que este dispositivo no puede abrir/)).toBeTruthy();
  });

  it('pinta las entradas de todas las páginas, no solo las de la última', () => {
    // Quedarse con la última haría que lo ya leído desapareciera de la
    // pantalla al pedir más, que es exactamente lo contrario de lo que espera
    // quien sigue bajando.
    const otra: EntradaDiario = { ...ENTRADA, id: 'entrada-2', titulo: 'Lo de ayer' };
    mockConsulta.mockReturnValue(
      conPaginas({ entradas: [ENTRADA], ilegibles: 0 }, { entradas: [otra], ilegibles: 0 }),
    );
    montarLista();

    expect(screen.getByText('Gratitud de hoy')).toBeTruthy();
    expect(screen.getByText('Lo de ayer')).toBeTruthy();
  });

  it('el aviso de ilegibles suma todas las páginas cargadas', () => {
    // Quedarse con los de la última página haría que el aviso desapareciera al
    // seguir bajando, y lo que la persona ha perdido no puede dejar de verse
    // por haber avanzado en la lista.
    mockConsulta.mockReturnValue(
      conPaginas({ entradas: [ENTRADA], ilegibles: 2 }, { entradas: [], ilegibles: 3 }),
    );
    montarLista();

    expect(screen.getByText(/5 entradas que este dispositivo no puede abrir/)).toBeTruthy();
  });

  it('al llegar abajo pide la página siguiente', () => {
    const fetchNextPage = jest.fn();
    mockConsulta.mockReturnValue({
      ...conPaginas({ entradas: [ENTRADA], ilegibles: 0 }),
      hasNextPage: true,
      fetchNextPage,
    });
    montarLista();

    fireEvent(screen.getByTestId('lista-diario'), 'endReached');

    expect(fetchNextPage).toHaveBeenCalled();
  });

  it('si no llega, lo de antes se sigue viendo y se puede volver a pedir', () => {
    const fetchNextPage = jest.fn();
    mockConsulta.mockReturnValue({
      ...conPaginas({ entradas: [ENTRADA], ilegibles: 0 }),
      isFetchNextPageError: true,
      error: new Error('disco roto'),
      fetchNextPage,
    });
    montarLista();

    expect(screen.getByText('Gratitud de hoy')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

    expect(fetchNextPage).toHaveBeenCalledTimes(1);
  });

  it('no vuelve a pedirla mientras la anterior sigue llegando', () => {
    // Sin esta guarda, un desplazamiento largo dispara varias peticiones de la
    // misma página y cada una descifra su lote otra vez.
    const fetchNextPage = jest.fn();
    mockConsulta.mockReturnValue({
      ...conPaginas({ entradas: [ENTRADA], ilegibles: 0 }),
      hasNextPage: true,
      isFetchingNextPage: true,
      fetchNextPage,
    });
    montarLista();

    fireEvent(screen.getByTestId('lista-diario'), 'endReached');

    expect(fetchNextPage).not.toHaveBeenCalled();
  });

  it('no pide nada cuando ya no quedan páginas', () => {
    const fetchNextPage = jest.fn();
    mockConsulta.mockReturnValue({
      ...conPaginas({ entradas: [ENTRADA], ilegibles: 0 }),
      hasNextPage: false,
      fetchNextPage,
    });
    montarLista();

    fireEvent(screen.getByTestId('lista-diario'), 'endReached');

    expect(fetchNextPage).not.toHaveBeenCalled();
  });
});

describe('escribir una entrada', () => {
  it('entrega el borrador con lo escrito', async () => {
    const alGuardar = jest.fn(async () => undefined);
    renderizar(<PantallaEntradaDiario alGuardar={alGuardar} alCancelar={jest.fn()} />);

    fireEvent.changeText(screen.getByLabelText('Título'), 'Mi título');
    fireEvent.changeText(screen.getByLabelText(/Qué quieres recordar/), 'Mi texto');
    fireEvent.press(screen.getByRole('button', { name: 'Nueva etiqueta' }));
    fireEvent.changeText(campoAbierto('Nueva etiqueta'), ' fe ,');
    // La segunda se deja escrita, sin decir que ya está: también cuenta.
    fireEvent.changeText(campoAbierto('Nueva etiqueta'), ' duda ');
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    expect(alGuardar).toHaveBeenCalledWith(
      expect.objectContaining({
        titulo: 'Mi título',
        cuerpo: 'Mi texto',
        etiquetas: ['fe', 'duda'],
      }),
    );
  });

  it('al editar parte de lo que ya había', () => {
    renderizar(
      <PantallaEntradaDiario entrada={ENTRADA} alGuardar={jest.fn()} alCancelar={jest.fn()} />,
    );

    expect(screen.getByDisplayValue('Gratitud de hoy')).toBeTruthy();
    expect(etiquetasPuestas()).toBe('fe');
  });

  it('las etiquetas se ponen de una en una, sin repetir, y se quitan tocándolas', () => {
    mockEtiquetas.mockReturnValue({
      data: {
        etiquetas: [
          { clave: 'familia', nombre: 'Familia' },
          { clave: 'fe', nombre: 'fe' },
        ],
      },
    });
    renderizar(
      <PantallaEntradaDiario entrada={ENTRADA} alGuardar={jest.fn()} alCancelar={jest.fn()} />,
    );
    fireEvent.press(screen.getByRole('button', { name: 'Nueva etiqueta' }));
    // Se proponen las que ya se han usado, menos las puestas.
    expect(screen.queryByRole('button', { name: 'Poner la etiqueta fe' })).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Poner la etiqueta Familia' }));
    fireEvent.changeText(campoAbierto('Nueva etiqueta'), 'FE');
    fireEvent(campoAbierto('Nueva etiqueta'), 'submitEditing');
    expect(etiquetasPuestas()).toBe('fe, Familia');

    fireEvent.press(screen.getByRole('button', { name: 'Quitar la etiqueta fe' }));
    expect(etiquetasPuestas()).toBe('Familia');
  });

  it('muestra el error del caso de uso sin detalles técnicos', async () => {
    const alGuardar = jest.fn(async () => {
      // Un ErrorApp de verdad: la pantalla lo reconoce por su tipo, así que un
      // objeto parecido pasaría la prueba sin ejercitar el camino real.
      throw new ErrorApp({
        codigo: 'ENTRADA_INVALIDA',
        categoria: 'validacion',
        claveMensaje: 'diario.errores.tituloVacio',
        puedeReintentarse: false,
      });
    });
    renderizar(<PantallaEntradaDiario alGuardar={alGuardar} alCancelar={jest.fn()} />);

    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Ponle un título, aunque sea corto.')).toBeTruthy();
    expect(screen.queryByText(/ENTRADA_INVALIDA/)).toBeNull();
  });

  it('la entrada nueva no ofrece eliminar', () => {
    renderizar(<PantallaEntradaDiario alGuardar={jest.fn()} alCancelar={jest.fn()} />);

    expect(screen.queryByRole('button', { name: 'Eliminar' })).toBeNull();
  });
});

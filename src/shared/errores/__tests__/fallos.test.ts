import { act, renderHook } from '@testing-library/react-native';

import { ErrorApp, type CategoriaError } from '../erroresApp';
import {
  cargaFallida,
  falloDeLoUltimo,
  mensajeDeFallo,
  useIntento,
  type AccionIntentada,
} from '../fallos';

const errorApp = (categoria: CategoriaError, claveMensaje: string): ErrorApp =>
  new ErrorApp({ codigo: 'PRUEBA', categoria, claveMensaje, puedeReintentarse: true });

describe('qué se dice', () => {
  it('un fallo clasificado trae su mensaje', () => {
    const causa = errorApp('validacion', 'diario.errores.vacio');
    expect(mensajeDeFallo(causa, 'errores.guardar')).toBe('diario.errores.vacio');
  });

  it('de uno sin clasificar no sale nada del detalle técnico', () => {
    expect(mensajeDeFallo(new Error('SQLITE_FULL'), 'errores.guardar')).toBe('errores.guardar');
    expect(mensajeDeFallo('lo que sea')).toBe('errores.generico');
  });

  it('sin conexión no se promete que se guardó: no se ha guardado nada', () => {
    const causa = errorApp('conectividad', 'errores.sinConexion');
    expect(mensajeDeFallo(causa)).toBe('errores.cuenta.sinConexion');
  });
});

describe('el fallo de lo último', () => {
  const accion = (submittedAt: number, isError: boolean): AccionIntentada => ({
    submittedAt,
    isError,
    error: isError ? new Error('no') : null,
  });

  it('sin haber intentado nada no hay fallo', () => {
    expect(falloDeLoUltimo([accion(0, false), 'a'], [accion(0, false), 'b'])).toBeNull();
  });

  it('es el de la última acción, esté donde esté', () => {
    expect(falloDeLoUltimo([accion(1, true), 'a'], [accion(2, true), 'b'])).toBe('b');
    expect(falloDeLoUltimo([accion(2, true), 'a'], [accion(1, true), 'b'])).toBe('a');
  });

  it('si lo último salió bien, lo anterior ya no se cuenta', () => {
    expect(falloDeLoUltimo([accion(1, true), 'a'], [accion(2, false), 'b'])).toBeNull();
  });
});

describe('lo que no se ha podido traer', () => {
  const consulta = (isLoadingError: boolean, error: unknown = null) => ({
    isLoadingError,
    error,
    refetch: jest.fn(),
  });

  it('si está todo, nada', () => {
    expect(cargaFallida(consulta(false), consulta(false))).toBeNull();
  });

  it('si ya se tenía y falla al refrescarse, se sigue enseñando lo que había', () => {
    expect(cargaFallida(consulta(false, new Error('no')))).toBeNull();
  });

  it('se vuelve a pedir solo lo que falta', () => {
    const bien = consulta(false);
    const mal = consulta(true, new Error('no'));
    const peor = consulta(true, errorApp('permisos', 'errores.generico'));

    const carga = cargaFallida(bien, mal, peor);
    carga?.alReintentar();

    expect(carga?.error).toBe('errores.cargar');
    expect(mal.refetch).toHaveBeenCalledTimes(1);
    expect(peor.refetch).toHaveBeenCalledTimes(1);
    expect(bien.refetch).not.toHaveBeenCalled();
  });
});

describe('intentar algo', () => {
  it('dice si salió, y no lanza', async () => {
    const { result } = renderHook(() => useIntento());

    await act(async () => {
      expect(await result.current.intentar(async () => undefined, 'x')).toBe(true);
    });
    expect(result.current.error).toBeNull();

    await act(async () => {
      const fallo = async (): Promise<never> => Promise.reject(new Error('no'));
      expect(await result.current.intentar(fallo, 'errores.eliminar')).toBe(false);
    });
    expect(result.current.error).toBe('errores.eliminar');
  });

  it('al volver a intentarlo el aviso se quita ya, sin esperar a saber', async () => {
    const { result } = renderHook(() => useIntento());
    await act(async () => {
      await result.current.intentar(async () => Promise.reject(new Error('no')), 'errores.cambio');
    });

    let terminar = (): void => undefined;
    await act(async () => {
      void result.current.intentar(
        () => new Promise<void>((resolver) => (terminar = resolver)),
        'errores.cambio',
      );
    });
    expect(result.current.error).toBeNull();
    await act(async () => terminar());
  });

  it('de una en una: lo que se pulsa antes de terminar no se hace, y luego sí', async () => {
    const { result } = renderHook(() => useIntento());
    let terminar = (): void => undefined;
    const guardar = jest.fn(() => new Promise<void>((resolver) => (terminar = resolver)));

    // Los dos toques llegan antes de que la pantalla se vuelva a pintar.
    const { intentar } = result.current;
    await act(async () => {
      void intentar(guardar, 'x');
      expect(await intentar(guardar, 'x')).toBe(false);
    });
    expect(guardar).toHaveBeenCalledTimes(1);
    expect(result.current.enMarcha).toBe(true);

    await act(async () => terminar());
    expect(result.current.enMarcha).toBe(false);
    await act(async () => void intentar(guardar, 'x'));
    expect(guardar).toHaveBeenCalledTimes(2);
    await act(async () => terminar());
  });

  describe('en un formulario', () => {
    const conValores = () =>
      renderHook(({ valores }: { valores: object }) => useIntento(valores), {
        initialProps: { valores: { titulo: '' } },
      });

    it('lo que faltaba se deja de pedir al escribirlo, y si sigue faltando vuelve a salir', async () => {
      const { result, rerender } = conValores();
      const guardar = async (): Promise<never> => Promise.reject(errorApp('validacion', 'x.falta'));
      await act(async () => void result.current.intentar(guardar, 'errores.guardar'));
      expect(result.current.error).toBe('x.falta');

      rerender({ valores: { titulo: ' ' } });
      expect(result.current.error).toBeNull();

      await act(async () => void result.current.intentar(guardar, 'errores.guardar'));
      expect(result.current.error).toBe('x.falta');
    });

    it('lo que no se arregla escribiendo se queda hasta volver a intentarlo', async () => {
      const { result, rerender } = conValores();
      const guardar = async (): Promise<never> =>
        Promise.reject(errorApp('servidor', 'x.servidor'));
      await act(async () => void result.current.intentar(guardar, 'errores.guardar'));
      rerender({ valores: { titulo: 'Retiro' } });
      expect(result.current.error).toBe('x.servidor');
    });

    it('se llega a ver aunque guardar haya cambiado lo escrito', async () => {
      const { result, rerender } = conValores();
      await act(async () => {
        void result.current.intentar(async () => {
          rerender({ valores: { titulo: 'Lo del otro teléfono' } });
          throw errorApp('validacion', 'x.falta');
        }, 'errores.guardar');
      });
      expect(result.current.error).toBe('x.falta');
    });
  });

  it('si falla se puede volver a intentar', async () => {
    const { result } = renderHook(() => useIntento());
    await act(async () => {
      await result.current.intentar(async () => Promise.reject(new Error('no')), 'x');
    });
    expect(result.current.enMarcha).toBe(false);
    await act(async () => {
      expect(await result.current.intentar(async () => undefined, 'x')).toBe(true);
    });
  });
});

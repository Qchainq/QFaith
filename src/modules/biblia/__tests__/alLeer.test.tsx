// Lo que se hace con un versículo mientras se lee: subrayarlo, guardarlo, copiarlo y
// escribir una nota.
import { act, screen, waitFor } from '@testing-library/react-native';
import * as AlmacenSeguro from 'expo-secure-store';
import { Share } from 'react-native';

import es from '@shared/i18n/locales/es.json';
import { crearRepositorioBorradores } from '@modules/borradores/repositories/repositorioBorradores';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { simularBotonAtras } from '@shared/testing/botonAtras';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { rebajar } from '@shared/theme/contraste';
import { coloresClaro } from '@shared/theme/tokens';

import {
  elegirIntensidad,
  PARTE_DEL_COLOR,
  useEstadoIntensidad,
  type Intensidad,
} from '../hooks/useIntensidadDeSubrayado';
import { claveDeNotaNueva, type EstiloSubrayado } from '../models/biblia';
import {
  boton,
  cuenta,
  elTexto,
  escribir,
  escrito,
  esperarBoton,
  laPestana,
  lasNotas,
  montar,
  pulsar,
  titulo,
  tocar,
  unaNota,
  unFavorito,
  unSubrayado,
  USUARIO,
} from './pestanaBiblia';
import { fuera, traduccion } from './servidorDeBiblias';

jest.mock('@shared/services/supabase/rest', () => jest.requireActual('./servidorDeBiblias'));
const mockCopiar = jest.fn(async (_texto: string) => undefined);
jest.mock('expo-clipboard', () => ({ setStringAsync: (texto: string) => mockCopiar(texto) }));

const { biblia, borradores, comun, errores, salida } = es;
const { marcas, guardar, nota, compartir } = biblia;
const { estilos } = marcas;
const quitar = (estilo: string) => marcas.quitarSubrayado.replace('{{estilo}}', estilo);

const EL_CAPITULO = { clave: 't1:RUT:3' };
const EN = 't1 RUT 3';
const abrir = async (versiculo?: number): Promise<void> => {
  montar(EL_CAPITULO);
  await elTexto(EN);
  if (versiculo !== undefined) await tocar(EN, versiculo);
};
const guardados = (tipo: 'highlights' | 'bookmarks' | 'notes') =>
  cuenta.sincronizacion.almacen.listar(`bible_${tipo}`);
const aMedias = () => cuenta.sincronizacion.almacen.listarBorradores();
const estiloDe = async (versiculo: number) =>
  Object.assign({}, ...[(await elTexto(EN, versiculo)).props.style].flat(9).filter(Boolean));
/** De qué color se ve, sobre el blanco de la hoja. */
const tinte = (estilo: EstiloSubrayado, intensidad: Intensidad = 'suave'): string =>
  rebajar(
    coloresClaro.subrayados[estilo],
    PARTE_DEL_COLOR.claro[intensidad],
    coloresClaro.fondoElevado,
  );
const seRompe = () =>
  jest
    .spyOn(cuenta.sincronizacion.motor, 'registrarCambioLocal')
    .mockRejectedValueOnce(new Error('disco lleno'));
const todoAccesible = () => {
  for (const malos of [sinNombre, sinRol, demasiadoPequenos]) {
    expect(malos(interactivosDe(screen.UNSAFE_root))).toEqual([]);
  }
};

const INTENSIDAD = 'qfaith.subrayado_intensidad';
/** Como al abrir la aplicación: aún no se ha leído lo que se eligió. */
const alAbrirse = () => useEstadoIntensidad.setState({ intensidad: 'suave', sabida: false });

beforeEach(async () => {
  mockCopiar.mockClear();
  await AlmacenSeguro.deleteItemAsync(INTENSIDAD);
  alAbrirse();
});

describe('cuánto se nota el color', () => {
  const { intensidad } = marcas;
  const puesta = (nombre: string): boolean =>
    screen.getByRole('radio', { name: nombre }).props.accessibilityState.checked === true;

  it('de entrada es suave; se elige otra ahí mismo, y cambia todo lo ya subrayado', async () => {
    await unSubrayado(4);
    await abrir(5);
    await pulsar(estilos.verde);
    await esperarBoton(quitar(estilos.verde));
    expect(puesta(intensidad.suave)).toBe(true);
    expect(await estiloDe(5)).toMatchObject({ backgroundColor: tinte('verde') });

    await pulsar(intensidad.fuerte, 'radio');
    expect(puesta(intensidad.fuerte)).toBe(true);
    expect(await estiloDe(5)).toMatchObject({ backgroundColor: coloresClaro.subrayados.verde });
    expect(await estiloDe(4)).toMatchObject({ backgroundColor: coloresClaro.subrayados.amarillo });

    await pulsar(intensidad.media, 'radio');
    expect(await estiloDe(5)).toMatchObject({ backgroundColor: tinte('verde', 'media') });
    // Es cómo se pinta: lo guardado ni cambia ni se vuelve a enviar.
    expect(await guardados('highlights')).toHaveLength(2);
    todoAccesible();
  });

  it('se recuerda para la próxima vez', async () => {
    elegirIntensidad('fuerte');
    alAbrirse();
    await unSubrayado(5, { estilo: 'azul' });
    await abrir();
    await waitFor(async () =>
      expect(await estiloDe(5)).toMatchObject({ backgroundColor: coloresClaro.subrayados.azul }),
    );
  });

  it('lo que se elige mientras se estaba leyendo lo guardado es lo que vale', async () => {
    let contestar = (_valor: string): void => undefined;
    jest
      .mocked(AlmacenSeguro.getItemAsync)
      .mockImplementationOnce(() => new Promise((listo) => (contestar = listo)));
    await unSubrayado(5);
    await abrir();
    act(() => elegirIntensidad('media'));
    await act(async () => contestar('fuerte'));
    expect(await estiloDe(5)).toMatchObject({ backgroundColor: tinte('amarillo', 'media') });
  });

  it.each([
    ['no se entiende', () => AlmacenSeguro.setItemAsync(INTENSIDAD, 'chillona')],
    [
      'no se puede leer',
      async () =>
        void jest.mocked(AlmacenSeguro.getItemAsync).mockRejectedValueOnce(new Error('cerrado')),
    ],
  ])('si lo guardado %s, suave', async (_caso, preparar) => {
    await unSubrayado(5);
    await preparar();
    await abrir();
    await waitFor(() => expect(useEstadoIntensidad.getState().sabida).toBe(true));
    expect(await estiloDe(5)).toMatchObject({ backgroundColor: tinte('amarillo') });
  });

  it('si no se puede guardar, vale mientras la aplicación siga abierta', async () => {
    jest.mocked(AlmacenSeguro.setItemAsync).mockRejectedValueOnce(new Error('sin sitio'));
    await unSubrayado(5);
    await abrir(5);
    await pulsar(intensidad.fuerte, 'radio');
    expect(await estiloDe(5)).toMatchObject({
      backgroundColor: coloresClaro.subrayados.amarillo,
    });
  });
});

describe('subrayar', () => {
  it('se elige el color, se ve en el texto y la hoja sigue abierta para lo demás', async () => {
    await abrir(5);
    expect(await titulo('Rut 3:5')).toBeTruthy();
    todoAccesible();
    expect(await estiloDe(5)).not.toHaveProperty('backgroundColor');

    await pulsar(estilos.verde);
    expect(await esperarBoton(quitar(estilos.verde))).toBeTruthy();
    expect(await estiloDe(5)).toMatchObject({ backgroundColor: tinte('verde') });
    expect(await estiloDe(4)).not.toHaveProperty('backgroundColor');
    expect(boton(guardar.poner)).toBeTruthy();

    await pulsar(comun.cerrar);
    await esperarQueSeVaya(() => boton(quitar(estilos.verde)));
    expect(await estiloDe(5)).toHaveProperty('backgroundColor');
  });

  it('otro color es cambiar de color, no pintar dos veces', async () => {
    await abrir(5);
    await pulsar(estilos.verde);
    await esperarBoton(quitar(estilos.verde));
    await pulsar(estilos.azul);
    await esperarBoton(quitar(estilos.azul));
    expect(boton(quitar(estilos.verde))).toBeNull();
    expect(await estiloDe(5)).toMatchObject({ backgroundColor: tinte('azul') });
    expect(await guardados('highlights')).toHaveLength(1);
  });

  it('la raya va aparte: sin teñir la página, o con un color', async () => {
    await abrir(5);
    await pulsar(estilos.subrayado);
    await esperarBoton(quitar(estilos.subrayado));
    await pulsar(comun.cerrar);
    await waitFor(async () =>
      expect(await estiloDe(5)).toMatchObject({ textDecorationLine: 'underline' }),
    );
    expect(await estiloDe(5)).not.toHaveProperty('backgroundColor');

    await tocar(EN, 5);
    await pulsar(estilos.verde);
    await esperarBoton(quitar(estilos.verde));
    expect(boton(quitar(estilos.subrayado))).toBeTruthy();
    expect(await guardados('highlights')).toHaveLength(2);
  });

  it('un color que coge más versículos se queda como está, y el último es el que se ve', async () => {
    await unSubrayado(4, { versiculoFin: 6 });
    await abrir(5);
    await pulsar(estilos.verde);
    await esperarBoton(quitar(estilos.verde));
    expect(await estiloDe(5)).toMatchObject({ backgroundColor: tinte('verde') });
    expect(await estiloDe(6)).toMatchObject({ backgroundColor: tinte('amarillo') });
  });

  it('se quita con el mismo toque', async () => {
    await unSubrayado(5);
    await abrir(5);
    await pulsar(quitar(estilos.amarillo));
    expect(await esperarBoton(estilos.amarillo)).toBeTruthy();
    expect(await estiloDe(5)).not.toHaveProperty('backgroundColor');
    expect(await guardados('highlights')).toEqual([]);
  });

  it('lo que se subrayó en otra traducción se ve en esta', async () => {
    await unSubrayado(5, { traduccionId: 't2', estilo: 'verde' });
    await abrir();
    await waitFor(async () =>
      expect(await estiloDe(5)).toMatchObject({ backgroundColor: tinte('verde') }),
    );
  });

  it('si no se guarda, se dice', async () => {
    await abrir(5);
    seRompe();
    await pulsar(estilos.verde);
    expect(await screen.findByText(errores.cambio)).toBeTruthy();
    expect(boton(quitar(estilos.verde))).toBeNull();
  });
});

describe('guardar un versículo', () => {
  const senal = () => screen.queryByLabelText(guardar.guardado, { exact: true });

  it('se ve en el margen, y se quita igual', async () => {
    await abrir(5);
    expect(senal()).toBeNull();
    await pulsar(guardar.poner);
    // Se queda abierto: es ahí donde se ve que se ha guardado.
    expect(await esperarBoton(guardar.quitar)).toBeTruthy();
    expect(senal()).toBeTruthy();
    expect(await guardados('bookmarks')).toHaveLength(1);

    await pulsar(guardar.quitar);
    expect(await esperarBoton(guardar.poner)).toBeTruthy();
    expect(senal()).toBeNull();
    expect(await guardados('bookmarks')).toEqual([]);
  });

  it('no es darlo por leído, ni al revés', async () => {
    await abrir();
    await pulsar(biblia.lectura.marcar);
    await esperarBoton(biblia.lectura.quitarLeido);
    expect(senal()).toBeNull();
    await tocar(EN, 5);
    await pulsar(guardar.poner);
    await esperarBoton(guardar.quitar);
    await pulsar(comun.cerrar);
    // Quitar lo uno no se lleva lo otro.
    await pulsar(biblia.lectura.quitarLeido);
    await esperarBoton(biblia.lectura.marcar);
    expect(senal()).toBeTruthy();
  });

  it('es de su capítulo, en cualquier traducción', async () => {
    await unFavorito(5, { traduccionId: 't2' });
    await unFavorito(6, { capitulo: 2 });
    await unFavorito(6, { libro: 'JHN' });
    await abrir(6);
    expect(await esperarBoton(guardar.poner)).toBeTruthy();
    await tocar(EN, 5);
    await pulsar(guardar.quitar);
    expect(await esperarBoton(guardar.poner)).toBeTruthy();
    expect(await guardados('bookmarks')).toHaveLength(2);
  });
});

describe('sacar un versículo de aquí', () => {
  const EL_MENSAJE = '«Texto t1 RUT 3 v5.»\nRut 3:5 (Traducción t1)';

  it('se copia con su cita y su traducción, y se dice que se ha copiado', async () => {
    await abrir(5);
    await pulsar(compartir.copiar);
    expect(await esperarBoton(compartir.copiado)).toBeTruthy();
    expect(mockCopiar.mock.calls).toEqual([[EL_MENSAJE]]);
    // Es de ese versículo: en otro aún no se ha copiado nada.
    await tocar(EN, 2);
    expect(await esperarBoton(compartir.copiar)).toBeTruthy();
    expect(boton(compartir.copiado)).toBeNull();
  });

  it('se comparte lo mismo, con el menú del teléfono', async () => {
    const compartido = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: Share.dismissedAction });
    await abrir(5);
    await pulsar(compartir.compartir);
    expect(compartido.mock.calls).toEqual([[{ message: EL_MENSAJE }]]);
    // Cerrar el menú sin elegir nada no es un fallo.
    expect(screen.queryByText(compartir.fallo)).toBeNull();
  });

  it('si no sale se dice, y no que se ha copiado', async () => {
    mockCopiar.mockRejectedValueOnce(new Error('no hay portapapeles'));
    await abrir(5);
    await pulsar(compartir.copiar);
    expect(await screen.findByText(compartir.fallo)).toBeTruthy();
    expect(boton(compartir.copiado)).toBeNull();
    await pulsar(compartir.copiar);
    expect(await esperarBoton(compartir.copiado)).toBeTruthy();
    expect(screen.queryByText(compartir.fallo)).toBeNull();
  });

  it('sin saber de qué traducción es, no se ofrece', async () => {
    // Llega el capítulo, pero no la lista que dice cómo se llama cada una.
    fuera.antes = (ruta) =>
      ruta.includes('bible_translations') && !ruta.includes('id=eq')
        ? new Promise(() => undefined)
        : Promise.resolve();
    montar({ clave: 't1:RUT:3' });
    await tocar('t1 RUT 3', 5);
    expect(await esperarBoton(guardar.poner)).toBeTruthy();
    expect(boton(compartir.copiar)).toBeNull();
    expect(boton(compartir.compartir)).toBeNull();
  });
});

describe('escribir una nota', () => {
  it('de un versículo: con su texto delante, y al guardarla se vuelve a él', async () => {
    await unSubrayado(5, { estilo: 'verde' });
    await abrir(5);
    await pulsar(nota.escribir);
    expect(await titulo(nota.titulo)).toBeTruthy();
    expect(await screen.findByText('Rut 3:5')).toBeTruthy();
    // El texto y lo subrayado llegan por separado.
    await waitFor(async () =>
      expect(await estiloDe(5)).toMatchObject({ backgroundColor: tinte('verde') }),
    );
    expect(screen.queryByText(`Texto ${EN} v4.`)).toBeNull();
    // Se viene de leerlo, y aún no hay nada que eliminar.
    expect(boton('Rut 3:5')).toBeNull();
    expect(boton(nota.eliminar)).toBeNull();
    todoAccesible();
    await escribir('Me recordó a mi hermano.');
    await pulsar(comun.guardar);

    expect(await screen.findByText('Me recordó a mi hermano.')).toBeTruthy();
    expect(await elTexto(EN)).toBeTruthy();
    expect(screen.getByLabelText(nota.conNota)).toBeTruthy();
    expect(await aMedias()).toEqual([]);
  });

  it('sale cifrada, y la Biblia no se guarda como si fuera suya', async () => {
    await abrir(5);
    await pulsar(nota.escribir);
    await escribir('Me recordó a mi hermano.');
    await pulsar(comun.guardar);
    await screen.findByText('Me recordó a mi hermano.');
    await cuenta.sincronizacion.motor.sincronizar();
    const crudo = JSON.stringify(cuenta.servidor.filas());
    expect(cuenta.servidor.filas()).toHaveLength(1);
    expect(crudo).not.toContain('hermano');
    expect(crudo).not.toContain('Texto t1');
    // La referencia sí viaja: es lo que sitúa la nota en su pasaje.
    expect(crudo).toContain('RUT');
  });

  it('la del capítulo entero no es la de ninguno, y volver a pedirla la abre', async () => {
    await abrir();
    await pulsar(nota.delCapitulo);
    expect(await screen.findByText('Rut 3')).toBeTruthy();
    await escribir('Todo el capítulo');
    await pulsar(comun.guardar);
    await screen.findByText('Todo el capítulo');
    expect(screen.queryByLabelText(nota.conNota)).toBeNull();

    await pulsar(nota.delCapitulo);
    expect(await escrito()).toBe('Todo el capítulo');
    await escribir('Todo el capítulo, despacio');
    await pulsar(comun.guardar);
    expect(await screen.findByText('Todo el capítulo, despacio')).toBeTruthy();
    expect(await guardados('notes')).toHaveLength(1);
  });

  it('la de un versículo que ya tiene se abre, aunque coja más', async () => {
    await unaNota('De dos seguidos', { versiculoInicio: 4, versiculoFin: 5 });
    await abrir(5);
    await pulsar(nota.abrir);
    expect(await escrito()).toBe('De dos seguidos');
    expect(screen.getByText('Rut 3:4-5')).toBeTruthy();
    expect(await elTexto(EN, 4)).toBeTruthy();
  });

  it('las del capítulo se ven debajo, con su cita, y se abren', async () => {
    await unaNota('Volver a leerlo', { versiculoInicio: 4 });
    await unaNota('De otro', { capitulo: 2 });
    await abrir();
    await pulsar('Rut 3:4. Volver a leerlo');
    expect(await escrito()).toBe('Volver a leerlo');
    expect(screen.queryByText('De otro')).toBeNull();
    await pulsar(nota.eliminar);
    await elTexto(EN);
    await esperarQueSeVaya(() => screen.queryByText('Volver a leerlo'));
    expect(await lasNotas().situadas()).toMatchObject([{ capitulo: 2 }]);
  });

  it('en blanco no se guarda', async () => {
    await abrir(5);
    await pulsar(nota.escribir);
    await escribir('  ');
    await pulsar(comun.guardar);
    expect(await screen.findByText(biblia.errores.notaVacia)).toBeTruthy();
    // Y unos espacios no son nada que perder.
    await pulsar(comun.cerrar);
    expect(await elTexto(EN)).toBeTruthy();
    expect(await guardados('notes')).toEqual([]);
  });

  it('sin red se escribe igual', async () => {
    fuera.hayRed = false;
    montar(EL_CAPITULO);
    await screen.findByText(biblia.sinConexion);
    await pulsar(nota.delCapitulo);
    await escribir('Sin conexión');
    await pulsar(comun.guardar);
    expect(await screen.findByText('Sin conexión')).toBeTruthy();
    const [guardada] = await guardados('notes');
    expect(guardada?.metadatos).toMatchObject({
      book_code: 'RUT',
      chapter_number: 3,
      translation_id: 't1',
    });
  });
});

describe('una nota a medias', () => {
  const NUEVA = claveDeNotaNueva({ traduccionId: 't1', libro: 'RUT', capitulo: 3 }, 5);
  /** El sistema cierra la aplicación con algo escrito y sin guardar. */
  const dejar = async (): Promise<void> => {
    await abrir(5);
    await pulsar(nota.escribir);
    await escribir('Por mi hermano');
    screen.unmount();
    await waitFor(async () => expect(await aMedias()).toHaveLength(1));
  };

  it('va cifrada, y Inicio sabe que la hay sin abrirla', async () => {
    await dejar();
    expect(JSON.stringify(await aMedias())).not.toContain('hermano');
    const pendientes = await crearRepositorioBorradores({
      almacen: cuenta.sincronizacion.almacen,
      usuarioId: USUARIO,
      claveDeDominio,
      claveHash: () => clavesDerivadas().claveHash,
    }).listar();
    expect(pendientes).toMatchObject([{ tipo: 'bible_notes', clave: NUEVA }]);
  });

  it('vuelve al abrirla en su versículo, y no en otro', async () => {
    await dejar();
    await abrir(6);
    await pulsar(nota.escribir);
    expect(await escrito()).toBe('');
    await pulsar(comun.cerrar);
    await tocar(EN, 5);
    await pulsar(nota.escribir);
    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
    expect(await escrito()).toBe('Por mi hermano');
  });

  it('desde Inicio se va derecho a ella, también sin conexión, y de ahí a su capítulo', async () => {
    await dejar();
    fuera.hayRed = false;
    montar({ clave: NUEVA, escribir: true });
    expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
    expect(await escrito()).toBe('Por mi hermano');
    expect(screen.getByText('Rut 3:5')).toBeTruthy();
    await pulsar(comun.guardar);
    expect(await screen.findByText('Por mi hermano')).toBeTruthy();
    await waitFor(async () => expect(await aMedias()).toEqual([]));
    const [guardada] = await guardados('notes');
    expect(guardada?.metadatos).toMatchObject({ chapter_number: 3, translation_id: 't1' });
  });

  it('salir pregunta antes: seguir la deja como estaba, y salir la suelta', async () => {
    await abrir(5);
    await pulsar(nota.escribir);
    await escribir('Sin terminar');
    await pulsar(comun.cerrar);
    expect(await screen.findByText(salida.titulo)).toBeTruthy();
    await pulsar(salida.seguir);
    expect(await escrito()).toBe('Sin terminar');
    await pulsar(comun.cerrar);
    await pulsar(salida.salir);
    await elTexto(EN);
    await waitFor(async () => expect(await aMedias()).toEqual([]));
    await pulsar(nota.delCapitulo);
    expect(await escrito()).toBe('');
  });

  it('si no se pudo guardar se dice, y la copia se queda', async () => {
    await dejar();
    montar({ clave: NUEVA, escribir: true });
    await screen.findByText(borradores.recuperado);
    seRompe();
    await pulsar(comun.guardar);
    expect(await screen.findByText(errores.guardar)).toBeTruthy();
    expect(await escrito()).toBe('Por mi hermano');
    expect(await aMedias()).toHaveLength(1);
  });

  it('una nueva que se pide con otra delante no se lleva la que se escribe', async () => {
    const { rerender } = montar(EL_CAPITULO);
    await elTexto(EN);
    await pulsar(nota.delCapitulo);
    await escribir('Esta');
    rerender(laPestana({ clave: NUEVA, escribir: true }));
    await act(async () => new Promise((listo) => setTimeout(listo, 30)));
    expect(await escrito()).toBe('Esta');
    expect(screen.getByText('Rut 3')).toBeTruthy();
  });
});

it('lo que no se pudo leer se dice encima del texto, y se puede volver a pedir', async () => {
  await unaNota('Volver a leerlo');
  const { almacen } = cuenta.sincronizacion;
  const listar = almacen.listar.bind(almacen);
  const roto = jest.spyOn(almacen, 'listar').mockImplementation(async (tipo, opciones) => {
    if (tipo === 'bible_notes') throw new Error('disco roto');
    return listar(tipo, opciones);
  });
  await abrir();
  expect(await screen.findByText(errores.cargar)).toBeTruthy();
  roto.mockRestore();
  await pulsar(comun.reintentar);
  expect(await screen.findByText('Volver a leerlo')).toBeTruthy();
});

it('la misma nota se ve leyendo en otra traducción', async () => {
  fuera.traducciones = [traduccion('t1'), traduccion('t2')];
  await unaNota('Volver a leerlo', { traduccionId: 't2' });
  await abrir();
  expect(await screen.findByText('Volver a leerlo')).toBeTruthy();
  expect(await lasNotas().situadas()).toMatchObject([{ traduccionId: 't2' }]);
});

it('el botón atrás del teléfono cierra lo que se ha abierto encima, y luego el capítulo', async () => {
  fuera.traducciones = [traduccion('t1'), traduccion('t2')];
  const atras = simularBotonAtras();
  await abrir(5);
  await pulsar(biblia.comparar.enOtras);
  expect(await elTexto('t2 RUT 3', 5)).toBeTruthy();
  await atras.pulsar();
  expect(await esperarBoton(guardar.poner)).toBeTruthy();
  await atras.pulsar();
  await esperarQueSeVaya(() => boton(guardar.poner));
  expect(await elTexto(EN)).toBeTruthy();
  await atras.pulsar();
  expect(await titulo('Rut')).toBeTruthy();
});

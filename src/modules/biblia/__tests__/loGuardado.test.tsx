// «Lo que guardas»: favoritos, subrayados y notas de toda la Biblia, juntos.
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import es from '@shared/i18n/locales/es.json';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { bajarHasta, seAbrePor } from '@shared/testing/desplazamiento';
import { renderizar } from '@shared/testing/renderizar';
import { rebajar } from '@shared/theme/contraste';
import { coloresClaro } from '@shared/theme/tokens';

import { PARTE_DEL_COLOR } from '../hooks/useIntensidadDeSubrayado';

import {
  abrirLibro,
  alBuscar,
  boton,
  cuenta,
  elTexto,
  enLaPortada,
  escribir,
  escrito,
  esperarBoton,
  laPestana,
  lasNotas,
  leido,
  montar,
  noSeLee,
  pulsar,
  siguiente,
  titulo,
  tocar,
  unaNota,
  unFavorito,
  unSubrayado,
} from './pestanaBiblia';
import { fuera, pedidos, traduccion } from './servidorDeBiblias';

jest.mock('@shared/services/supabase/rest', () => jest.requireActual('./servidorDeBiblias'));

const { biblia, borradores, comun, errores, salida } = es;
const { guardado, guardar, nota, marcas } = biblia;
/** «Lo que guardas», en la portada, dice cuántos pasajes hay. */
const esperarCuantos = (numero: number) =>
  waitFor(() =>
    expect(boton(guardado.titulo)?.props.accessibilityValue).toEqual({
      text: (numero === 1 ? guardado.pasajes_one : guardado.pasajes_other).replace(
        '{{count}}',
        String(numero),
      ),
    }),
  );
const abrirLoGuardado = async (numero: number): Promise<void> => {
  await esperarCuantos(numero);
  await pulsar(guardado.titulo);
};
const favorito = (cita: string) => `${cita}. ${guardar.guardado}`;
const quitarElVerde = marcas.quitarSubrayado.replace('{{estilo}}', marcas.estilos.verde);

const abrirla = async (numero: number): Promise<void> => {
  montar();
  await abrirLoGuardado(numero);
  await titulo(guardado.titulo);
};
/** Las citas de lo que hay a la vista, por orden. */
const citas = () =>
  screen
    .getAllByRole('button')
    .map(({ props }) => String(props.accessibilityLabel))
    .filter((nombre) => /^(Rut|Juan) \d/.test(nombre));
const suave = (estilo: 'verde'): string =>
  rebajar(coloresClaro.subrayados[estilo], PARTE_DEL_COLOR.claro.suave, coloresClaro.fondoElevado);
const filtrar = (cual: keyof typeof guardado.filtros) => pulsar(guardado.filtros[cual], 'tab');
const lista = () => screen.getByTestId('lista-guardado');

it('sin nada guardado no se ofrece, y dar un capítulo por leído no es guardarlo', async () => {
  await leido();
  montar();
  await esperarBoton(new RegExp(biblia.seguirLeyendo));
  expect(boton(guardado.titulo)).toBeNull();
});

it('todo junto, lo último primero, cada cosa con lo que tiene', async () => {
  await unSubrayado(5, { estilo: 'verde' });
  await unFavorito(2, { libro: 'JHN', capitulo: 1 });
  await unaNota('Todo el capítulo', { capitulo: 2 });
  await abrirla(3);

  expect(await elTexto('t1 JHN 1', 2)).toBeTruthy();
  expect(citas()).toEqual(['Rut 2', favorito('Juan 1:2'), 'Rut 3:5']);
  const texto = await elTexto('t1 RUT 3', 5);
  expect(JSON.stringify(texto.props.style)).toContain(suave('verde'));
  expect(noSeLee('t1 RUT 3', 4)).toBe(true);
  expect(await screen.findByText('Todo el capítulo')).toBeTruthy();
  // De un capítulo entero no se trae el texto, y con una sola traducción no se nombra.
  expect([...pedidos].sort()).toEqual(['t1 JHN 1', 't1 RUT 3']);
  expect(screen.queryByText('Traducción t1')).toBeNull();
  for (const malos of [sinNombre, sinRol, demasiadoPequenos]) {
    expect(malos(interactivosDe(screen.UNSAFE_root))).toEqual([]);
  }
});

it('cada filtro enseña lo suyo; sin nada, invita', async () => {
  await unSubrayado(5);
  await unFavorito(8);
  await abrirla(2);
  await filtrar('favoritos');
  await esperarBoton(favorito('Rut 3:8'));
  expect(citas()).toEqual([favorito('Rut 3:8')]);
  await filtrar('subrayados');
  await esperarBoton('Rut 3:5');
  expect(citas()).toEqual(['Rut 3:5']);
  await filtrar('notas');
  expect(await screen.findByText(guardado.vacio.notas)).toBeTruthy();
  // Al volver a entrar está como se dejó.
  await pulsar(comun.volver);
  await abrirLoGuardado(2);
  expect(await screen.findByText(guardado.vacio.notas)).toBeTruthy();
});

it('varios seguidos son un pasaje: se ve el principio, y cuántos faltan', async () => {
  for (const versiculo of [7, 1, 2, 3, 4, 5, 6]) await unSubrayado(versiculo);
  await unSubrayado(9);
  await abrirla(2);
  expect(await elTexto('t1 RUT 3', 5)).toBeTruthy();
  expect(citas()).toEqual(['Rut 3:9', 'Rut 3:1-7']);
  expect(screen.getByText(guardado.otrosVersiculos_other.replace('{{count}}', '2'))).toBeTruthy();
  expect(noSeLee('t1 RUT 3', 6)).toBe(true);
});

it('se abre por su versículo, y volver lleva aquí aunque se siga leyendo', async () => {
  await unSubrayado(5, { estilo: 'verde' });
  await unSubrayado(1, { libro: 'JHN' });
  await abrirla(2);
  await esperarBoton('Rut 3:5');
  bajarHasta(400);
  await pulsar('Rut 3:5');
  expect(await elTexto('t1 RUT 3', 4)).toBeTruthy();
  await pulsar(siguiente('Rut 4'));
  await elTexto('t1 RUT 4');
  await pulsar(comun.volver);
  await titulo(guardado.titulo);
  await esperarBoton('Rut 3:5');
  expect(seAbrePor()).toBe(400);
  await pulsar(comun.volver);
  // Y leyendo por otro camino, se vuelve por ese camino.
  await abrirLibro('Rut');
  await pulsar(biblia.capitulos.uno.replace('{{numero}}', '2'));
  await elTexto('t1 RUT 2');
  await pulsar(comun.volver);
  expect(await titulo('Rut')).toBeTruthy();
});

it('al quitar lo último, lo dice y deja de ofrecerse', async () => {
  await unSubrayado(5, { estilo: 'verde' });
  await abrirla(1);
  await pulsar('Rut 3:5');
  await tocar('t1 RUT 3', 5);
  await pulsar(quitarElVerde);
  await esperarBoton(marcas.estilos.verde);
  await pulsar(comun.volver);
  expect(await screen.findByText(guardado.vacio.todo)).toBeTruthy();
  await pulsar(comun.volver);
  await enLaPortada();
  await esperarQueSeVaya(() => boton(guardado.titulo));
});

it('sin red sigue ahí, y al volver la red llega el texto', async () => {
  await unSubrayado(5);
  await unaNota('Volver a leerlo', { versiculoInicio: 9 });
  fuera.hayRed = false;
  await abrirla(2);
  expect(await screen.findByText(guardado.sinTexto)).toBeTruthy();
  expect(citas()).toEqual(['Rut 3:9', 'Rut 3:5']);
  expect(await screen.findByText('Volver a leerlo')).toBeTruthy();
  fuera.hayRed = true;
  await pulsar(comun.reintentar);
  expect(await elTexto('t1 RUT 3', 5)).toBeTruthy();
  expect(screen.queryByText(guardado.sinTexto)).toBeNull();
});

it('si no se puede leer, no se dice que no hay nada', async () => {
  await unSubrayado(5);
  const { almacen } = cuenta.sincronizacion;
  montar();
  await esperarCuantos(1);
  const listar = almacen.listar.bind(almacen);
  const roto = jest.spyOn(almacen, 'listar').mockImplementation(async (tipo, opciones) => {
    if (tipo === 'bible_highlights') throw new Error('disco roto');
    return listar(tipo, opciones);
  });
  screen.unmount();
  montar();
  expect(await screen.findByText(errores.cargar)).toBeTruthy();
  roto.mockRestore();
  await pulsar(comun.reintentar);
  await esperarCuantos(1);
});

it('con varias traducciones dice de cuál es cada uno, y abre la suya', async () => {
  fuera.traducciones = [traduccion('t1'), traduccion('t2')];
  await unSubrayado(5);
  await unSubrayado(2, { traduccionId: 't2', libro: 'JHN', capitulo: 1 });
  await abrirla(2);
  expect(await screen.findByText('Traducción t1')).toBeTruthy();
  expect(screen.getByText('Traducción t2')).toBeTruthy();
  await pulsar('Juan 1:2');
  expect(await elTexto('t2 JHN 1')).toBeTruthy();
});

it('si su traducción ya no se publica, se lee en la que haya', async () => {
  await unSubrayado(5, { traduccionId: 'retirada' });
  await abrirla(1);
  expect(await elTexto('t1 RUT 3', 5)).toBeTruthy();
  await pulsar('Rut 3:5');
  expect(await screen.findByText('Traducción t1 · Editorial t1')).toBeTruthy();
});

it('lo más antiguo llega al bajar', async () => {
  for (let i = 0; i < 14; i += 1)
    await unFavorito(1 + 2 * (i % 7), { capitulo: 1 + Math.floor(i / 7) });
  await abrirla(14);
  await esperarBoton(favorito('Rut 2:13'));
  expect(lista().props.data).toHaveLength(12);
  fireEvent(lista(), 'endReached');
  await waitFor(() => expect(lista().props.data).toHaveLength(14));
});

it('se puede buscar sin salir de aquí', async () => {
  alBuscar.mockClear();
  await unSubrayado(5);
  await abrirla(1);
  await pulsar(biblia.buscar);
  expect(alBuscar).toHaveBeenCalledTimes(1);
});

describe('las notas', () => {
  it('se abre, se cambia y sigue siendo la misma', async () => {
    const { id } = await unaNota('Volver a leerlo');
    await abrirla(1);
    await pulsar('Volver a leerlo');
    expect(await titulo(nota.titulo)).toBeTruthy();
    expect(await escrito()).toBe('Volver a leerlo');
    await escribir('Volver a leerlo despacio');
    await pulsar(comun.guardar);
    expect(await titulo(guardado.titulo)).toBeTruthy();
    expect(await screen.findByText('Volver a leerlo despacio')).toBeTruthy();
    const registros = await cuenta.sincronizacion.almacen.listar('bible_notes');
    expect(registros).toMatchObject([
      { id, metadatos: { book_code: 'RUT', chapter_number: 3, translation_id: 't1' } },
    ]);
    expect(JSON.stringify(registros)).not.toContain('despacio');
    expect(await cuenta.sincronizacion.almacen.listarBorradores()).toEqual([]);
  });

  it('de la nota al pasaje, y el camino entero de vuelta', async () => {
    fuera.traducciones = [traduccion('t1'), traduccion('t2')];
    await unaNota('Volver a leerlo', { versiculoInicio: 4, traduccionId: 't2' });
    await abrirla(1);
    await pulsar('Volver a leerlo');
    await elTexto('t2 RUT 3', 4);
    await pulsar('Rut 3:4');
    // En la traducción en que se escribió.
    expect(await elTexto('t2 RUT 3', 1)).toBeTruthy();
    await pulsar(comun.volver);
    expect(await escrito()).toBe('Volver a leerlo');
    await pulsar(comun.cerrar);
    expect(await titulo(guardado.titulo)).toBeTruthy();
    await pulsar(comun.volver);
    expect(await enLaPortada()).toBeTruthy();
  });

  it('con un cambio a medias se pregunta antes de ir a leerlo', async () => {
    await unaNota('Volver a leerlo');
    await abrirla(1);
    await pulsar('Volver a leerlo');
    await escribir('Volver a leerlo despacio');
    await pulsar('Rut 3');
    expect(await screen.findByText(salida.titulo)).toBeTruthy();
    await pulsar(salida.seguir);
    expect(await escrito()).toBe('Volver a leerlo despacio');
  });

  it('sin ninguna traducción se lee la nota, pero no se ofrece ir al pasaje', async () => {
    fuera.traducciones = [];
    await unaNota('Volver a leerlo');
    await abrirla(1);
    await pulsar('Volver a leerlo');
    expect(await escrito()).toBe('Volver a leerlo');
    expect(boton('Rut 3')).toBeNull();
  });

  it('eliminada va a la papelera y sale de la lista', async () => {
    const { id } = await unaNota('Volver a leerlo');
    await abrirla(1);
    await pulsar('Volver a leerlo');
    await pulsar(nota.eliminar);
    expect(await screen.findByText(guardado.vacio.todo)).toBeTruthy();
    const { almacen } = cuenta.sincronizacion;
    expect((await almacen.obtener('bible_notes', id))?.eliminadoEn).not.toBeNull();
  });

  it('si no se pudo eliminar, se dice y sigue ahí', async () => {
    await unaNota('Volver a leerlo');
    await abrirla(1);
    await pulsar('Volver a leerlo');
    await screen.findByLabelText(nota.campo);
    jest
      .spyOn(cuenta.sincronizacion.motor, 'registrarEliminacionLocal')
      .mockRejectedValueOnce(new Error('disco lleno'));
    await pulsar(nota.eliminar);
    expect(await screen.findByText(errores.eliminar)).toBeTruthy();
    expect(await escrito()).toBe('Volver a leerlo');
  });

  it('la que no se puede abrir se dice, en su pasaje', async () => {
    const { id } = await unaNota('Volver a leerlo');
    const { almacen } = cuenta.sincronizacion;
    const registro = (await almacen.obtener('bible_notes', id))!;
    await almacen.guardar({ ...registro, sobre: { ...registro.sobre, encryptedPayload: 'AAAA' } });
    await abrirla(1);
    expect(await screen.findByText(nota.ilegible)).toBeTruthy();
    expect(citas()).toEqual(['Rut 3']);
  });

  describe('que se quedó a medio cambiar', () => {
    const aMedias = () => cuenta.sincronizacion.almacen.listarBorradores();
    const dejar = async (): Promise<string> => {
      const { id } = await unaNota('Volver a leerlo');
      montar({ clave: id });
      await escribir('Volver a leerlo con calma');
      screen.unmount();
      await waitFor(async () => expect(await aMedias()).toHaveLength(1));
      return id;
    };

    it('se va derecho a ella, y al guardar no se duplica', async () => {
      const id = await dejar();
      montar({ clave: id });
      expect(await screen.findByText(borradores.recuperado)).toBeTruthy();
      expect(await escrito()).toBe('Volver a leerlo con calma');
      await pulsar(comun.guardar);
      expect(await titulo(guardado.titulo)).toBeTruthy();
      expect(await cuenta.sincronizacion.almacen.listar('bible_notes')).toMatchObject([{ id }]);
      await waitFor(async () => expect(await aMedias()).toEqual([]));
    });

    it('si se borró mientras tanto, se puede guardar como nueva, en su pasaje', async () => {
      const id = await dejar();
      await lasNotas().eliminar(id);
      montar({ clave: id });
      expect(await escrito()).toBe('Volver a leerlo con calma');
      expect(await screen.findByText('Rut 3')).toBeTruthy();
      // Ya no hay nada que eliminar.
      expect(boton(nota.eliminar)).toBeNull();
      await pulsar(comun.guardar);
      expect(await screen.findByText('Volver a leerlo con calma')).toBeTruthy();
      const [nueva, ...demas] = await cuenta.sincronizacion.almacen.listar('bible_notes');
      expect(demas).toEqual([]);
      expect(nueva?.id).not.toBe(id);
      expect(nueva?.metadatos).toMatchObject({ book_code: 'RUT', chapter_number: 3 });
    });

    it('si no está y no se escribió nada, se dice', async () => {
      const { id } = await unaNota('Volver a leerlo');
      await lasNotas().eliminar(id);
      montar({ clave: id });
      expect(await screen.findByText(nota.yaNoEsta)).toBeTruthy();
      await pulsar(comun.cerrar);
      expect(await screen.findByText(guardado.vacio.todo)).toBeTruthy();
    });

    it('si se cambió en otro teléfono, se avisa', async () => {
      const id = await dejar();
      await unaNota('Leído en familia', { id });
      montar({ clave: id });
      expect(await screen.findByText(borradores.cambiado)).toBeTruthy();
    });

    it('con otra a medias delante, la que se pide espera a que se guarde', async () => {
      const una = await unaNota('Una');
      const otra = await unaNota('Otra', { capitulo: 4 });
      const { rerender } = montar({ clave: una.id });
      await escribir('Una, con más');
      rerender(laPestana({ clave: otra.id }));
      await act(async () => new Promise((listo) => setTimeout(listo, 30)));
      expect(await escrito()).toBe('Una, con más');
      await pulsar(comun.guardar);
      expect(await screen.findByDisplayValue('Otra')).toBeTruthy();
    });
  });
});

describe('sin esperar a que caduque lo que ya se había leído', () => {
  // Como en la aplicación, que da por bueno durante un minuto lo que acaba de traer.
  let cliente: QueryClient;
  beforeEach(() => {
    cliente = new QueryClient({
      defaultOptions: {
        // Sin caducidad: su temporizador sobreviviría a la prueba si acaba a media lectura.
        queries: { staleTime: 60_000, gcTime: Infinity },
        mutations: { gcTime: 0 },
      },
    });
  });
  afterEach(() => {
    cleanup();
    cliente.clear();
  });
  const conCache = async (): Promise<void> => {
    renderizar(<QueryClientProvider client={cliente}>{laPestana()}</QueryClientProvider>);
    await abrirLoGuardado(1);
  };

  it('lo que se guarda al leer está al volver', async () => {
    await unFavorito(5);
    await conCache();
    await pulsar(favorito('Rut 3:5'));
    await tocar('t1 RUT 3', 6);
    await pulsar(guardar.poner);
    await esperarBoton(guardar.quitar);
    await pulsar(comun.volver);
    expect(await esperarBoton(favorito('Rut 3:5-6'))).toBeTruthy();
  });

  it('una nota cambiada o eliminada se ve así', async () => {
    await unaNota('Volver a leerlo');
    await conCache();
    await pulsar('Volver a leerlo');
    await escribir('Leído otra vez');
    await pulsar(comun.guardar);
    await pulsar('Leído otra vez');
    expect(await escrito()).toBe('Leído otra vez');
    await pulsar(nota.eliminar);
    expect(await screen.findByText(guardado.vacio.todo)).toBeTruthy();
  });
});

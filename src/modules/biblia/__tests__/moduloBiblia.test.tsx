// Encontrar un capítulo, leerlo y pasar al siguiente. Con el almacén, el cifrado y las
// pantallas de verdad; el texto es inventado.
import { act, screen, waitFor } from '@testing-library/react-native';
import { ScrollView } from 'react-native';

import es from '@shared/i18n/locales/es.json';
import type { PorSeguir } from '@shared/navigation/tipos';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { bajarHasta, colocar, seAbrePor } from '@shared/testing/desplazamiento';
import { fingirHoy } from '@shared/testing/fingirHoy';
import { espaciado } from '@shared/theme/tokens';

import { claveSinTraduccion } from '../models/biblia';
import {
  abrirLibro,
  anterior,
  boton,
  capitulo,
  capituloLeido,
  cuenta,
  elTexto,
  enLaPortada,
  escribir,
  esperarBoton,
  laPestana,
  lasLecturas,
  leido,
  montar,
  montarConRefresco,
  noSeLee,
  pulsar,
  siguiente,
  titulo,
  tocar,
  unaNota,
  unFavorito,
  vasPor,
  verLibros,
} from './pestanaBiblia';
import { fuera, pedidos, traduccion } from './servidorDeBiblias';

jest.mock('@shared/services/supabase/rest', () => jest.requireActual('./servidorDeBiblias'));

const { biblia, comun, errores, salida } = es;
const { lectura, traducciones, letra } = biblia;
const seguir = (cual: string) => `${biblia.seguirLeyendo}: ${cual}`;
const cambiarDe = (nombre: string) => traducciones.cambiar.replace('{{nombre}}', nombre);
const pestana = (name: string) => screen.queryByRole('tab', { name });
const todoAccesible = () => {
  for (const malos of [sinNombre, sinRol, demasiadoPequenos]) {
    expect(malos(interactivosDe(screen.UNSAFE_root))).toEqual([]);
  }
};
const unRato = (ms = 30) => act(async () => new Promise((listo) => setTimeout(listo, ms)));
const seRompe = () =>
  jest
    .spyOn(cuenta.sincronizacion.motor, 'registrarCambioLocal')
    .mockRejectedValueOnce(new Error('disco lleno'));

describe('encontrar un libro', () => {
  it('de la portada a los libros, por partes, y de ahí al capítulo y al texto', async () => {
    montar();
    await enLaPortada();
    // Los libros son el segundo paso: aquí solo cuántos trae de cada testamento.
    expect(boton('Rut')).toBeNull();
    const cuantos = async (cual: string) => (await esperarBoton(cual)).props.accessibilityValue;
    expect(await cuantos(biblia.antiguoTestamento)).toEqual({ text: '2 libros' });
    expect(await cuantos(biblia.nuevoTestamento)).toEqual({ text: '2 libros' });
    todoAccesible();

    await verLibros();
    expect(await titulo(biblia.elegirLibro)).toBeTruthy();
    await esperarBoton('Rut');
    expect(screen.getAllByText('1 libro')).toHaveLength(2);
    expect(screen.getByText(biblia.partes.historia)).toBeTruthy();
    expect(screen.getByText(biblia.partes.profetasMenores)).toBeTruthy();
    expect(boton('Juan')).toBeNull();
    todoAccesible();

    await pulsar('Rut');
    expect(await titulo('Rut')).toBeTruthy();
    expect(screen.getByText('4 capítulos.')).toBeTruthy();
    expect(await titulo(biblia.capitulos.elige)).toBeTruthy();
    expect(boton(capitulo(5))).toBeNull();
    todoAccesible();

    await pulsar(capitulo(2));
    expect(await elTexto('t1 RUT 2')).toBeTruthy();
    expect(screen.getByText('Traducción t1 · Editorial t1')).toBeTruthy();
    todoAccesible();
  });

  it('se vuelve de uno en uno, y cada vez a donde se estaba', async () => {
    montar();
    await abrirLibro('Rut');
    await pulsar(capitulo(2));
    await elTexto('t1 RUT 2');
    await pulsar(comun.volver);
    expect(await titulo('Rut')).toBeTruthy();
    await pulsar(comun.volver);
    expect(await esperarBoton('Rut')).toBeTruthy();
    expect(boton(biblia.buscar)).toBeNull();
    await pulsar(comun.volver);
    expect(await enLaPortada()).toBeTruthy();
    // En la portada no hay más atrás.
    expect(boton(comun.volver)).toBeNull();
  });

  it('se pasa de un testamento a otro sin volver, y al volver sigue puesto', async () => {
    montar();
    await verLibros();
    await pulsar(biblia.nuevoTestamento, 'tab');
    expect(boton('Rut')).toBeNull();
    await pulsar('Juan');
    await pulsar(comun.volver);
    expect(await esperarBoton('Juan')).toBeTruthy();
  });

  it('desde la portada se abre el que se toca', async () => {
    montar();
    await verLibros('nuevo');
    expect(await esperarBoton('Juan')).toBeTruthy();
    expect(pestana(biblia.nuevoTestamento)?.props.accessibilityState).toEqual({ selected: true });
  });

  it('una que solo trae uno no pregunta cuál', async () => {
    fuera.libros = fuera.libros.filter(({ testamento }) => testamento === 'nuevo');
    montar();
    await enLaPortada();
    expect(boton(biblia.antiguoTestamento)).toBeNull();
    await verLibros('nuevo');
    expect(await esperarBoton('Juan')).toBeTruthy();
    expect(pestana(biblia.nuevoTestamento)).toBeNull();
  });

  it('un libro de un solo capítulo se abre sin preguntar, y al volver tampoco', async () => {
    montar();
    await abrirLibro('Abdías');
    expect(await elTexto('t1 OBA 1')).toBeTruthy();
    expect(boton('Abdías 1')).toBeNull();
    await pulsar(comun.volver);
    expect(await esperarBoton('Rut')).toBeTruthy();
  });

  it('la portada, los libros y los capítulos están donde se dejaron', async () => {
    montar();
    await enLaPortada();
    bajarHasta(120);
    await verLibros();
    await esperarBoton('Rut');
    expect(seAbrePor()).toBe(0);
    bajarHasta(700);
    await pulsar('Rut');
    await esperarBoton(capitulo(1));
    expect(seAbrePor()).toBe(0);
    bajarHasta(300);
    await pulsar(capitulo(1));
    await elTexto('t1 RUT 1');
    await pulsar(comun.volver);
    await esperarBoton(capitulo(1));
    expect(seAbrePor()).toBe(300);
    await pulsar(comun.volver);
    await esperarBoton('Rut');
    expect(seAbrePor()).toBe(700);

    // En otro libro, el sitio de este no dice nada.
    await pulsar(biblia.nuevoTestamento, 'tab');
    await pulsar('Juan');
    await esperarBoton(capitulo(1));
    expect(seAbrePor()).toBe(0);
    await pulsar(comun.volver);
    await pulsar(comun.volver);
    await enLaPortada();
    expect(seAbrePor()).toBe(120);
  });

  it('quien leyendo ha pasado a otro libro vuelve a ese, y no al que tocó', async () => {
    montar();
    await abrirLibro('Rut');
    await pulsar(capitulo(4));
    await pulsar(siguiente('Abdías 1'));
    await pulsar(siguiente('Juan 1'));
    await elTexto('t1 JHN 1');
    await pulsar(comun.volver);
    expect(await titulo('Juan')).toBeTruthy();
    await pulsar(comun.volver);
    expect(await esperarBoton('Juan')).toBeTruthy();
    expect(pestana(biblia.nuevoTestamento)?.props.accessibilityState).toEqual({ selected: true });
  });

  it('un refresco sin red no se lleva ni los capítulos ni los libros', async () => {
    const releer = montarConRefresco();
    await abrirLibro('Rut');
    await esperarBoton(capitulo(1));
    fuera.hayRed = false;
    await releer();
    expect(boton(capitulo(2))).toBeTruthy();
    await pulsar(comun.volver);
    expect(await esperarBoton('Abdías')).toBeTruthy();
    expect(screen.queryByText(biblia.librosSinConexion)).toBeNull();
  });

  it('sin red lo dice con claridad, y se puede volver a pedir', async () => {
    fuera.hayRed = false;
    montar();
    expect(await screen.findByText(biblia.librosSinConexion)).toBeTruthy();
    // Sin saber qué libros hay, no propone ninguno.
    expect(boton(new RegExp(biblia.empezar.titulo))).toBeNull();
    fuera.hayRed = true;
    await pulsar(comun.reintentar);
    expect(await esperarBoton(biblia.antiguoTestamento)).toBeTruthy();
  });

  it('si no hay ninguna traducción, se dice', async () => {
    fuera.traducciones = [];
    montar();
    expect(await screen.findByText(biblia.sinTraducciones)).toBeTruthy();
  });
});

describe('pasar de capítulo', () => {
  const abrir = async (libro: string, numero: number): Promise<void> => {
    montar({ clave: `t1:${libro}:${numero}` });
    await elTexto(`t1 ${libro} ${numero}`);
    await waitFor(() => expect(screen.queryByText(/^(RUT|JHN) /)).toBeNull());
  };

  it('adelante y atrás, cada uno con su texto', async () => {
    await abrir('RUT', 1);
    await pulsar(siguiente('Rut 2'));
    expect(await elTexto('t1 RUT 2')).toBeTruthy();
    expect(noSeLee('t1 RUT 1')).toBe(true);
    await pulsar(anterior('Rut 1'));
    expect(await elTexto('t1 RUT 1')).toBeTruthy();
  });

  it('al acabar un libro sigue el siguiente, y al volver se entra por el final', async () => {
    await abrir('RUT', 4);
    await pulsar(siguiente('Abdías 1'));
    expect(await elTexto('t1 OBA 1')).toBeTruthy();
    await pulsar(siguiente('Juan 1'));
    expect(await elTexto('t1 JHN 1')).toBeTruthy();
    await pulsar(anterior('Abdías 1'));
    await pulsar(anterior('Rut 4'));
    expect(await elTexto('t1 RUT 4')).toBeTruthy();
  });

  it('en los extremos no ofrece ir a donde no hay nada', async () => {
    await abrir('RUT', 1);
    expect(boton(siguiente('Rut 2'))).toBeTruthy();
    expect(boton(new RegExp(biblia.capituloAnterior))).toBeNull();
    screen.unmount();
    await abrir('JUD', 1);
    expect(await esperarBoton(anterior('Juan 5'))).toBeTruthy();
    expect(boton(new RegExp(biblia.capituloSiguiente))).toBeNull();
  });

  it('por mucho que se pase, volver es un paso: a los capítulos de ese libro', async () => {
    await abrir('RUT', 4);
    await pulsar(siguiente('Abdías 1'));
    await pulsar(siguiente('Juan 1'));
    await elTexto('t1 JHN 1');
    await pulsar(comun.volver);
    expect(await titulo('Juan')).toBeTruthy();
    await pulsar(comun.volver);
    expect(await esperarBoton('Juan')).toBeTruthy();
  });

  it('su nombre abre los capítulos, y si no se elige otro se sigue leyendo', async () => {
    await abrir('RUT', 3);
    // Sigue siendo el título, y a quien no ve la pantalla le dice además que se toca.
    const suNombre = await titulo('Rut 3');
    expect(suNombre.props.accessibilityHint).toBe(lectura.verCapitulos);
    await pulsar('Rut 3', 'header');
    expect(await titulo('Rut')).toBeTruthy();
    await pulsar(comun.volver);
    expect(await elTexto('t1 RUT 3')).toBeTruthy();
    await pulsar('Rut 3', 'header');
    await pulsar(capitulo(1));
    expect(await elTexto('t1 RUT 1')).toBeTruthy();
  });

  it('el siguiente se abre por arriba, y a este se vuelve donde se estaba', async () => {
    await abrir('RUT', 3);
    bajarHasta(500);
    await pulsar(biblia.nota.delCapitulo);
    await screen.findByLabelText(biblia.nota.campo);
    await pulsar(comun.cerrar);
    await elTexto('t1 RUT 3');
    expect(seAbrePor()).toBe(500);
    bajarHasta(500);
    await pulsar(siguiente('Rut 4'));
    await elTexto('t1 RUT 4');
    expect(seAbrePor()).toBe(0);
  });

  it('lo que falló en un capítulo no se enseña en otro', async () => {
    const { rerender } = montar({ clave: 't1:RUT:1' });
    await elTexto('t1 RUT 1');
    seRompe();
    await pulsar(lectura.marcar);
    expect(await screen.findByText(errores.cambio)).toBeTruthy();
    await pulsar(siguiente('Rut 2'));
    await elTexto('t1 RUT 2');
    expect(screen.queryByText(errores.cambio)).toBeNull();

    // Tampoco llegando al otro desde Inicio.
    seRompe();
    await pulsar(lectura.marcar);
    expect(await screen.findByText(errores.cambio)).toBeTruthy();
    rerender(laPestana({ clave: 't1:RUT:4' }));
    await elTexto('t1 RUT 4');
    expect(screen.queryByText(errores.cambio)).toBeNull();
  });

  it('sin red se puede seguir pasando, y lo que se escribió ahí se ve', async () => {
    await unaNota('Volver a leerlo', { capitulo: 2 });
    await abrir('RUT', 1);
    fuera.hayRed = false;
    await pulsar(siguiente('Rut 2'));
    expect(await screen.findByText(biblia.sinConexion)).toBeTruthy();
    expect(await screen.findByText('Volver a leerlo')).toBeTruthy();
    // De lo que no se puede leer no se dice que se ha leído.
    expect(boton(lectura.marcar)).toBeNull();
    await pulsar(anterior('Rut 1'));
    expect(await elTexto('t1 RUT 1')).toBeTruthy();

    await pulsar(siguiente('Rut 2'));
    fuera.hayRed = true;
    await pulsar(comun.reintentar);
    expect(await elTexto('t1 RUT 2')).toBeTruthy();
  });

  it('si es el servidor el que no contesta, no se echa la culpa a la conexión', async () => {
    fuera.averiado = true;
    montar({ clave: 't1:RUT:2' });
    expect(await screen.findByText(errores.servidor)).toBeTruthy();
    expect(screen.queryByText(biblia.sinConexion)).toBeNull();
    await pulsar(comun.volver);
    expect(await screen.findByText(errores.servidor)).toBeTruthy();
    expect(screen.queryByText(biblia.librosSinConexion)).toBeNull();

    fuera.averiado = false;
    await pulsar(comun.reintentar);
    expect(await esperarBoton(biblia.antiguoTestamento)).toBeTruthy();
  });

  it('mientras no se sabe qué libros hay, no inventa a dónde ir', async () => {
    fuera.hayRed = false;
    montar({ clave: 't1:RUT:2' });
    expect(await screen.findByText(biblia.sinConexion)).toBeTruthy();
    expect(boton(new RegExp(biblia.capituloSiguiente))).toBeNull();
    expect(boton('Rut 2')).toBeNull();
    // Tampoco una lista de capítulos: volver lleva a la portada, y lo dice.
    await pulsar(comun.volver);
    expect(await screen.findByText(biblia.librosSinConexion)).toBeTruthy();
  });
});

describe('la segunda vez no se espera a la red', () => {
  const nuncaLlega = () => new Promise<void>(() => undefined);
  /** Se ha abierto alguna vez, con red, y se vuelve a abrir la aplicación. */
  const yaVista = async (): Promise<void> => {
    montar();
    await enLaPortada();
    await esperarBoton(biblia.antiguoTestamento);
    await waitFor(async () =>
      expect(await cuenta.sincronizacion.almacen.listarDescargas('bible_catalog')).toHaveLength(2),
    );
    screen.unmount();
  };

  it('la portada se abre con lo de la última vez, y se llega hasta los capítulos', async () => {
    await yaVista();
    fuera.antes = nuncaLlega;
    montar();
    expect(await esperarBoton(biblia.antiguoTestamento)).toBeTruthy();
    expect(boton(cambiarDe('Traducción t1'))).toBeTruthy();
    expect(screen.queryByText(biblia.cargandoLibros)).toBeNull();
    await abrirLibro('Rut');
    expect(await esperarBoton(capitulo(4))).toBeTruthy();
  });

  it('manda lo de hoy en cuanto llega', async () => {
    await yaVista();
    fuera.libros = fuera.libros.filter(({ testamento }) => testamento === 'nuevo');
    let llega: () => void = () => undefined;
    const llegada = new Promise<void>((yaEsta) => (llega = yaEsta));
    fuera.antes = () => llegada;
    montar();
    await esperarBoton(biblia.antiguoTestamento);
    await act(async () => llega());
    await esperarQueSeVaya(() => boton(biblia.antiguoTestamento));
    expect(boton(biblia.nuevoTestamento)).toBeTruthy();
  });

  it('si hoy no contesta se dice, y no se quita lo que ya se sabía', async () => {
    await yaVista();
    fuera.hayRed = false;
    montar();
    expect(await screen.findByText(biblia.soloLoDeAqui)).toBeTruthy();
    expect(screen.queryByText(biblia.librosSinConexion)).toBeNull();
    fuera.hayRed = true;
    await pulsar(comun.reintentar);
    await esperarQueSeVaya(() => screen.queryByText(biblia.soloLoDeAqui));
    expect(boton(biblia.antiguoTestamento)).toBeTruthy();
  });

  it('se apunta cifrado, y sin ello se espera como la primera vez', async () => {
    await yaVista();
    const apuntado = await cuenta.sincronizacion.almacen.listarDescargas('bible_catalog');
    expect(JSON.stringify(apuntado)).not.toMatch(/testamento|Traducción t1/);
    await cuenta.sincronizacion.almacen.quitarDescargas([{ tipo: 'bible_catalog' }]);
    fuera.antes = nuncaLlega;
    montar();
    expect(await screen.findByText(biblia.cargandoLibros)).toBeTruthy();
  });

  it('y la primera, lo suyo no espera', async () => {
    await leido({ capitulo: 2 });
    await unFavorito(4);
    fuera.antes = nuncaLlega;
    montar();
    expect(await screen.findByText(biblia.cargandoLibros)).toBeTruthy();
    expect(await esperarBoton(biblia.guardado.titulo)).toBeTruthy();
  });
});

describe('se abre por el versículo que se pide', () => {
  const verso = (cual: number): string => `Texto t1 RUT 3 v${cual}.`;
  const abrirPor = async (versiculo: number) => {
    montar({ clave: 't1:RUT:3', versiculo });
    await elTexto('t1 RUT 3');
    return jest
      .spyOn(screen.UNSAFE_getByType(ScrollView).instance as ScrollView, 'scrollTo')
      .mockImplementation(() => undefined);
  };

  it('baja hasta él, y una sola vez', async () => {
    const bajar = await abrirPor(8);
    // De otro versículo no dice nada, aunque se sepa dónde está.
    colocar(verso(2), 40, 100);
    expect(bajar).not.toHaveBeenCalled();
    colocar(verso(8), 900);
    // Un poco antes, para que se vea que hay más arriba.
    expect(bajar.mock.calls).toEqual([[{ y: 1000 - espaciado.xl, animated: false }]]);
    // Al pasar a otra letra se recoloca, y ya se está leyendo.
    colocar(verso(8), 1200);
    expect(bajar).toHaveBeenCalledTimes(1);
  });

  it('por el primero no pide subir por encima del principio', async () => {
    const bajar = await abrirPor(1);
    colocar(verso(1), 0, 0);
    expect(bajar.mock.calls).toEqual([[{ y: 0, animated: false }]]);
  });
});

describe('un pasaje enlazado desde otro sitio, sin decir en qué traducción', () => {
  const enlazado = (numero: number): PorSeguir => ({
    clave: claveSinTraduccion({ libro: 'RUT', capitulo: numero }),
    regresar: true,
  });

  it('se lee en la que se está usando', async () => {
    fuera.traducciones = [traduccion('t1'), traduccion('t2')];
    const { rerender } = montar();
    await pulsar(cambiarDe('Traducción t1'));
    await pulsar('Traducción t2', 'radio');
    await enLaPortada();
    rerender(laPestana(enlazado(1)));
    expect(await elTexto('t2 RUT 1')).toBeTruthy();
  });

  it('si aún no se sabe cuáles hay, espera', async () => {
    let llegan: () => void = () => undefined;
    const llegada = new Promise<void>((seguirYa) => (llegan = seguirYa));
    fuera.antes = async (ruta) => {
      if (ruta.includes('bible_translations')) await llegada;
    };
    montar(enlazado(1));
    await unRato();
    // Pedirlo sin saber en cuál no traería nada.
    expect(pedidos).toEqual([]);
    await act(async () => llegan());
    expect(await elTexto('t1 RUT 1')).toBeTruthy();
  });

  it('si no hay ninguna, se dice', async () => {
    fuera.traducciones = [];
    montar(enlazado(1));
    expect(await screen.findByText(biblia.sinTraducciones)).toBeTruthy();
  });

  it('si la que hay no lo trae, se dice en vez de dejar la página en blanco', async () => {
    montar(enlazado(9));
    expect(await screen.findByText(biblia.sinCapitulo)).toBeTruthy();
    // Ni se ofrece darlo por leído.
    expect(boton(lectura.marcar)).toBeNull();
  });

  it('al volver se vuelve a donde estaba el enlace', async () => {
    const alRegresar = jest.fn();
    const { rerender } = montar();
    await enLaPortada();
    rerender(laPestana(enlazado(2), { alRegresar }));
    await elTexto('t1 RUT 2');
    await pulsar(comun.volver);
    expect(alRegresar).toHaveBeenCalledTimes(1);
  });

  it('y la pestaña se queda como estaba, no con los capítulos de un libro que no se eligió', async () => {
    const { rerender } = montar();
    await enLaPortada();
    rerender(laPestana(enlazado(2)));
    await elTexto('t1 RUT 2');
    // Aunque se haya seguido leyendo: volver es un paso.
    await pulsar(siguiente('Rut 3'));
    await elTexto('t1 RUT 3');
    await pulsar(comun.volver);
    expect(await enLaPortada()).toBeTruthy();
  });

  it('si se estaba leyendo otra cosa, se sigue por donde se iba', async () => {
    const { rerender } = montar();
    await abrirLibro('Rut');
    await pulsar(capitulo(3));
    await elTexto('t1 RUT 3');
    bajarHasta(500);
    rerender(
      laPestana({ clave: claveSinTraduccion({ libro: 'JHN', capitulo: 1 }), regresar: true }),
    );
    await elTexto('t1 JHN 1');
    expect(seAbrePor()).toBe(0);
    // Otra petición encima no hace olvidar lo que se leía.
    rerender(laPestana(enlazado(3)));
    await elTexto('t1 RUT 3');
    expect(seAbrePor()).toBe(0);
    await pulsar(comun.volver);
    await elTexto('t1 RUT 3');
    expect(seAbrePor()).toBe(500);
    await pulsar(comun.volver);
    expect(await titulo('Rut')).toBeTruthy();
  });

  it('una nota también deja la pestaña como estaba', async () => {
    const nota = await unaNota('Inventada para esta prueba.');
    const alRegresar = jest.fn();
    const { rerender } = montar();
    await enLaPortada();
    rerender(laPestana({ clave: nota.id, regresar: true }, { alRegresar }));
    await screen.findByLabelText(biblia.nota.campo);
    await pulsar(comun.cerrar);
    expect(await enLaPortada()).toBeTruthy();
    expect(alRegresar).toHaveBeenCalledTimes(1);
  });

  it('si desde él se elige otro capítulo, ya se está leyendo: no se vuelve', async () => {
    const alRegresar = jest.fn();
    const { rerender } = montar();
    await enLaPortada();
    rerender(laPestana(enlazado(2), { alRegresar }));
    await elTexto('t1 RUT 2');
    await pulsar('Rut 2', 'header');
    await pulsar(capitulo(4));
    await elTexto('t1 RUT 4');
    await pulsar(comun.volver);
    expect(await titulo('Rut')).toBeTruthy();
    expect(alRegresar).not.toHaveBeenCalled();
  });
});

describe('lo que ya se ha leído', () => {
  it('se marca y se quita; en los capítulos se ve, y en las últimas lecturas también', async () => {
    montar({ clave: 't1:RUT:2' });
    await elTexto('t1 RUT 2');
    await pulsar(lectura.marcar);
    expect(await esperarBoton(lectura.quitarLeido)).toBeTruthy();
    // Quien lo da por leído ya ha dicho que lo leyó.
    await waitFor(async () =>
      expect(await lasLecturas().listar()).toMatchObject([
        { traduccionId: 't1', libro: 'RUT', capitulo: 2, versiculos: 12 },
      ]),
    );
    await pulsar('Rut 2', 'header');
    expect(await esperarBoton(capituloLeido(2))).toBeTruthy();
    expect(boton(capitulo(3))).toBeTruthy();
    expect(screen.getByText(`4 capítulos. ${biblia.capitulos.leyenda}`)).toBeTruthy();

    await pulsar(capituloLeido(2));
    await pulsar(lectura.quitarLeido);
    expect(await esperarBoton(lectura.marcar)).toBeTruthy();
    expect(await cuenta.sincronizacion.almacen.listar('bible_bookmarks')).toEqual([]);
  });

  it('releerlo otro día se apunta con un toque, y no borra cuándo se leyó antes', async () => {
    const dias = async () =>
      (await cuenta.sincronizacion.almacen.listar('bible_bookmarks'))
        .map(({ creadoEn }) => creadoEn.slice(0, 10))
        .sort();
    fingirHoy('2026-03-10T15:00:00.000Z');
    await leido();
    fingirHoy('2026-08-15T15:00:00.000Z');
    montar({ clave: 't1:RUT:3' });
    await elTexto('t1 RUT 3');

    // Ni «Leído», como si fuera de hoy, ni por leer.
    expect(await esperarBoton(lectura.marcarOtraVez)).toBeTruthy();
    expect(boton(lectura.marcar)).toBeNull();
    await pulsar(lectura.marcarOtraVez);
    await esperarBoton(lectura.quitarLeido);
    expect(await dias()).toEqual(['2026-03-10', '2026-08-15']);

    // Un toque sin querer se deshace, y lo de marzo sigue.
    await pulsar(lectura.quitarLeido);
    await pulsar(lectura.quitarHoy);
    await esperarBoton(lectura.marcarOtraVez);
    expect(await dias()).toEqual(['2026-03-10']);

    await pulsar(lectura.marcarOtraVez);
    await pulsar(lectura.quitarLeido);
    await pulsar(lectura.quitarTodo);
    expect(await esperarBoton(lectura.marcar)).toBeTruthy();
    expect(await dias()).toEqual([]);
  });

  it('en los libros se ve cuánto se lleva de cada uno, y del que no, nada', async () => {
    await leido({ libro: 'RUT', capitulo: 1 });
    await leido({ libro: 'RUT', capitulo: 1, traduccionId: 't2' });
    await leido({ libro: 'RUT', capitulo: 3 });
    // De una traducción que lo numera distinto: no se puede llevar más de los que hay.
    await leido({ libro: 'RUT', capitulo: 9 });
    await leido({ libro: 'OBA', capitulo: 1 });
    montar();
    const loQueLleva = async (libro: string) => {
      const { props } = await esperarBoton(libro);
      return props.accessibilityValue?.text;
    };
    await verLibros('nuevo');
    // Lo que sigue a Abdías es de Juan: por ahí se va, y no lleva nada leído.
    expect(await loQueLleva(vasPor('Juan', 1))).toBeUndefined();
    expect(screen.getByText('Cap. 1')).toBeTruthy();
    expect(await loQueLleva('Judas')).toBeUndefined();
    await pulsar(biblia.antiguoTestamento, 'tab');
    expect(await loQueLleva('Rut')).toBe('2 de 4 capítulos leídos');
    expect(screen.getByText('2 de 4')).toBeTruthy();
    expect(await loQueLleva('Abdías')).toBe(biblia.lectura.leido);
  });

  it('vale en cualquier traducción, y se quita de todas', async () => {
    fuera.traducciones = [traduccion('t1'), traduccion('t2')];
    await leido();
    await leido({ traduccionId: 't2' });
    montar({ clave: 't2:RUT:3' });
    await elTexto('t2 RUT 3');
    await pulsar(lectura.quitarLeido);
    expect(await esperarBoton(lectura.marcar)).toBeTruthy();
    expect(await cuenta.sincronizacion.almacen.listar('bible_bookmarks')).toEqual([]);
  });
});

describe('seguir leyendo', () => {
  const seLeyo = (libro: string, numero: number, traduccionId = 't1') =>
    lasLecturas().anotar({ traduccionId, libro, capitulo: numero });

  const empezar = (cual: string) => `${biblia.empezar.titulo}: ${cual}`;

  it('la primera vez propone por dónde empezar, y dice por qué', async () => {
    montar();
    await enLaPortada();
    expect(boton(new RegExp(biblia.seguirLeyendo))).toBeNull();
    expect(screen.getByText(biblia.empezar.porque.laVidaDeJesus)).toBeTruthy();
    await pulsar(empezar('Juan 1'));
    expect(await elTexto('t1 JHN 1')).toBeTruthy();
    await pulsar(comun.volver);
    expect(await enLaPortada()).toBeTruthy();
  });

  it('por Marcos, si lo trae; y si no trae Evangelios, por el primero', async () => {
    const [rut] = fuera.libros;
    const marcos = { ...rut!, codigo: 'MRK', nombre: 'Marcos', testamento: 'nuevo' };
    fuera.libros = [...fuera.libros, marcos] as typeof fuera.libros;
    montar();
    expect(await esperarBoton(empezar('Marcos 1'))).toBeTruthy();
    expect(screen.getByText(biblia.empezar.porque.elMasCorto)).toBeTruthy();
    screen.unmount();
    fuera.libros = [rut!];
    montar();
    expect(await esperarBoton(empezar('Rut 1'))).toBeTruthy();
    expect(screen.getByText(biblia.empezar.porque.elPrimero)).toBeTruthy();
  });

  it('lleva a lo último que se abrió, y se vuelve a la portada', async () => {
    await seLeyo('JHN', 2);
    montar();
    expect(await screen.findByText('Capítulo 2 de 5')).toBeTruthy();
    await pulsar(seguir('Juan 2'));
    expect(await elTexto('t1 JHN 2')).toBeTruthy();
    await pulsar(comun.volver);
    expect(await enLaPortada()).toBeTruthy();
  });

  it('en los libros y en los capítulos se ve por dónde se va', async () => {
    await seLeyo('JHN', 2);
    montar();
    await verLibros('nuevo');
    expect(await screen.findByText('Cap. 2')).toBeTruthy();
    await pulsar(vasPor('Juan', 2));
    const actual = biblia.capitulos.actual.replace('{{numero}}', '2');
    expect((await esperarBoton(actual)).props.accessibilityState).toEqual({ selected: true });
    expect(boton(capitulo(1))?.props.accessibilityState).toEqual({ selected: false });
  });

  it('si lo último es de un libro que esta no trae, por lo último que sí', async () => {
    await seLeyo('JHN', 2);
    await seLeyo('GEN', 1);
    montar();
    expect(await esperarBoton(seguir('Juan 2'))).toBeTruthy();
  });

  it('si ya se dio por leído, al siguiente', async () => {
    await seLeyo('RUT', 4);
    await leido({ capitulo: 4 });
    montar();
    expect(await esperarBoton(seguir('Abdías 1'))).toBeTruthy();
  });

  it('en un teléfono nuevo, por lo que se dio por leído', async () => {
    await leido({ capitulo: 1 });
    await leido({ capitulo: 2 });
    montar();
    expect(await esperarBoton(seguir('Rut 3'))).toBeTruthy();
  });

  it('se sigue en la traducción en que se leía, no en la primera de la lista', async () => {
    fuera.traducciones = [traduccion('t1'), traduccion('t2')];
    await seLeyo('RUT', 2, 't2');
    montar();
    expect(await esperarBoton(cambiarDe('Traducción t2'))).toBeTruthy();
    await pulsar(seguir('Rut 2'));
    expect(await elTexto('t2 RUT 2')).toBeTruthy();
    expect(pedidos).toEqual(['t2 RUT 2']);
  });

  it('si no se pudo leer lo suyo, lo dice y lo demás sigue sirviendo', async () => {
    await leido({ capitulo: 1 });
    const { almacen } = cuenta.sincronizacion;
    const listar = almacen.listar.bind(almacen);
    const roto = jest.spyOn(almacen, 'listar').mockImplementation(async (tipo, opciones) => {
      if (tipo === 'bible_bookmarks') throw new Error('disco roto');
      return listar(tipo, opciones);
    });
    montar();
    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    expect(await esperarBoton(biblia.antiguoTestamento)).toBeTruthy();
    // Sin poder mirar lo leído, no dice que sea la primera vez.
    expect(boton(new RegExp(biblia.empezar.titulo))).toBeNull();
    roto.mockRestore();
    await pulsar(comun.reintentar);
    expect(await esperarBoton(seguir('Rut 2'))).toBeTruthy();
    expect(screen.queryByText(errores.cargar)).toBeNull();
  });
});

describe('elegir traducción', () => {
  const NOMBRES = ['Traducción t1', 'Traducción t2'];
  const enUso = async () =>
    (await screen.findAllByRole('radio'))
      .filter(({ props }) => props.accessibilityState.checked === true)
      .map(({ props }) => props.accessibilityLabel);
  beforeEach(() => {
    fuera.traducciones = [traduccion('t1'), traduccion('t2')];
  });

  it('la que se lee va arriba, y las que se entienden antes que las demás', async () => {
    fuera.traducciones = [
      traduccion('t1', { language_code: 'en' }),
      traduccion('t2'),
      traduccion('t3'),
    ];
    montar();
    // Hay dos en su idioma: se lee la primera.
    await pulsar(cambiarDe('Traducción t2'));
    expect(await screen.findByText(traducciones.laQueLees)).toBeTruthy();
    expect(
      (await screen.findAllByRole('radio')).map(({ props }) => props.accessibilityLabel),
    ).toEqual(['Traducción t2', 'Traducción t3', 'Traducción t1']);
  });

  it('desde la portada se vuelve a ella, y ahí se ve cuál es', async () => {
    montar();
    await pulsar(cambiarDe('Traducción t1'));
    expect(await titulo(traducciones.titulo)).toBeTruthy();
    expect(
      (await screen.findAllByRole('radio')).map(({ props }) => props.accessibilityLabel),
    ).toEqual(NOMBRES);
    expect(await enUso()).toEqual(['Traducción t1']);
    expect(screen.getByText(traducciones.necesitaConexion)).toBeTruthy();
    todoAccesible();
    await pulsar('Traducción t2', 'radio');
    expect(await esperarBoton(cambiarDe('Traducción t2'))).toBeTruthy();
    await abrirLibro('Abdías');
    expect(await elTexto('t2 OBA 1')).toBeTruthy();
  });

  it('leyendo, se sigue en el mismo capítulo, y se vuelve a donde se iba a volver', async () => {
    montar();
    await abrirLibro('Rut');
    await pulsar(capitulo(3));
    await elTexto('t1 RUT 3');
    await pulsar(letra.titulo);
    await pulsar('Traducción t1');
    await pulsar('Traducción t2', 'radio');
    expect(await elTexto('t2 RUT 3')).toBeTruthy();
    await pulsar(comun.volver);
    expect(await titulo('Rut')).toBeTruthy();
  });

  it('si no se cambia, se vuelve a lo que se leía', async () => {
    montar({ clave: 't2:RUT:3' });
    await elTexto('t2 RUT 3');
    await pulsar(letra.titulo);
    await pulsar('Traducción t2');
    expect(await enUso()).toEqual(['Traducción t2']);
    await pulsar(comun.volver);
    expect(await elTexto('t2 RUT 3')).toBeTruthy();
  });
});

describe('el tamaño de la letra', () => {
  const tamano = (porciento: number) => letra.tamano.replace('{{porciento}}', String(porciento));
  const medida = async () => {
    const texto = await elTexto('t1 RUT 3');
    return [texto.props.style].flat(9).findLast((uno) => uno?.fontSize !== undefined).fontSize;
  };
  it('se agranda al momento, y así se queda', async () => {
    montar({ clave: 't1:RUT:3' });
    const normal = await medida();
    await pulsar(letra.titulo);
    expect(await titulo(letra.titulo)).toBeTruthy();
    todoAccesible();
    await pulsar(tamano(150), 'radio');
    await waitFor(async () => expect(await medida()).toBeCloseTo(normal * 1.5));
    expect(screen.getByRole('radio', { name: tamano(150) }).props.accessibilityState).toEqual({
      checked: true,
    });
    await pulsar(comun.cerrar);
    await esperarQueSeVaya(() => screen.queryByRole('radio', { name: tamano(150) }));
    screen.unmount();

    montar({ clave: 't1:RUT:4' });
    await waitFor(async () => {
      const [texto] = await screen.findAllByText(/Texto t1 RUT 4 v1\./);
      expect(JSON.stringify(texto?.props.style)).toContain(`"fontSize":${normal * 1.5}`);
    });
  });
});

describe('algo pedido desde fuera con la Biblia abierta', () => {
  it('si solo se estaba leyendo, se cambia por lo que se pide', async () => {
    const { rerender } = montar({ clave: 't1:RUT:2' });
    await elTexto('t1 RUT 2');
    rerender(laPestana({ clave: 't1:JHN:1' }));
    expect(await elTexto('t1 JHN 1')).toBeTruthy();
  });

  it('si hay una nota a medio escribir, espera a que se salga de ella', async () => {
    const { rerender } = montar({ clave: 't1:RUT:2' });
    await pulsar(biblia.nota.delCapitulo);
    await escribir('Sin terminar');
    rerender(laPestana({ clave: 't1:JHN:1' }));
    await unRato();
    expect(screen.getByDisplayValue('Sin terminar')).toBeTruthy();

    await pulsar(comun.cerrar);
    await pulsar(salida.salir);
    expect(await elTexto('t1 JHN 1')).toBeTruthy();

    // Y después se puede pedir otra cosa.
    rerender(laPestana({ clave: 't1:JHN:2' }));
    expect(await elTexto('t1 JHN 2')).toBeTruthy();
  });
});

it('un versículo que se toca se puede volver a soltar', async () => {
  montar({ clave: 't1:RUT:3' });
  await tocar('t1 RUT 3', 5);
  expect(await titulo('Rut 3:5')).toBeTruthy();
  await tocar('t1 RUT 3', 5);
  await esperarQueSeVaya(() => screen.queryByRole('header', { name: 'Rut 3:5' }));
  expect(boton(lectura.marcar)).toBeTruthy();
});

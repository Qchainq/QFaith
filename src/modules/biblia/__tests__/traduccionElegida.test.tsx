// La traducción que se elige se recuerda, y manda en todas partes: la portada, el versículo
// del día, el buscador y lo que se abre desde otro sitio. Con el almacén, el cifrado y las
// pantallas de verdad; el texto es inventado.
import { act, screen, waitFor } from '@testing-library/react-native';
import * as Red from 'expo-network';
import { Text } from 'react-native';

import es from '@shared/i18n/locales/es.json';
import { claveDeDominio, clavesDerivadas } from '@shared/services/keys/servicioClaves';
import { esperarQueSeVaya } from '@shared/testing/desaparicion';
import { renderizar } from '@shared/testing/renderizar';

import { useBuscarEnLaBiblia } from '../hooks/useBuscarEnLaBiblia';
import { useVersiculoDelDia } from '../hooks/useVersiculoDelDia';
import { claveSinTraduccion } from '../models/biblia';
import { pasajeDelDia } from '../models/versiculoDelDia';
import { crearRepositorioBibliaGuardada } from '../repositories/repositorioBibliaGuardada';
import {
  abrirLibro,
  anterior,
  boton,
  capitulo,
  conCuenta,
  cuenta,
  elTexto,
  esperarBoton,
  laPestana,
  lasLecturas,
  montar,
  pulsar,
  siguiente,
  titulo,
  unFavorito,
  USUARIO,
  vasPor,
  verLibros,
} from './pestanaBiblia';
import { fuera, pedidos, traduccion } from './servidorDeBiblias';

jest.mock('@shared/services/supabase/rest', () => jest.requireActual('./servidorDeBiblias'));

const { biblia, comun } = es;
const { historial, traducciones, enVezDe, descarga, guardado } = biblia;
const nombre = (id: string) => `Traducción ${id}`;
const cambiarDe = (id: string) => traducciones.cambiar.replace('{{nombre}}', nombre(id));
const seguir = (cual: string) => `${biblia.seguirLeyendo}: ${cual}`;
const dice = (clave: string, datos: Record<string, string>) =>
  Object.entries(datos).reduce(
    (texto, [cual, valor]) => texto.replace(`{{${cual}}}`, valor),
    clave,
  );
/** Dos, la de Juan la última: con una sola no hay historial al que entrar. */
const seLeyo = async (traduccionId: string) => {
  for (const [libro, numero] of [
    ['OBA', 1],
    ['JHN', 2],
  ] as const) {
    await lasLecturas().anotar({ traduccionId, libro, capitulo: numero, versiculos: 12 });
  }
};
const elegir = async (de: string, a: string) => {
  await pulsar(cambiarDe(de));
  await pulsar(nombre(a), 'radio');
};
const reabrir = () => {
  screen.unmount();
  montar();
};
const enUso = async () =>
  (await screen.findAllByRole('radio'))
    .filter(({ props }) => props.accessibilityState.checked === true)
    .map(({ props }) => props.accessibilityLabel);

/** Lo que dice el teléfono de la red, y cómo cambia. */
let avisarDeLaRed: (estado: Red.NetworkState) => void = () => undefined;
const RED = { type: Red.NetworkStateType.WIFI, isConnected: true };
const SIN_RED = { type: Red.NetworkStateType.NONE, isConnected: false };
const sinRed = () => {
  fuera.hayRed = false;
  jest.mocked(Red.getNetworkStateAsync).mockResolvedValue(SIN_RED);
};
const vuelveLaRed = () => {
  fuera.hayRed = true;
  jest.mocked(Red.getNetworkStateAsync).mockResolvedValue(RED);
  act(() => avisarDeLaRed(RED));
};

const LIBROS = [
  { codigo: 'RUT', nombre: 'Rut', testamento: 'antiguo', orden: 0, capitulos: 4 },
  { codigo: 'OBA', nombre: 'Abdías', testamento: 'antiguo', orden: 1, capitulos: 1 },
  { codigo: 'JHN', nombre: 'Juan', testamento: 'nuevo', orden: 2, capitulos: 5 },
] as const;
/** Deja una entera en el teléfono, sin pasar por la descarga. */
async function yaDescargada(id: string): Promise<void> {
  const guardada = crearRepositorioBibliaGuardada({
    almacen: cuenta.sincronizacion.almacen,
    usuarioId: USUARIO,
    claveNotas: () => claveDeDominio('notaBiblica'),
    claveHash: () => clavesDerivadas().claveHash,
  });
  let suya = {
    traduccion: {
      id,
      codigo: id,
      nombre: nombre(id),
      idioma: 'es',
      editor: `Editorial ${id}`,
      disponibleSinConexion: true,
      revision: '',
    },
    libros: LIBROS,
    traidos: [] as readonly string[],
    retirada: false,
    comprobadaEn: new Date().toISOString(),
  };
  for (const { codigo, capitulos } of LIBROS) {
    const conEste = await guardada.guardarLibro({
      biblia: suya,
      libro: codigo,
      versiculos: Array.from({ length: capitulos }, (_, i) => ({
        libro: codigo,
        capitulo: i + 1,
        numero: 1,
        texto: `Texto ${id} ${codigo} ${i + 1} v1.`,
      })),
      sigueHaciendoFalta: () => true,
    });
    suya = { ...suya, traidos: conEste!.traidos };
  }
}
const publicadas = (...ids: readonly string[]) =>
  ids.map((id) => traduccion(id, { offline_available: true, updated_at: '' }));

beforeEach(() => {
  fuera.traducciones = publicadas('t1', 't2');
  jest.mocked(Red.getNetworkStateAsync).mockResolvedValue(RED);
  jest.mocked(Red.addNetworkStateListener).mockImplementation((escucha) => {
    avisarDeLaRed = escucha;
    return { remove: () => undefined } as ReturnType<typeof Red.addNetworkStateListener>;
  });
});

describe('la elegida se recuerda', () => {
  it('aunque no se haya leído nada en ella', async () => {
    montar();
    await elegir('t1', 't2');
    await esperarBoton(cambiarDe('t2'));
    reabrir();
    expect(await esperarBoton(cambiarDe('t2'))).toBeTruthy();
  });

  it('va cifrada, y no se sube', async () => {
    montar();
    await elegir('t1', 't2');
    await esperarBoton(cambiarDe('t2'));
    const { almacen } = cuenta.sincronizacion;
    const [guardada] = await almacen.listarDescargas('bible_choice');
    // Suelto: por azar, dentro de lo cifrado puede salir cualquier par de letras.
    expect(JSON.stringify(guardada)).not.toMatch(/[^\w+/]t2[^\w+/=]/);
    expect(await almacen.pendientesDeEnvio()).toEqual([]);
  });

  it('abrir algo leído en otra no la cambia, ni ahora ni después', async () => {
    await seLeyo('t1');
    montar();
    await elegir('t1', 't2');
    await pulsar(historial.verTodasLeido);
    await pulsar('Juan 2');
    await elTexto('t1 JHN 2');
    // Ni pasando de capítulo, ni dándolo por leído.
    await pulsar(siguiente('Juan 3'));
    await elTexto('t1 JHN 3');
    await pulsar(biblia.lectura.marcar);
    await pulsar(comun.volver);
    await pulsar(comun.volver);
    expect(await esperarBoton(cambiarDe('t2'))).toBeTruthy();
    reabrir();
    expect(await esperarBoton(cambiarDe('t2'))).toBeTruthy();
    await pulsar(seguir('Juan 4'));
    expect(await elTexto('t2 JHN 4')).toBeTruthy();
  });

  it('borrar las últimas lecturas tampoco', async () => {
    await seLeyo('t1');
    montar();
    await elegir('t1', 't2');
    await pulsar(historial.verTodasLeido);
    await pulsar(historial.borrar);
    await pulsar(historial.borrarSi);
    await screen.findByText(historial.ninguna);
    reabrir();
    expect(await esperarBoton(cambiarDe('t2'))).toBeTruthy();
  });

  it('manda aunque la que esté descargada sea otra', async () => {
    await yaDescargada('t1');
    montar();
    await elegir('t1', 't2');
    await esperarBoton(cambiarDe('t2'));
    pedidos.length = 0;
    reabrir();
    expect(await esperarBoton(cambiarDe('t2'))).toBeTruthy();
    await abrirLibro('Abdías');
    expect(await elTexto('t2 OBA 1')).toBeTruthy();
    expect(pedidos).toEqual(['t2 OBA 1']);
  });

  it('descargar otra sin haber elegido no pone la otra: se sigue en la que se tenía', async () => {
    montar();
    await pulsar(cambiarDe('t1'));
    await pulsar(`${descarga.descargar}: ${nombre('t2')}`);
    await esperarBoton(`${descarga.quitar}: ${nombre('t2')}`);
    expect(await enUso()).toEqual([nombre('t1')]);
    reabrir();
    expect(await esperarBoton(cambiarDe('t1'))).toBeTruthy();
  });

  it('leer algo de otra sin haber elegido no pone la otra', async () => {
    fuera.traducciones = publicadas('t1', 't2');
    await unFavorito(4, { traduccionId: 't2', libro: 'JHN', capitulo: 2 });
    await lasLecturas().anotar({ traduccionId: 't1', libro: 'RUT', capitulo: 1, versiculos: 12 });
    montar();
    await esperarBoton(cambiarDe('t1'));
    await pulsar(guardado.titulo);
    await pulsar(/^Juan 2/);
    await elTexto('t2 JHN 2');
    await pulsar(biblia.lectura.marcar);
    reabrir();
    expect(await esperarBoton(cambiarDe('t1'))).toBeTruthy();
  });

  it('un pasaje citado en otro módulo se abre en ella', async () => {
    montar();
    await elegir('t1', 't2');
    await esperarBoton(cambiarDe('t2'));
    screen.unmount();
    montar({ clave: claveSinTraduccion({ libro: 'RUT', capitulo: 2 }) });
    expect(await elTexto('t2 RUT 2')).toBeTruthy();
  });
});

describe('fuera de la Biblia', () => {
  const DIA = '2026-12-28';
  const { libro, capitulo: cual, versiculoInicio, versiculoFin } = pasajeDelDia(DIA);
  function DelDia() {
    const versiculo = useVersiculoDelDia(DIA);
    return (
      <Text>
        {versiculo?.atribucion === undefined ? 'nada' : `del día en ${versiculo.atribucion}`}
      </Text>
    );
  }
  const PALABRAS = ['paz'];
  function Buscador() {
    const busca = useBuscarEnLaBiblia('paz', PALABRAS);
    return (
      <Text>
        {busca === null
          ? 'nada'
          : `se busca en ${busca.traduccion.nombre}${busca.enElTelefono ? ', aquí' : ''}`}
      </Text>
    );
  }
  const enLosDos = () =>
    renderizar(
      conCuenta(
        <>
          <DelDia />
          <Buscador />
        </>,
      ),
    );
  beforeEach(() => {
    const versiculos = Array.from(
      { length: versiculoFin - versiculoInicio + 1 },
      (_, i) => versiculoInicio + i,
    );
    fuera.versiculos = { t1: versiculos, t2: versiculos };
    fuera.libros = [
      ...LIBROS.filter(({ codigo }) => codigo !== libro),
      { codigo: libro, nombre: libro, testamento: 'antiguo', capitulos: cual },
    ];
  });

  it('el versículo del día y el buscador van en la elegida', async () => {
    montar();
    await elegir('t1', 't2');
    await esperarBoton(cambiarDe('t2'));
    screen.unmount();
    enLosDos();
    expect(await screen.findByText(`del día en ${nombre('t2')}`)).toBeTruthy();
    expect(screen.getByText(`se busca en ${nombre('t2')}`)).toBeTruthy();
  });

  it('también si hay otra descargada; sin conexión, en la descargada', async () => {
    await yaDescargada('t1');
    montar();
    await elegir('t1', 't2');
    await esperarBoton(cambiarDe('t2'));
    screen.unmount();
    enLosDos();
    expect(await screen.findByText(`se busca en ${nombre('t2')}`)).toBeTruthy();
    screen.unmount();

    sinRed();
    enLosDos();
    expect(await screen.findByText(`se busca en ${nombre('t1')}, aquí`)).toBeTruthy();
  });
});

describe('si la elegida no se puede leer ahora', () => {
  const ahoraNo = dice(enVezDe.enLaPortada, { pedida: nombre('t2') });
  const leidoEnOtra = dice(enVezDe.ahoraNo, { pedida: nombre('t2'), nombre: nombre('t1') });
  const elegidaLaOtra = async () => {
    await yaDescargada('t1');
    montar();
    await elegir('t1', 't2');
    await esperarBoton(cambiarDe('t2'));
    screen.unmount();
  };

  it('sin conexión se lee en la descargada, diciéndolo, y al volver la red se vuelve a ella', async () => {
    await elegidaLaOtra();
    sinRed();
    montar();
    expect(await screen.findByText(ahoraNo)).toBeTruthy();
    expect(await esperarBoton(cambiarDe('t1'))).toBeTruthy();
    // La puesta sigue siendo la que se eligió.
    await pulsar(cambiarDe('t1'));
    expect(await enUso()).toEqual([nombre('t2')]);
    await pulsar(comun.volver);
    await abrirLibro('Rut');
    await pulsar(capitulo(2));
    expect(await elTexto('t1 RUT 2')).toBeTruthy();
    expect(screen.getByText(leidoEnOtra)).toBeTruthy();
    await pulsar(comun.volver);
    await pulsar(comun.volver);
    await pulsar(comun.volver);

    vuelveLaRed();
    expect(await esperarBoton(cambiarDe('t2'))).toBeTruthy();
    expect(screen.queryByText(ahoraNo)).toBeNull();
  });

  it('si se corta mientras se lee, el siguiente llega en la descargada, y luego en la suya', async () => {
    await elegidaLaOtra();
    montar();
    await abrirLibro('Rut');
    await pulsar(capitulo(1));
    await elTexto('t2 RUT 1');
    fuera.hayRed = false;
    act(() => avisarDeLaRed(SIN_RED));
    // Lo que se tiene delante no se mueve.
    expect(await elTexto('t2 RUT 1')).toBeTruthy();
    await pulsar(siguiente('Rut 2'));
    expect(await elTexto('t1 RUT 2')).toBeTruthy();
    expect(screen.getByText(leidoEnOtra)).toBeTruthy();
    vuelveLaRed();
    expect(await elTexto('t1 RUT 2')).toBeTruthy();
    await pulsar(siguiente('Rut 3'));
    expect(await elTexto('t2 RUT 3')).toBeTruthy();
    expect(screen.queryByText(leidoEnOtra)).toBeNull();
  });

  it('si no contesta, también, y el siguiente ya no espera a que vuelva a fallar', async () => {
    await elegidaLaOtra();
    fuera.sinTexto = ['t2'];
    pedidos.length = 0;
    montar();
    await abrirLibro('Rut');
    await pulsar(capitulo(2));
    expect(await elTexto('t1 RUT 2')).toBeTruthy();
    expect(screen.getByText(leidoEnOtra)).toBeTruthy();
    await pulsar(siguiente('Rut 3'));
    expect(await elTexto('t1 RUT 3')).toBeTruthy();
    expect(pedidos).toEqual(['t2 RUT 2']);
  });

  it('un pasaje citado en otro módulo también dice que está en otra', async () => {
    await elegidaLaOtra();
    sinRed();
    montar({ clave: claveSinTraduccion({ libro: 'RUT', capitulo: 2 }) });
    expect(await elTexto('t1 RUT 2')).toBeTruthy();
    expect(screen.getByText(leidoEnOtra)).toBeTruthy();
  });

  it('sin conexión y sin ninguna en el teléfono, se dice y no se cambia nada', async () => {
    montar();
    await elegir('t1', 't2');
    await esperarBoton(cambiarDe('t2'));
    screen.unmount();
    sinRed();
    montar();
    expect(await screen.findByText(biblia.soloLoDeAqui)).toBeTruthy();
    expect(boton(cambiarDe('t2'))).toBeTruthy();
    // Sus libros son los de la última vez.
    expect(boton(biblia.antiguoTestamento)).toBeTruthy();
    vuelveLaRed();
    await esperarQueSeVaya(() => screen.queryByText(biblia.soloLoDeAqui));
    expect(boton(biblia.antiguoTestamento)).toBeTruthy();
  });

  it('si ya no se publica, se dice con su nombre y se puede elegir otra', async () => {
    montar();
    await elegir('t1', 't2');
    await esperarBoton(cambiarDe('t2'));
    screen.unmount();
    fuera.traducciones = publicadas('t1', 't3');
    montar();
    const aviso = dice(enVezDe.yaNoSePublica, { pedida: nombre('t2'), nombre: nombre('t1') });
    expect(await screen.findByText(aviso)).toBeTruthy();
    await elegir('t1', 't3');
    expect(await esperarBoton(cambiarDe('t3'))).toBeTruthy();
    expect(screen.queryByText(aviso)).toBeNull();
  });
});

describe('abrir algo leído en una que ahora no se puede leer', () => {
  it('sin conexión se abre en la descargada, y la Biblia sigue teniendo libros', async () => {
    await yaDescargada('t1');
    await seLeyo('t2');
    sinRed();
    montar();
    await pulsar(historial.verTodasLeido);
    await pulsar('Juan 2');
    expect(await elTexto('t1 JHN 2')).toBeTruthy();
    // No ha llegado la lista de fuera: de esa no se sabe ni el nombre.
    expect(screen.getByText(dice(enVezDe.ahoraNoEsa, { nombre: nombre('t1') }))).toBeTruthy();
    await pulsar(comun.volver);
    await pulsar(comun.volver);
    expect(await esperarBoton(cambiarDe('t1'))).toBeTruthy();
    await verLibros('nuevo');
    expect(await esperarBoton(vasPor('Juan', 2))).toBeTruthy();
  });

  it('si ya no se publica, se abre en la que se usa, y en «Aa» se puede elegir', async () => {
    await seLeyo('t1');
    await lasLecturas().anotar({
      traduccionId: 'retirada',
      libro: 'RUT',
      capitulo: 3,
      versiculos: 12,
    });
    montar();
    await pulsar(historial.verTodasLeido);
    await pulsar('Rut 3');
    expect(await elTexto('t1 RUT 3')).toBeTruthy();
    const yaNoEsta = dice(enVezDe.yaNoEsta, { nombre: nombre('t1') });
    expect(screen.getByText(yaNoEsta)).toBeTruthy();
    // Dicho una vez, basta.
    await pulsar(siguiente('Rut 4'));
    await elTexto('t1 RUT 4');
    expect(screen.queryByText(yaNoEsta)).toBeNull();
    await pulsar(anterior('Rut 3'));
    await pulsar(biblia.letra.titulo);
    await pulsar(nombre('t1'));
    await pulsar(nombre('t2'), 'radio');
    expect(await elTexto('t2 RUT 3')).toBeTruthy();
  });
});

it('un libro que la elegida no trae se lee en otra de su idioma, y ella sigue puesta', async () => {
  fuera.traducciones = [...publicadas('t1', 't2'), traduccion('en', { language_code: 'en' })];
  fuera.sinLibro = { t1: ['JHN'], en: [] };
  montar({ clave: claveSinTraduccion({ libro: 'JHN', capitulo: 1 }) });
  expect(await elTexto('t2 JHN 1')).toBeTruthy();
  expect(
    screen.getByText(dice(enVezDe.noLoTrae, { pedida: nombre('t1'), nombre: nombre('t2') })),
  ).toBeTruthy();
  // El capítulo de antes ya es de un libro que sí trae.
  await pulsar(anterior('Abdías 1'));
  expect(await elTexto('t1 OBA 1')).toBeTruthy();
  await waitFor(() => expect(boton(biblia.lectura.marcar)).toBeTruthy());
  expect(await titulo('Abdías 1')).toBeTruthy();
});

it('mientras no contesta nadie, los libros son los de la descargada', async () => {
  await yaDescargada('t1');
  montar();
  await elegir('t1', 't2');
  await esperarBoton(cambiarDe('t2'));
  screen.unmount();
  fuera.antes = () => new Promise(() => undefined);
  renderizar(laPestana());
  await verLibros();
  expect(await esperarBoton('Rut')).toBeTruthy();
});

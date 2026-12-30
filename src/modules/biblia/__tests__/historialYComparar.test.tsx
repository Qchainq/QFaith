// Las últimas lecturas y el mismo versículo en otras traducciones. Con el almacén, el
// cifrado y las pantallas de verdad; el texto es inventado.
import { act, screen } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { bajarHasta, seAbrePor } from '@shared/testing/desplazamiento';

import { LO_QUE_TARDA_EN_CONTAR } from '../hooks/useLecturas';
import {
  boton,
  cuenta,
  elTexto,
  enLaPortada,
  esperarBoton,
  lasLecturas,
  montar,
  noSeLee,
  pulsar,
  siguiente,
  titulo,
  tocar,
} from './pestanaBiblia';
import { fuera, pedidos, traduccion } from './servidorDeBiblias';

jest.mock('@shared/services/supabase/rest', () => jest.requireActual('./servidorDeBiblias'));

const { biblia, comun, errores } = es;
const { historial, comparar } = biblia;
const EL_CAPITULO = { clave: 't1:RUT:3' };

const pasa = (tiempo: number) =>
  act(async () => void (await jest.advanceTimersByTimeAsync(tiempo)));
const leidas = async () =>
  (await lasLecturas().listar()).map(
    ({ traduccionId, libro, capitulo }) => `${traduccionId} ${libro} ${capitulo}`,
  );
/** Deja anotadas unas cuantas, cada una en su momento. */
async function seLeyo(...cuales: readonly (readonly [string, string, number, string?])[]) {
  jest.useFakeTimers({ doNotFake: ['setTimeout', 'setInterval', 'setImmediate'] });
  for (const [cuando, libro, capitulo, traduccionId = 't1'] of cuales) {
    jest.setSystemTime(new Date(cuando));
    await lasLecturas().anotar({ traduccionId, libro, capitulo, versiculos: 12 });
  }
}
const HOY = '2026-12-28T15:00:00.000Z';
const AYER = '2026-12-27T15:00:00.000Z';
const EL_UNO = '2026-12-01T15:00:00.000Z';
const EN_NAVIDAD = '2026-12-25T15:00:00.000Z';
const DOCE = historial.versiculos_other.replace('{{count}}', '12');

describe('las últimas lecturas', () => {
  it('un capítulo cuenta cuando lleva un rato abierto, y no antes', async () => {
    jest.useFakeTimers();
    montar({ clave: 't1:RUT:3' });
    await elTexto('t1 RUT 3');
    await pasa(LO_QUE_TARDA_EN_CONTAR - 1_000);
    expect(await leidas()).toEqual([]);
    await pasa(1_000);
    expect(await leidas()).toEqual(['t1 RUT 3']);
  });

  it('por los que se pasa de largo no se ha leído', async () => {
    jest.useFakeTimers();
    montar({ clave: 't1:RUT:1' });
    await elTexto('t1 RUT 1');
    await pulsar(siguiente('Rut 2'));
    await elTexto('t1 RUT 2');
    await pulsar(siguiente('Rut 3'));
    await elTexto('t1 RUT 3');
    await pasa(LO_QUE_TARDA_EN_CONTAR);
    expect(await leidas()).toEqual(['t1 RUT 3']);
  });

  it('sin texto no hay nada que haya leído', async () => {
    jest.useFakeTimers();
    fuera.versiculos = { t1: [] };
    montar({ clave: 't1:RUT:3' });
    await screen.findByText(biblia.sinCapitulo);
    await pasa(LO_QUE_TARDA_EN_CONTAR * 2);
    expect(await leidas()).toEqual([]);
  });

  it('sin ninguna, en la portada no se habla de ellas', async () => {
    montar();
    await enLaPortada();
    await esperarBoton(biblia.antiguoTestamento);
    expect(screen.queryByText(historial.titulo)).toBeNull();
    expect(boton(historial.verTodasLeido)).toBeNull();
  });

  it('en la portada, las dos últimas que no son por la que se sigue, y cuándo', async () => {
    await seLeyo([EN_NAVIDAD, 'JHN', 1], [AYER, 'JHN', 2], [HOY, 'RUT', 1], [HOY, 'RUT', 3]);
    montar();
    await titulo(historial.titulo);
    expect(boton(`${biblia.seguirLeyendo}: Rut 3`)).toBeTruthy();
    const cuando = (cual: string) => boton(cual)?.props.accessibilityValue;
    expect([cuando('Rut 1'), cuando('Juan 2')]).toEqual([{ text: 'Hoy' }, { text: 'Ayer' }]);
    expect(boton('Juan 1')).toBeNull();
    await pulsar('Juan 2');
    expect(await elTexto('t1 JHN 2')).toBeTruthy();
    await pulsar(comun.volver);
    expect(await enLaPortada()).toBeTruthy();
  });

  it('desde la portada se abren en la que se ha elegido, no en la que se leyeron', async () => {
    fuera.traducciones = [traduccion('t1'), traduccion('t2')];
    await seLeyo([AYER, 'JHN', 2, 't1'], [HOY, 'RUT', 3, 't2']);
    montar();
    await pulsar('Juan 2');
    expect(await elTexto('t2 JHN 2')).toBeTruthy();
  });

  it('van por días; se abre una y se vuelve a donde se estaba', async () => {
    await seLeyo(
      [EL_UNO, 'RUT', 1],
      [EN_NAVIDAD, 'JHN', 1],
      [AYER, 'JHN', 2],
      [HOY, 'RUT', 3],
      [HOY, 'JHN', 4],
    );
    montar();
    await pulsar(historial.verTodasLeido);
    await titulo(historial.titulo);
    expect(screen.getByText(historial.nota)).toBeTruthy();
    expect(
      screen
        .getAllByText(/^(Hoy|Ayer|Viernes|1 de diciembre|(Rut|Juan) \d)$/)
        .map(({ props }) => props.children),
    ).toEqual([
      'Hoy',
      'Juan 4',
      'Rut 3',
      'Ayer',
      'Juan 2',
      'Viernes',
      'Juan 1',
      '1 de diciembre',
      'Rut 1',
    ]);
    expect(screen.getAllByText(DOCE)).toHaveLength(5);
    // Con una sola traducción, decir cuál no aporta nada.
    expect(screen.queryByText('Traducción t1')).toBeNull();
    for (const malos of [sinNombre, sinRol, demasiadoPequenos]) {
      expect(malos(interactivosDe(screen.UNSAFE_root))).toEqual([]);
    }

    bajarHasta(120);
    await pulsar('Juan 2');
    expect(await elTexto('t1 JHN 2')).toBeTruthy();
    await pulsar(comun.volver);
    await titulo(historial.titulo);
    expect(seAbrePor()).toBe(120);
    await pulsar(comun.volver);
    expect(await enLaPortada()).toBeTruthy();
  });

  it('con varias traducciones se dice en cuál, y se abre en esa', async () => {
    fuera.traducciones = [traduccion('t1'), traduccion('t2')];
    await seLeyo([AYER, 'JHN', 2, 't1'], [HOY, 'RUT', 3, 't2']);
    montar();
    await pulsar(historial.verTodasLeido);
    expect(await screen.findByText(`${DOCE} · Traducción t2`)).toBeTruthy();
    await pulsar('Juan 2');
    expect(await elTexto('t1 JHN 2')).toBeTruthy();
  });

  it('se pueden borrar, después de decir qué se queda', async () => {
    await seLeyo([AYER, 'JHN', 2], [HOY, 'RUT', 3]);
    montar();
    await pulsar(historial.verTodasLeido);
    await pulsar(historial.borrar);
    expect(screen.getByText(historial.preguntaBorrar)).toBeTruthy();
    expect(await leidas()).toEqual(['t1 RUT 3', 't1 JHN 2']);
    await pulsar(historial.borrarSi);

    expect(await screen.findByText(historial.ninguna)).toBeTruthy();
    expect(boton(historial.borrar)).toBeNull();
    expect(await leidas()).toEqual([]);
  });

  it('si no se borran, se dice y siguen a la vista', async () => {
    await seLeyo([AYER, 'JHN', 2], [HOY, 'RUT', 3]);
    jest
      .spyOn(cuenta.sincronizacion.almacen, 'quitarDescargas')
      .mockRejectedValue(new Error('disco lleno'));
    montar();
    await pulsar(historial.verTodasLeido);
    await pulsar(historial.borrar);
    await pulsar(historial.borrarSi);
    expect(await screen.findByText(errores.cambio)).toBeTruthy();
    expect(boton('Rut 3')).toBeTruthy();
  });

  it('si no se pueden leer, se dice y se puede volver a intentar', async () => {
    await seLeyo([AYER, 'JHN', 2], [HOY, 'RUT', 3]);
    const { obtenerDescarga } = cuenta.sincronizacion.almacen;
    const roto = jest
      .spyOn(cuenta.sincronizacion.almacen, 'obtenerDescarga')
      .mockRejectedValue(new Error('disco roto'));
    montar();
    expect(await screen.findByText(errores.cargar)).toBeTruthy();
    // Ni se calla ni se dice que sea la primera vez.
    expect(boton(new RegExp(biblia.empezar.titulo))).toBeNull();
    roto.mockImplementation(obtenerDescarga);
    await pulsar(comun.reintentar);
    expect(await esperarBoton(`${biblia.seguirLeyendo}: Rut 3`)).toBeTruthy();
    expect(await esperarBoton('Juan 2')).toBeTruthy();
  });
});

describe('comparar un versículo', () => {
  const abrir = async (): Promise<void> => {
    montar(EL_CAPITULO);
    await tocar('t1 RUT 3', 2);
  };

  it('con una sola traducción no se ofrece', async () => {
    await abrir();
    expect(await esperarBoton(biblia.guardar.poner)).toBeTruthy();
    expect(boton(comparar.enOtras)).toBeNull();
  });

  it('enseña el mismo versículo en otra, con su nombre y de quién es', async () => {
    fuera.traducciones = [traduccion('t1'), traduccion('t2')];
    await abrir();
    // Hasta que no se pide, no se trae nada más.
    expect(pedidos).toEqual(['t1 RUT 3']);
    await pulsar(comparar.enOtras);

    expect(await elTexto('t2 RUT 3', 2)).toBeTruthy();
    expect(await titulo('Rut 3:2')).toBeTruthy();
    expect(screen.getByText('Traducción t2')).toBeTruthy();
    // De quién es también se dice, en un renglón: hay avisos que ocupan más que el versículo.
    expect(screen.getByText('Editorial t2').props.numberOfLines).toBe(1);
    expect(noSeLee('t2 RUT 3', 1) && noSeLee('t2 RUT 3', 3)).toBe(true);
    expect(pedidos).toEqual(['t1 RUT 3', 't2 RUT 3']);
    for (const malos of [sinNombre, sinRol, demasiadoPequenos]) {
      expect(malos(interactivosDe(screen.UNSAFE_root))).toEqual([]);
    }
    // Al cerrarlo se vuelve al versículo.
    await pulsar(comun.cerrar);
    expect(await esperarBoton(biblia.guardar.poner)).toBeTruthy();
    expect(noSeLee('t2 RUT 3', 2)).toBe(true);
  });

  it('primero las del mismo idioma, y de tres en tres', async () => {
    fuera.traducciones = [
      traduccion('t1'),
      traduccion('en1', { language_code: 'en' }),
      traduccion('t2'),
      traduccion('t3'),
      traduccion('en2', { language_code: 'en' }),
    ];
    await abrir();
    await pulsar(comparar.enOtras);
    const nombres = () =>
      screen
        .getAllByText(/^Traducción \w+$/)
        .map(({ props }) => String(props.children).split(' ')[1])
        // La que se está leyendo, si sale, es la de la cabecera.
        .filter((id) => id !== 't1');
    await elTexto('en1 RUT 3', 2);
    expect(nombres()).toEqual(['t2', 't3', 'en1']);
    expect(pedidos).not.toContain('en2 RUT 3');

    await pulsar(comparar.verMas);
    expect(await elTexto('en2 RUT 3', 2)).toBeTruthy();
    expect(nombres()).toEqual(['t2', 't3', 'en1', 'en2']);
    expect(boton(comparar.verMas)).toBeNull();
  });

  it('si una no tiene ese versículo, se dice en vez de dejar el hueco', async () => {
    fuera.traducciones = [traduccion('t1'), traduccion('t2')];
    fuera.versiculos = { t2: [1, 3] };
    await abrir();
    await pulsar(comparar.enOtras);
    expect(await screen.findByText(comparar.sinVersiculo)).toBeTruthy();
    expect(screen.getByText('Traducción t2')).toBeTruthy();
  });

  it('la que no llega no se lleva a las demás, y se puede volver a pedir', async () => {
    fuera.traducciones = [traduccion('t1'), traduccion('t2'), traduccion('t3')];
    fuera.sinTexto = ['t2'];
    await abrir();
    await pulsar(comparar.enOtras);
    expect(await elTexto('t3 RUT 3', 2)).toBeTruthy();
    await screen.findByText(comparar.sinTexto);
    // No se dice que no lo tiene: no se sabe.
    expect(screen.queryByText(comparar.sinVersiculo)).toBeNull();
    expect(screen.queryByText('Editorial t2')).toBeNull();

    fuera.sinTexto = [];
    await pulsar(comun.reintentar);
    expect(await elTexto('t2 RUT 3', 2)).toBeTruthy();
    expect(boton(comun.reintentar)).toBeNull();
  });

  it('mientras llega, lo dice', async () => {
    fuera.traducciones = [traduccion('t1'), traduccion('t2')];
    await abrir();
    let soltar = (): void => undefined;
    const { obtenerDescarga } = cuenta.sincronizacion.almacen;
    jest
      .spyOn(cuenta.sincronizacion.almacen, 'obtenerDescarga')
      .mockImplementation(async (...que) => {
        await new Promise<void>((seguir) => {
          soltar = seguir;
        });
        return obtenerDescarga(...que);
      });
    await pulsar(comparar.enOtras);
    expect(await screen.findByText(comun.cargando)).toBeTruthy();
    expect(screen.queryByText(comparar.sinVersiculo)).toBeNull();
    await act(async () => soltar());
    expect(await elTexto('t2 RUT 3', 2)).toBeTruthy();
  });
});

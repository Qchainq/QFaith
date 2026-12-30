// Aprenderse un versículo tapando palabras.
import { act, fireEvent, screen } from '@testing-library/react-native';

import es from '@shared/i18n/locales/es.json';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';

import { enPedazos, estaTapada, vecesPara } from '../models/memorizar';
import {
  boton,
  cuenta,
  elTexto,
  esperarBoton,
  montar,
  pulsar,
  titulo,
  tocar,
} from './pestanaBiblia';

jest.mock('@shared/services/supabase/rest', () => jest.requireActual('./servidorDeBiblias'));

const { memorizar } = es.biblia;
const EN = 't1 RUT 3';
const COMPLETO = 'Texto t1 RUT 3 v5.';

const tapadasEn = (vez: number, palabras: number): readonly number[] =>
  Array.from({ length: palabras }, (_, cual) => cual).filter((cual) =>
    estaTapada(cual, vez, palabras),
  );

describe('partirlo en palabras', () => {
  it('no se pierde ni una letra, y los signos no son de ninguna palabra', () => {
    const texto = '—¿Quién dijo «ven»? Tú, y no otro…';
    const pedazos = enPedazos(texto);
    expect(pedazos.map((uno) => uno.texto).join('')).toBe(texto);
    expect(pedazos.filter(({ palabra }) => palabra !== null).map((uno) => uno.texto)).toEqual([
      'Quién',
      'dijo',
      'ven',
      'Tú',
      'y',
      'no',
      'otro',
    ]);
  });

  it('un apóstrofo o un guion por dentro no la parten, y una raya sí', () => {
    const palabras = enPedazos('God’s well-known word—spoken')
      .filter(({ palabra }) => palabra !== null)
      .map((uno) => uno.texto);
    expect(palabras).toEqual(['God’s', 'well-known', 'word', 'spoken']);
  });

  it('un texto vacío no tiene nada que tapar', () => {
    expect(enPedazos('')).toEqual([]);
    expect(vecesPara(0)).toBe(0);
  });
});

describe('qué se tapa cada vez', () => {
  it.each([1, 2, 3, 4, 7, 40])(
    'con %i palabras, cada vez se tapan más hasta que no queda ninguna',
    (palabras) => {
      const veces = vecesPara(palabras);
      expect(tapadasEn(0, palabras)).toEqual([]);
      for (let vez = 1; vez <= veces; vez += 1) {
        const antes = tapadasEn(vez - 1, palabras);
        const ahora = tapadasEn(vez, palabras);
        expect(ahora.length).toBeGreaterThan(antes.length);
        expect(ahora).toEqual(expect.arrayContaining([...antes]));
      }
      expect(tapadasEn(veces, palabras)).toHaveLength(palabras);
    },
  );

  it('van salteadas, y la primera se queda hasta el final', () => {
    expect(tapadasEn(1, 7)).toEqual([2, 5]);
    expect(tapadasEn(2, 7)).toEqual([1, 2, 4, 5]);
  });
});

describe('en la pantalla', () => {
  const abrir = async (): Promise<void> => {
    montar({ clave: 't1:RUT:3' });
    await elTexto(EN);
    await tocar(EN, 5);
    await pulsar(memorizar.memorizar);
    await titulo('Rut 3:5');
  };
  const elVersiculo = (como: string) => screen.queryByLabelText(como);

  it('se tapa poco a poco, y se vuelve a ver entero cuando se quiere', async () => {
    await abrir();
    expect(screen.getByText(memorizar.leer)).toBeTruthy();
    expect(elVersiculo(COMPLETO)).toBeTruthy();
    for (const malos of [sinNombre, sinRol, demasiadoPequenos]) {
      expect(malos(interactivosDe(screen.UNSAFE_root))).toEqual([]);
    }

    await pulsar(memorizar.tapar);
    expect(screen.getByText(memorizar.decir)).toBeTruthy();
    expect(elVersiculo('Texto t1 … 3 v5.')).toBeTruthy();
    await pulsar(memorizar.taparMas);
    expect(elVersiculo('Texto … … 3 ….')).toBeTruthy();
    await pulsar(memorizar.taparMas);
    // Lo que se está intentando recordar tampoco lo dice el lector de pantalla.
    expect(elVersiculo(memorizar.todoTapado)).toBeTruthy();
    expect(boton(memorizar.taparMas)).toBeNull();

    await pulsar(memorizar.ver);
    expect(elVersiculo(COMPLETO)).toBeTruthy();
    expect(boton(memorizar.ver)).toBeNull();
  });

  it('la palabra que no sale se toca y se ve, sin destapar las demás', async () => {
    await abrir();
    for (const cual of [memorizar.tapar, memorizar.taparMas, memorizar.taparMas])
      await pulsar(cual);
    expect(boton(memorizar.otraVez)).toBeNull();

    await act(async () => void fireEvent.press(screen.getByText('RUT')));
    expect(elVersiculo('… … RUT … ….')).toBeTruthy();
    await pulsar(memorizar.otraVez);
    expect(elVersiculo(memorizar.todoTapado)).toBeTruthy();
  });

  it('no deja nada escrito, y al cerrar se vuelve al versículo', async () => {
    await abrir();
    await pulsar(memorizar.tapar);
    await pulsar(es.comun.cerrar);
    expect(await esperarBoton(memorizar.memorizar)).toBeTruthy();
    expect(await cuenta.sincronizacion.almacen.listar('bible_bookmarks')).toEqual([]);
    expect(await cuenta.sincronizacion.almacen.listar('bible_highlights')).toEqual([]);
    expect(await cuenta.sincronizacion.almacen.listar('bible_notes')).toEqual([]);
  });
});

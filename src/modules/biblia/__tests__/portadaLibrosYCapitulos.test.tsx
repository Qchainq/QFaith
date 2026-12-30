// Las tres pantallas para llegar a un capítulo, cada una por su cuenta: qué enseñan, qué
// dicen a quien no las ve, y cómo caben en cualquier teléfono y con cualquier letra.
import { fireEvent, screen } from '@testing-library/react-native';
import { FlatList, StyleSheet, useWindowDimensions, type ViewStyle } from 'react-native';

import es from '@shared/i18n/locales/es.json';
import {
  demasiadoPequenos,
  interactivosDe,
  sinNombre,
  sinRol,
} from '@shared/testing/accesibilidad';
import { renderizar } from '@shared/testing/renderizar';

import type { Libro } from '../models/biblia';
import { PantallaCapitulos } from '../screens/PantallaCapitulos';
import { PantallaLibros, type PropsPantallaLibros } from '../screens/PantallaLibros';
import { PantallaPortada, type PropsPantallaPortada } from '../screens/PantallaPortada';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions');
const enPantallaDe = (width: number, height: number, fontScale = 1): void =>
  void jest.mocked(useWindowDimensions).mockReturnValue({ width, height, fontScale, scale: 2 });

const { biblia, comun, errores } = es;
const boton = (name: string | RegExp) => screen.queryByRole('button', { name });
const nada = () => undefined;
const TODAS = [
  ['un teléfono pequeño', 320, 568, 1],
  ['un teléfono', 390, 844, 1],
  ['la letra a 1,6', 393, 852, 1.6],
  ['un teléfono pequeño con la letra a 1,6', 320, 568, 1.6],
  ['un teléfono tumbado', 844, 390, 1],
  ['una tableta', 820, 1180, 1],
] as const;
const todoAccesible = () => {
  for (const malos of [sinNombre, sinRol, demasiadoPequenos]) {
    expect(malos(interactivosDe(screen.UNSAFE_root))).toEqual([]);
  }
};
beforeEach(() => enPantallaDe(390, 844));

describe('la portada', () => {
  const portada = (cambio: Partial<PropsPantallaPortada> = {}) => (
    <PantallaPortada
      traduccion="Traducción de prueba"
      alVerTraducciones={nada}
      alBuscar={nada}
      propuesta={{ es: 'seguir', nombre: 'Éxodo 20', capitulo: 20, capitulos: 40, alAbrir: nada }}
      testamentos={[
        { testamento: 'antiguo', libros: 39 },
        { testamento: 'nuevo', libros: 27 },
      ]}
      alElegirTestamento={nada}
      lecturas={[
        { id: 'a', nombre: 'Salmo 23', dia: 'Ayer', alAbrir: nada },
        { id: 'b', nombre: 'Juan 3', dia: 'Lunes', alAbrir: nada },
      ]}
      alVerHistorial={nada}
      guardados={1}
      alVerLoGuardado={nada}
      retiradas={[]}
      {...cambio}
    />
  );

  it('va por orden: seguir, elegir, las últimas y lo guardado', () => {
    renderizar(portada());
    expect(screen.getAllByRole('button').map(({ props }) => props.accessibilityLabel)).toEqual([
      biblia.traducciones.cambiar.replace('{{nombre}}', 'Traducción de prueba'),
      biblia.buscar,
      `${biblia.seguirLeyendo}: Éxodo 20`,
      biblia.antiguoTestamento,
      biblia.nuevoTestamento,
      biblia.historial.verTodasLeido,
      'Salmo 23',
      'Juan 3',
      biblia.guardado.titulo,
    ]);
    expect(screen.getByText('Capítulo 20 de 40')).toBeTruthy();
    expect(screen.getByText('39 libros')).toBeTruthy();
  });

  it.each(TODAS)('en %s se puede usar entera', (_, ancho, alto, letra) => {
    enPantallaDe(ancho, alto, letra);
    renderizar(portada());
    todoAccesible();
    expect(screen.getByText('27 libros')).toBeTruthy();
  });

  it('cada cosa lleva a lo suyo', () => {
    const [seguir, elegir, historial, guardado, traducciones, buscar] = Array.from(
      { length: 6 },
      () => jest.fn(),
    );
    renderizar(
      portada({
        propuesta: { es: 'empezar', nombre: 'Marcos 1', porque: 'elMasCorto', alAbrir: seguir! },
        alElegirTestamento: elegir!,
        alVerHistorial: historial!,
        alVerLoGuardado: guardado!,
        alVerTraducciones: traducciones!,
        alBuscar: buscar!,
      }),
    );
    for (const cual of [
      `${biblia.empezar.titulo}: Marcos 1`,
      biblia.nuevoTestamento,
      biblia.historial.verTodasLeido,
      biblia.guardado.titulo,
      /Traducción de prueba/,
      biblia.buscar,
    ]) {
      fireEvent.press(boton(cual)!);
    }
    for (const uno of [seguir, historial, guardado, traducciones, buscar]) {
      expect(uno).toHaveBeenCalledTimes(1);
    }
    expect(elegir!.mock.calls).toEqual([['nuevo']]);
  });

  it('una traducción de nombre largo va en un renglón, y el lector la dice entera', () => {
    const larga = 'La Biblia de Ejemplo de Nombre Larguísimo, Edición Revisada';
    renderizar(portada({ traduccion: larga }));
    expect(screen.getByText(larga).props.numberOfLines).toBe(1);
    expect(boton(biblia.traducciones.cambiar.replace('{{nombre}}', larga))).toBeTruthy();
  });

  it('sin leer ni guardar nada, no hay sitio vacío que lo recuerde', () => {
    renderizar(portada({ lecturas: [], guardados: 0 }));
    expect(screen.queryByText(biblia.historial.titulo)).toBeNull();
    expect(screen.queryByText(biblia.guardado.titulo)).toBeNull();
  });

  it('mientras llegan los libros lo dice, y ya se puede buscar y abrir lo suyo', () => {
    renderizar(portada({ cargando: true, propuesta: null, testamentos: [] }));
    expect(screen.getByText(biblia.cargandoLibros)).toBeTruthy();
    expect(screen.queryByText(biblia.sinTraducciones)).toBeNull();
    for (const cual of [biblia.buscar, 'Salmo 23', biblia.guardado.titulo]) {
      expect(boton(cual)).toBeTruthy();
    }
  });

  it('con los de la última vez no se tapa nada: se dice, y se puede volver a pedir', () => {
    const alReintentar = jest.fn();
    renderizar(portada({ error: 'biblia.soloLoDeAqui', alReintentar }));
    expect(screen.getByText(biblia.soloLoDeAqui)).toBeTruthy();
    expect(boton(biblia.antiguoTestamento)).toBeTruthy();
    // Llega cuando ya se está eligiendo: va lo último, para no mover nada bajo el dedo.
    const escrito = JSON.stringify(screen.toJSON());
    expect(escrito.indexOf(biblia.soloLoDeAqui)).toBeGreaterThan(
      escrito.indexOf(biblia.guardado.titulo),
    );
    fireEvent.press(boton(comun.reintentar)!);
    expect(alReintentar).toHaveBeenCalledTimes(1);
  });

  it('si no llegan, lo dice, y lo suyo sigue a mano', () => {
    const alReintentar = jest.fn();
    renderizar(
      portada({ error: 'errores.servidor', propuesta: null, testamentos: [], alReintentar }),
    );
    expect(screen.getByText(errores.servidor)).toBeTruthy();
    expect(boton('Salmo 23')).toBeTruthy();
    expect(boton(biblia.guardado.titulo)).toBeTruthy();
    fireEvent.press(boton(comun.reintentar)!);
    expect(alReintentar).toHaveBeenCalledTimes(1);
  });

  it('sin ninguna traducción, lo dice y no ofrece cambiarla', () => {
    renderizar(portada({ traduccion: null, propuesta: null, testamentos: [], lecturas: [] }));
    expect(screen.getByText(biblia.sinTraducciones)).toBeTruthy();
    expect(boton(/Cambiar/)).toBeNull();
  });

  it('tumbado, elegir un libro se ve sin bajar: va al lado de lo que se propone', () => {
    const enFila = (): boolean => {
      renderizar(portada());
      const propuesta = boton(`${biblia.seguirLeyendo}: Éxodo 20`)!;
      let arriba = boton(biblia.antiguoTestamento)!.parent;
      while (arriba !== null && arriba.findAll((uno) => uno === propuesta).length === 0) {
        arriba = arriba.parent;
      }
      return StyleSheet.flatten(arriba?.props.style as ViewStyle)?.flexDirection === 'row';
    };
    expect(enFila()).toBe(false);
    screen.unmount();
    enPantallaDe(844, 390);
    expect(enFila()).toBe(true);
  });

  it('las que se han quitado del teléfono se dicen una a una', () => {
    const alEnterarse = jest.fn();
    renderizar(portada({ retiradas: [{ id: 't9', nombre: 'La de antes', alEnterarse }] }));
    const aviso = biblia.descarga.retirada.replace('{{nombre}}', 'La de antes');
    expect(screen.getByText(aviso)).toBeTruthy();
    fireEvent.press(boton(biblia.descarga.entendido)!);
    expect(alEnterarse).toHaveBeenCalledTimes(1);
  });
});

const LIBROS: readonly Libro[] = (
  [
    ['GEN', 'Génesis', 'antiguo', 50],
    ['EXO', 'Éxodo', 'antiguo', 40],
    ['LEV', 'Levítico', 'antiguo', 27],
    ['RUT', 'Rut', 'antiguo', 4],
    ['1TH', '1 Tesalonicenses', 'nuevo', 5],
  ] as const
).map(([codigo, nombre, testamento, capitulos], orden) => ({
  codigo,
  nombre,
  testamento,
  capitulos,
  orden,
}));

describe('elegir un libro', () => {
  const libros = (cambio: Partial<PropsPantallaLibros> = {}) => (
    <PantallaLibros
      libros={LIBROS}
      testamento="antiguo"
      alElegirTestamento={nada}
      actual={{ libro: 'EXO', capitulo: 20 }}
      leidosDe={({ codigo }) => ({ GEN: 12, EXO: 5, RUT: 4 })[codigo as 'GEN'] ?? 0}
      alAbrirLibro={nada}
      alVolver={nada}
      {...cambio}
    />
  );
  const VAS_POR_EXODO = biblia.vasPor.replace('{{libro}}', 'Éxodo').replace('{{numero}}', '20');

  it('por partes, y cada libro dice lo que se lleva, sin nombrar lo que falta', () => {
    renderizar(libros());
    expect(screen.getByText('3 libros')).toBeTruthy();
    const loQueDice = (cual: string) => boton(cual)?.props.accessibilityValue?.text;
    expect(loQueDice('Génesis')).toBe('12 de 50 capítulos leídos');
    expect(loQueDice(VAS_POR_EXODO)).toBe('5 de 40 capítulos leídos');
    expect(loQueDice('Levítico')).toBeUndefined();
    expect(loQueDice('Rut')).toBe(biblia.lectura.leido);
    expect(screen.getByText('12 de 50')).toBeTruthy();
    expect(screen.getByText('Cap. 20')).toBeTruthy();
    // Del que se lleva entre manos, por dónde se va: lo demás no cabe, y lo dice el lector.
    expect(screen.queryByText('5 de 40')).toBeNull();
  });

  it.each(TODAS)('en %s se puede usar entera', (_, ancho, alto, letra) => {
    enPantallaDe(ancho, alto, letra);
    renderizar(libros());
    todoAccesible();
    expect(boton('Levítico')).toBeTruthy();
  });

  it('los nombres largos se quedan en su renglón', () => {
    enPantallaDe(320, 568);
    renderizar(libros({ testamento: 'nuevo' }));
    const { numberOfLines, adjustsFontSizeToFit } = screen.getByText('1 Tesalonicenses').props;
    expect([numberOfLines, adjustsFontSizeToFit]).toEqual([1, true]);
  });

  describe('todas las tarjetas van iguales', () => {
    /** La letra de cada nombre, y lo alta que es su tarjeta. */
    const letraDe = (nombre: string) =>
      StyleSheet.flatten(screen.getByText(nombre).props.style).fontSize;
    const cajaDe = (nombre: string): ViewStyle => {
      let arriba = screen.getByText(nombre).parent;
      while (arriba !== null && StyleSheet.flatten(arriba.props.style)?.minHeight === undefined) {
        arriba = arriba.parent;
      }
      return StyleSheet.flatten(arriba?.props.style as ViewStyle) ?? {};
    };
    const DEL_ANTIGUO = ['Génesis', 'Éxodo', 'Levítico', 'Rut'];

    it.each(TODAS)('en %s, con la misma letra y el mismo alto', (_, ancho, alto, letra) => {
      enPantallaDe(ancho, alto, letra);
      renderizar(libros());
      expect(new Set(DEL_ANTIGUO.map(letraDe)).size).toBe(1);
      expect(new Set(DEL_ANTIGUO.map((uno) => cajaDe(uno).minHeight)).size).toBe(1);
      const delAntiguo = letraDe('Rut');
      screen.unmount();
      // Y al pasar al otro testamento no cambia.
      renderizar(libros({ testamento: 'nuevo' }));
      expect(letraDe('1 Tesalonicenses')).toBe(delAntiguo);
    });

    it('lo que se lleva va al lado, y si en uno no cabe, debajo en todos', () => {
      renderizar(libros());
      expect(cajaDe('Éxodo').flexDirection).toBe('row');
      expect(cajaDe('Rut').flexDirection).toBe('row');
      screen.unmount();
      const juan = { ...LIBROS[4]!, codigo: 'JHN', nombre: 'Juan', capitulos: 21 };
      renderizar(
        libros({ libros: [...LIBROS, juan], testamento: 'nuevo', leidosDe: () => 2, actual: null }),
      );
      expect(cajaDe('1 Tesalonicenses').flexDirection).toBeUndefined();
      expect(cajaDe('Juan').flexDirection).toBeUndefined();
    });

    it('un libro entero se dice con la señal, y escrito cuando va debajo', () => {
      const enteros = { JHN: 21, RUT: 4 };
      const leidosDe: PropsPantallaLibros['leidosDe'] = ({ codigo }) =>
        enteros[codigo as 'JHN'] ?? 2;
      renderizar(libros({ leidosDe }));
      expect(screen.queryByText(biblia.lectura.leido)).toBeNull();
      screen.unmount();
      const juan = { ...LIBROS[4]!, codigo: 'JHN', nombre: 'Juan', capitulos: 21 };
      renderizar(
        libros({ libros: [...LIBROS, juan], testamento: 'nuevo', leidosDe, actual: null }),
      );
      expect(screen.getAllByText(biblia.lectura.leido)).toHaveLength(1);
    });

    it('el que una traducción llama de otra manera, muy larga, baja a otro renglón y no encoge a los demás', () => {
      const largo = 'Los Hechos de los Santos Apóstoles';
      const [primero, ...resto] = LIBROS;
      enPantallaDe(360, 780);
      renderizar(libros({ libros: [{ ...primero!, nombre: largo }, ...resto] }));
      expect(screen.getByText(largo).props.numberOfLines).toBe(2);
      expect(letraDe(largo)).toBe(letraDe('Rut'));
      expect(letraDe('Rut')).toBeGreaterThan(14);
    });
  });

  it('donde no cabe «Antiguo Testamento», «Antiguo»; el lector lo dice entero', () => {
    renderizar(libros());
    expect(screen.getByText(biblia.antiguoTestamento)).toBeTruthy();
    screen.unmount();
    enPantallaDe(320, 568, 1.6);
    renderizar(libros());
    expect(screen.queryByText(biblia.antiguoTestamento)).toBeNull();
    expect(screen.getByText(biblia.antiguo)).toBeTruthy();
    expect(screen.getByRole('tab', { name: biblia.antiguoTestamento })).toBeTruthy();
  });
});

describe('elegir un capítulo', () => {
  const capitulos = (leidos: readonly number[], actual?: number) => (
    <PantallaCapitulos
      libro={LIBROS[1]!}
      leidos={new Set(leidos)}
      actual={actual}
      alElegir={nada}
      alVolver={nada}
    />
  );
  const cuantos = biblia.capitulos.cuantos_other.replace('{{count}}', '40');
  const cual = (numero: number, como: 'uno' | 'leido' | 'actual') =>
    boton(biblia.capitulos[como].replace('{{numero}}', String(numero)));

  it('cinco por fila, y el lector dice cuáles se han leído y por cuál se va', () => {
    renderizar(capitulos([1, 2], 20));
    expect(screen.UNSAFE_getByType(FlatList).props.numColumns).toBe(5);
    expect(screen.getByText(`${cuantos} ${biblia.capitulos.leyenda}`)).toBeTruthy();
    expect(cual(1, 'leido')).toBeTruthy();
    expect(cual(3, 'uno')).toBeTruthy();
    expect(cual(20, 'actual')?.props.accessibilityState).toEqual({ selected: true });
  });

  it('sin ninguno leído no se explica un color que no sale', () => {
    renderizar(capitulos([]));
    expect(screen.getByText(cuantos)).toBeTruthy();
  });

  it('tumbado, donde la cabecera no lo dice, se dice encima de los números', () => {
    enPantallaDe(844, 390);
    const { rerender } = renderizar(capitulos([1]));
    expect(screen.getByText(biblia.capitulos.leyenda)).toBeTruthy();
    rerender(capitulos([]));
    expect(screen.queryByText(biblia.capitulos.leyenda)).toBeNull();
  });

  it.each(TODAS)('en %s se puede usar entera', (_, ancho, alto, letra) => {
    enPantallaDe(ancho, alto, letra);
    renderizar(capitulos([1, 2], 20));
    todoAccesible();
  });
});

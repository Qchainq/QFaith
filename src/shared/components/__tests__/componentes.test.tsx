// Pruebas de los componentes base. Se centran en lo que el Design System
// promete y que es fácil romper sin darse cuenta: accesibilidad, estados y
// que un componente deshabilitado no actúe.
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { LinearGradient } from 'expo-linear-gradient';
import { act, fireEvent, screen, within } from '@testing-library/react-native';
import {
  AccessibilityInfo,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
} from 'react-native';
import { create } from 'zustand';

import { escrituraDelCalendario, inicioDeLaSemana } from '@shared/i18n/calendario';
import { registrarActividad, ultimaActividadMs } from '@shared/services/seguridad/actividad';
import { ProveedorVolver } from '@shared/navigation/volver';
import {
  demasiadoPequenos,
  estiloPlano,
  interactivosDe,
  sinNombre,
} from '@shared/testing/accesibilidad';
import { colocar, loQueSeDesplaza } from '@shared/testing/desplazamiento';
import { renderizar, usarIdioma } from '@shared/testing/renderizar';

import { Aviso } from '../Aviso';
import { Boton } from '../Boton';
import { BotonesDeCabecera } from '../BotonesDeCabecera';
import { BotonConPregunta } from '../BotonConPregunta';
import { CampoTexto } from '../CampoTexto';
import { Casilla } from '../Casilla';
import { Desplazable, Tramo } from '../Desplazable';
import { DiasDeLaSemana } from '../DiasDeLaSemana';
import { Ficha, Fichas } from '../Ficha';
import { Icono } from '../Icono';
import { Lista, type PropsLista } from '../Lista';
import type { Sitio } from '../sitio';
import { Monograma } from '../Monograma';
import { Opciones } from '../Opciones';
import { PantallaBase } from '../PantallaBase';
import { Superficie } from '../Superficie';
import { Texto } from '../Texto';
import { Tramos } from '../Tramos';

describe('Boton', () => {
  it('llama a su acción al pulsarlo', () => {
    const alPulsar = jest.fn();
    renderizar(<Boton etiqueta="Guardar" onPress={alPulsar} />);

    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    expect(alPulsar).toHaveBeenCalledTimes(1);
  });

  it('deshabilitado no actúa y lo anuncia al lector de pantalla', () => {
    const alPulsar = jest.fn();
    renderizar(<Boton etiqueta="Guardar" onPress={alPulsar} deshabilitado />);

    const boton = screen.getByRole('button', { name: 'Guardar' });
    fireEvent.press(boton);

    expect(alPulsar).not.toHaveBeenCalled();
    expect(boton.props.accessibilityState.disabled).toBe(true);
  });

  it('cargando no actúa y se anuncia como ocupado', () => {
    const alPulsar = jest.fn();
    renderizar(<Boton etiqueta="Guardar" onPress={alPulsar} cargando />);

    const boton = screen.getByRole('button', { name: 'Guardar' });
    fireEvent.press(boton);

    expect(alPulsar).not.toHaveBeenCalled();
    expect(boton.props.accessibilityState.busy).toBe(true);
    // Mientras carga, la etiqueta deja paso al indicador.
    expect(screen.queryByText('Guardar')).toBeNull();
  });

  it('el icono final va detrás del texto, y el otro delante', () => {
    const enOrden = (): string[] =>
      screen.UNSAFE_root.findAll(({ type }) => type === Icono || type === Texto).map(
        ({ type, props }) => (type === Icono ? String(props['nombre']) : 'texto'),
      );

    const { rerender } = renderizar(
      <Boton etiqueta="Rut 3" iconoFinal="seguir" onPress={jest.fn()} />,
    );
    expect(enOrden()).toEqual(['texto', 'seguir']);

    rerender(<Boton etiqueta="Rut 1" icono="volver" onPress={jest.fn()} />);
    expect(enOrden()).toEqual(['volver', 'texto']);
  });

  it('responde al gesto sin quedarse encogido', () => {
    renderizar(<Boton etiqueta="Guardar" onPress={jest.fn()} />);
    const boton = screen.getByRole('button', { name: 'Guardar' });

    fireEvent(boton, 'pressIn');
    fireEvent(boton, 'pressOut');

    expect(boton).toBeTruthy();
  });

  it('acepta las variantes del sistema', () => {
    (['primario', 'secundario', 'texto', 'cristal'] as const).forEach((variante) => {
      const { unmount } = renderizar(
        <Boton etiqueta={variante} onPress={jest.fn()} variante={variante} />,
      );
      expect(screen.getByRole('button', { name: variante })).toBeTruthy();
      unmount();
    });
  });

  it('admite una pista de accesibilidad cuando la etiqueta no basta', () => {
    renderizar(
      <Boton etiqueta="Continuar" onPress={jest.fn()} accessibilityHint="Ir al siguiente paso" />,
    );

    expect(screen.getByRole('button', { name: 'Continuar' }).props.accessibilityHint).toBe(
      'Ir al siguiente paso',
    );
  });
});

describe('CampoTexto', () => {
  it('escribir cuenta como usar la aplicación', () => {
    // Las teclas no llegan como toques: sin esto, la pantalla se bloquearía a
    // quien lleva un rato escribiendo.
    registrarActividad(1);
    renderizar(<CampoTexto etiqueta="Diario" value="" />);

    fireEvent.changeText(screen.getByLabelText('Diario'), 'Hoy');

    expect(ultimaActividadMs()).toBeGreaterThan(1);
  });

  it('muestra su etiqueta y la usa como nombre accesible', () => {
    renderizar(<CampoTexto etiqueta="Correo" value="" onChangeText={jest.fn()} />);

    expect(screen.getByText('Correo')).toBeTruthy();
    expect(screen.getByLabelText('Correo')).toBeTruthy();
  });

  it('propaga lo que se escribe', () => {
    const alCambiar = jest.fn();
    renderizar(<CampoTexto etiqueta="Correo" value="" onChangeText={alCambiar} />);

    fireEvent.changeText(screen.getByLabelText('Correo'), 'ana@ejemplo.invalid');

    expect(alCambiar).toHaveBeenCalledWith('ana@ejemplo.invalid');
  });

  it('el error se muestra y se anuncia, no solo cambia el color del borde', () => {
    renderizar(
      <CampoTexto etiqueta="Correo" value="mal" onChangeText={jest.fn()} error="No es válido" />,
    );

    expect(screen.getByText('No es válido')).toBeTruthy();
    expect(screen.getByLabelText('Correo').props.accessibilityHint).toBe('No es válido');
  });

  it('la ayuda aparece solo si no hay error', () => {
    const { rerender } = renderizar(
      <CampoTexto etiqueta="Correo" value="" onChangeText={jest.fn()} ayuda="Usaremos tu correo" />,
    );
    expect(screen.getByText('Usaremos tu correo')).toBeTruthy();

    rerender(
      <CampoTexto
        etiqueta="Correo"
        value=""
        onChangeText={jest.fn()}
        ayuda="Usaremos tu correo"
        error="No es válido"
      />,
    );
    expect(screen.queryByText('Usaremos tu correo')).toBeNull();
    expect(screen.getByText('No es válido')).toBeTruthy();
  });

  it('deshabilitado no se puede editar', () => {
    renderizar(<CampoTexto etiqueta="Correo" value="" onChangeText={jest.fn()} deshabilitado />);

    expect(screen.getByLabelText('Correo').props.editable).toBe(false);
  });

  it('avisa a quien lo usa cuando entra y sale del campo', () => {
    const alEnfocar = jest.fn();
    const alSalir = jest.fn();
    renderizar(
      <CampoTexto
        etiqueta="Correo"
        value=""
        onChangeText={jest.fn()}
        onFocus={alEnfocar}
        onBlur={alSalir}
      />,
    );

    const campo = screen.getByLabelText('Correo');
    fireEvent(campo, 'focus');
    fireEvent(campo, 'blur');

    expect(alEnfocar).toHaveBeenCalled();
    expect(alSalir).toHaveBeenCalled();
  });
});

describe('Texto', () => {
  it('acepta todos los niveles de la escala tipográfica', () => {
    (['tituloPrincipal', 'tituloSecundario', 'subtitulo', 'texto', 'nota', 'pie'] as const).forEach(
      (nivel) => {
        const { unmount } = renderizar(<Texto nivel={nivel}>{nivel}</Texto>);
        expect(screen.getByText(nivel)).toBeTruthy();
        unmount();
      },
    );
  });

  it('acepta todos los tonos', () => {
    (['principal', 'secundario', 'tenue', 'acento', 'error'] as const).forEach((tono) => {
      const { unmount } = renderizar(<Texto tono={tono}>{tono}</Texto>);
      expect(screen.getByText(tono)).toBeTruthy();
      unmount();
    });
  });

  it('usa la letra con remates solo cuando se pide', () => {
    renderizar(
      <>
        <Texto>normal</Texto>
        <Texto serif>espiritual</Texto>
      </>,
    );

    // El estilo llega como lista, así que hay que aplanarlo antes de mirarlo.
    const fuenteDe = (texto: string): string | undefined =>
      StyleSheet.flatten(screen.getByText(texto).props.style)?.fontFamily;

    expect(fuenteDe('normal')).toBe('Inter');
    expect(fuenteDe('espiritual')).toBe('Source Serif 4');
  });
});

describe('Superficie', () => {
  it('separa lo de dentro del borde y entre sí, donde de verdad está', () => {
    renderizar(
      <Superficie separacion="sm">
        <Text>primera línea</Text>
      </Superficie>,
    );

    const contenedor = screen.getByText('primera línea').parent?.parent;
    expect(StyleSheet.flatten(contenedor?.props.style)).toMatchObject({ padding: 20, gap: 8 });
  });
});

/** El hueco que se deja debajo de `texto`, sumando el de todo lo que lo contiene. */
function huecoDebajoDe(texto: string): number {
  let hueco = 0;
  for (let nodo = screen.getByText(texto).parent; nodo !== null; nodo = nodo.parent) {
    // Los nodos nativos: los compuestos repiten el mismo estilo.
    if (typeof nodo.type !== 'string') continue;
    const estilo = StyleSheet.flatten(nodo.props.style) ?? {};
    hueco += Number(estilo.paddingBottom ?? 0);
  }
  return hueco;
}

describe('Icono', () => {
  it('no lo lee el lector de pantalla: ya lee el texto al que acompaña', () => {
    renderizar(<Icono nombre="oracion" color="#123456" tamano={24} />);

    const dibujo = screen.UNSAFE_getByType(Icono).children[0];
    expect(typeof dibujo === 'string' ? null : dibujo?.props).toMatchObject({
      name: 'heart',
      color: '#123456',
      size: 24,
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no',
    });
  });
});

describe('PantallaBase', () => {
  it('dentro de las pestañas, lo último queda por encima de la barra', () => {
    renderizar(
      <BottomTabBarHeightContext.Provider value={83}>
        <PantallaBase titulo="Diario" mensajeCargando="lo último" />
      </BottomTabBarHeightContext.Provider>,
    );

    // La barra, lo que flota sobre la franja del sistema (34 - 8) y un respiro.
    expect(huecoDebajoDe('lo último')).toBe(83 + 26 + 8);
    // El teclado tapa también la barra: contarla dos veces dejaría un hueco.
    expect(screen.UNSAFE_getByType(KeyboardAvoidingView).props).toMatchObject({
      behavior: 'padding',
      keyboardVerticalOffset: -(83 + 26),
    });
  });

  it('fuera de las pestañas, por encima de la franja del sistema', () => {
    renderizar(<PantallaBase titulo="Entrar" mensajeCargando="lo último" />);

    expect(huecoDebajoDe('lo último')).toBe(34 + 8);
  });

  it('el título es una cabecera para el lector de pantalla', () => {
    renderizar(<PantallaBase titulo="Diario" />);

    expect(screen.getByRole('header', { name: 'Diario' })).toBeTruthy();
  });

  it('muestra el estado vacío cuando no hay contenido', () => {
    renderizar(<PantallaBase titulo="Diario" mensajeCargando="Aquí guardarás tus reflexiones." />);

    expect(screen.getByText('Aquí guardarás tus reflexiones.')).toBeTruthy();
  });

  it('el contenido tiene prioridad sobre el estado vacío', () => {
    renderizar(
      <PantallaBase titulo="Diario" mensajeCargando="vacío">
        <Text>una entrada</Text>
      </PantallaBase>,
    );

    expect(screen.getByText('una entrada')).toBeTruthy();
    expect(screen.queryByText('vacío')).toBeNull();
  });

  it('sin decirle a dónde, la flecha vuelve a la pantalla de antes', () => {
    const alVolver = jest.fn();
    renderizar(
      <ProveedorVolver alVolver={alVolver}>
        <PantallaBase titulo="Diario" />
      </ProveedorVolver>,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(alVolver).toHaveBeenCalledTimes(1);
  });

  it('un formulario vuelve a su lista y no a la pantalla de antes', () => {
    const aLaPortada = jest.fn();
    const aLaLista = jest.fn();
    renderizar(
      <ProveedorVolver alVolver={aLaPortada}>
        <PantallaBase titulo="Nueva entrada" alVolver={aLaLista} />
      </ProveedorVolver>,
    );

    fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(aLaLista).toHaveBeenCalledTimes(1);
    expect(aLaPortada).not.toHaveBeenCalled();
  });

  it('en la primera pantalla de una pestaña no hay flecha', () => {
    renderizar(<PantallaBase titulo="Oración" />);
    expect(screen.queryByRole('button', { name: 'Volver' })).toBeNull();
  });

  it('lo del pie se queda a la vista, por debajo de lo que se desplaza', () => {
    renderizar(
      <PantallaBase titulo="Plan" pie={<Text>Empezar</Text>}>
        <Desplazable>
          <Text>la más antigua</Text>
        </Desplazable>
      </PantallaBase>,
    );

    expect(within(screen.UNSAFE_getByType(ScrollView)).queryByText('Empezar')).toBeNull();
    expect(huecoDebajoDe('Empezar')).toBe(34 + 8);
    // El pie ya deja libre la franja del sistema: dejarla otra vez sería un hueco vacío.
    const { contentContainerStyle, style } = screen.UNSAFE_getByType(ScrollView).props;
    expect(StyleSheet.flatten(contentContainerStyle).paddingBottom).toBe(16);
    expect(StyleSheet.flatten(style).marginBottom).toBeCloseTo(0);
  });

  it('sin color en la cabecera, lo que sube se desvanece debajo de ella', () => {
    const montar = (forma?: 'clara') =>
      renderizar(
        <PantallaBase titulo="Diario" {...(forma === undefined ? {} : { forma })}>
          <Desplazable>
            <Text>una entrada</Text>
          </Desplazable>
        </PantallaBase>,
      );
    const { unmount } = montar();
    expect(screen.UNSAFE_queryAllByType(LinearGradient)).toHaveLength(0);
    unmount();

    montar('clara');
    const [velo] = screen.UNSAFE_getAllByType(LinearGradient);
    // No tapa nada mientras está quieto: ocupa el hueco que se deja antes de lo primero.
    const { top, height, pointerEvents } = StyleSheet.flatten(velo?.props.style);
    expect(top + height).toBeLessThan(0);
    expect(pointerEvents).toBe('none');
  });

  it('un formulario se cierra con un aspa y se guarda desde arriba', () => {
    const alVolver = jest.fn();
    const alPulsar = jest.fn();
    const montar = (cargando: boolean) => (
      <PantallaBase
        titulo="Nueva entrada"
        forma="formulario"
        alVolver={alVolver}
        guardar={{ etiqueta: 'Guardar', alPulsar, cargando }}
      />
    );
    const { rerender } = renderizar(montar(false));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));
    expect([alPulsar.mock.calls.length, alVolver.mock.calls.length]).toEqual([1, 1]);

    rerender(montar(true));
    fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    expect(alPulsar).toHaveBeenCalledTimes(1);
  });

  it('lo que no se hace cada día sale de un menú, y se cierra al elegir', () => {
    const alPulsar = jest.fn();
    renderizar(
      <PantallaBase
        titulo="Petición"
        menu={[{ icono: 'papelera', etiqueta: 'Eliminar', alPulsar, destructivo: true }]}
      />,
    );
    const abrir = () => fireEvent.press(screen.getByRole('button', { name: 'Más opciones' }));
    expect(screen.queryByText('Eliminar')).toBeNull();

    abrir();
    // El lector de pantalla no se pasea por lo de debajo.
    expect(screen.queryByRole('header', { name: 'Petición' })).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Eliminar' }));
    expect(alPulsar).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Eliminar')).toBeNull();
    expect(screen.getByRole('header', { name: 'Petición' })).toBeTruthy();

    // Quien no ve la pantalla lo cierra sin elegir con el gesto de volver.
    abrir();
    fireEvent(screen.getByText('Eliminar'), 'accessibilityEscape');
    expect(alPulsar).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Eliminar')).toBeNull();
  });

  it('lo fijo va con la cabecera: lo que sube no pasa por detrás', () => {
    renderizar(
      <PantallaBase titulo="Acompañante" bajoElTitulo={<Text>Nueva conversación</Text>}>
        <Desplazable>
          <Text>un mensaje</Text>
        </Desplazable>
      </PantallaBase>,
    );

    const antecesores = (texto: string) => {
      const todos = [];
      for (let nodo = screen.getByText(texto).parent; nodo !== null; nodo = nodo.parent) {
        todos.push(nodo);
      }
      return todos;
    };
    // El desvanecido se pinta sobre el cuerpo, a partir de donde este empieza.
    const cuerpo = antecesores('un mensaje').find((nodo) => nodo.props.onLayout !== undefined);
    expect(cuerpo).toBeDefined();
    expect(antecesores('Nueva conversación')).not.toContain(cuerpo);
    expect(
      antecesores('Nueva conversación').some(
        (nodo) => StyleSheet.flatten(nodo.props.style)?.zIndex === 1,
      ),
    ).toBe(true);
  });

  it('sin contenido ni mensaje no rompe', () => {
    renderizar(<PantallaBase titulo="Diario" />);
    expect(screen.getByText('Diario')).toBeTruthy();
  });
});

describe('Opciones', () => {
  const FRUTAS = [
    { valor: 'pera', etiqueta: 'Pera' },
    { valor: null, etiqueta: 'Ninguna' },
  ];

  it('cada una dice de qué se elige y cuál está puesta', () => {
    const alElegir = jest.fn();
    renderizar(
      <Opciones<string | null> titulo="Fruta" opciones={FRUTAS} valor={null} alElegir={alElegir} />,
    );

    const pera = screen.getByRole('button', { name: 'Fruta: Pera' });
    expect(pera.props.accessibilityState).toMatchObject({ selected: false });
    expect(
      screen.getByRole('button', { name: 'Fruta: Ninguna' }).props.accessibilityState,
    ).toMatchObject({ selected: true });

    fireEvent.press(pera);
    expect(alElegir).toHaveBeenCalledWith('pera');
  });

  it('deshabilitadas no actúan y lo anuncian', () => {
    const alElegir = jest.fn();
    renderizar(
      <Opciones<string | null>
        opciones={FRUTAS}
        valor={null}
        alElegir={alElegir}
        deshabilitado
        enLinea
      />,
    );

    const pera = screen.getByRole('button', { name: 'Pera' });
    fireEvent.press(pera);
    expect(alElegir).not.toHaveBeenCalled();
    expect(pera.props.accessibilityState).toMatchObject({ disabled: true });
  });
});

describe('Fichas en una línea', () => {
  it('con varias elegidas, al abrirse se ve la primera', () => {
    renderizar(
      <Fichas enLinea>
        {['Lunes', 'Martes', 'Jueves'].map((dia) => (
          <Ficha key={dia} etiqueta={dia} elegida={dia !== 'Lunes'} alPulsar={jest.fn()} />
        ))}
      </Fichas>,
    );
    const linea = screen.UNSAFE_getByType(ScrollView);
    const deslizar = jest.spyOn(linea.instance as ScrollView, 'scrollTo').mockReturnValue();
    const mide = (donde: typeof linea, layout: object): void => {
      fireEvent(donde, 'layout', { nativeEvent: { layout } });
    };

    mide(screen.getByRole('button', { name: 'Martes' }), { x: 400, width: 100 });
    mide(screen.getByRole('button', { name: 'Jueves' }), { x: 600, width: 100 });
    mide(linea, { width: 320 });
    const { x } = deslizar.mock.calls[0]?.[0] as { x: number };
    expect(x).toBeGreaterThan(300);
    expect(x).toBeLessThanOrEqual(400);
  });
});

describe('Casilla', () => {
  it('dice si está hecha con algo más que el color', () => {
    const alCambiar = jest.fn();
    const { rerender } = renderizar(
      <Casilla etiqueta="Leer" marcada={false} alCambiar={alCambiar} />,
    );
    expect(screen.UNSAFE_queryAllByType(Icono)).toHaveLength(0);
    expect(screen.getByRole('checkbox', { name: 'Leer' }).props.accessibilityState).toEqual({
      checked: false,
    });

    fireEvent.press(screen.getByRole('checkbox', { name: 'Leer' }));
    expect(alCambiar).toHaveBeenCalledTimes(1);

    rerender(<Casilla etiqueta="Leer" marcada alCambiar={alCambiar} />);
    expect(screen.UNSAFE_queryAllByType(Icono)).toHaveLength(1);
    expect(screen.getByRole('checkbox', { name: 'Leer' }).props.accessibilityState).toEqual({
      checked: true,
    });
  });

  it('si además se abre, marcarla y abrirla son dos cosas', () => {
    const alCambiar = jest.fn();
    const alAbrir = jest.fn();
    renderizar(
      <Casilla
        etiqueta="Llamar"
        detalle="Para el sábado"
        marcada={false}
        alCambiar={alCambiar}
        alAbrir={alAbrir}
      />,
    );
    fireEvent.press(screen.getByRole('checkbox', { name: 'Llamar' }));
    expect([alCambiar.mock.calls.length, alAbrir.mock.calls.length]).toEqual([1, 0]);
    fireEvent.press(screen.getByRole('button', { name: 'Llamar' }));
    expect([alCambiar.mock.calls.length, alAbrir.mock.calls.length]).toEqual([1, 1]);
    const interactivos = interactivosDe(screen.UNSAFE_root);
    expect([...new Set(interactivos.map(({ rol }) => rol))]).toEqual(['checkbox', 'button']);
    expect([...sinNombre(interactivos), ...demasiadoPequenos(interactivos)]).toEqual([]);
  });
});

describe('DiasDeLaSemana', () => {
  const nombres = () =>
    screen
      .getAllByRole('button')
      .map(({ props }) => props.accessibilityLabel as string)
      .map((nombre) => nombre.replace('¿Qué días?: ', ''));

  it('se suman y se quitan, y salen siempre en orden', () => {
    const alElegir = jest.fn();
    renderizar(
      <DiasDeLaSemana
        titulo="¿Qué días?"
        nota="Los que quieras"
        elegidos={[2, 5]}
        alElegir={alElegir}
      />,
    );
    expect(screen.getByText('Los que quieras')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: '¿Qué días?: Lunes', selected: false }));
    fireEvent.press(screen.getByRole('button', { name: '¿Qué días?: Viernes', selected: true }));
    expect(alElegir.mock.calls).toEqual([[[1, 2, 5]], [[2]]]);
  });

  it('empieza por donde empieza la semana en ese idioma', async () => {
    const dias = <DiasDeLaSemana titulo="¿Qué días?" elegidos={[]} alElegir={() => undefined} />;
    renderizar(dias);
    const aqui = nombres();
    expect(aqui).toHaveLength(7);
    expect(aqui[0]).toBe(escrituraDelCalendario('es').diaDeLaSemana(inicioDeLaSemana('es') || 7));
    await act(() => usarIdioma('en'));
    expect(nombres()).toContain('Sunday');
    await act(() => usarIdioma('es'));
  });
});

describe('volver a donde se estaba', () => {
  describe.each([
    [
      'una lista',
      (sitio: Sitio) => (
        <Lista data={['a', 'b']} sitio={sitio} renderItem={({ item }) => <Text>{item}</Text>} />
      ),
    ],
    [
      'lo demás',
      (sitio: Sitio) => (
        <Desplazable sitio={sitio}>
          <Text>a</Text>
        </Desplazable>
      ),
    ],
  ])('en %s', (_cual, pintar) => {
    function abrir(sitio: Sitio) {
      renderizar(pintar(sitio));
      return loQueSeDesplaza();
    }

    it('se apunta por dónde se va, y al abrirla otra vez se baja hasta ahí', () => {
      const sitio = { current: 0 };
      const primera = abrir(sitio);
      primera.mide();
      primera.crece(3000);
      expect(primera.bajadas).toEqual([]);
      primera.pasa(900);
      expect(sitio.current).toBe(900);
      screen.unmount();

      const segunda = abrir(sitio);
      segunda.mide();
      segunda.crece(3000);
      expect(segunda.bajadas).toEqual([900]);

      // Una sola vez: después, manda quien la mueve.
      segunda.crece(4000);
      expect(segunda.bajadas).toEqual([900]);
      segunda.pasa(200);
      expect(sitio.current).toBe(200);
    });

    it('espera a que haya bastante pintado, y el camino no cambia el sitio', () => {
      const sitio = { current: 2000 };
      const { mide, crece, pasa, bajadas } = abrir(sitio);

      // Se sabe lo que ocupa antes de saber lo que cabe.
      crece(1000);
      expect(bajadas).toEqual([]);
      mide();
      expect(bajadas).toEqual([400]);
      pasa(400);
      expect(sitio.current).toBe(2000);

      crece(3000);
      expect(bajadas).toEqual([400, 2000]);
    });

    it('si ahora hay menos, no se pelea con quien la mueve', () => {
      const sitio = { current: 2000 };
      const { mide, crece, coge, pasa, bajadas } = abrir(sitio);
      mide();
      crece(1000);

      coge();
      pasa(100);
      crece(1200);

      expect(bajadas).toEqual([400]);
      expect(sitio.current).toBe(100);
    });

    it('si cabe entera, no baja nada', () => {
      const { mide, crece, bajadas } = abrir({ current: 2000 });
      mide();
      crece(300);
      expect(bajadas).toEqual([0]);
    });
  });
});

describe('Lista', () => {
  type Cosas = Pick<PropsLista<string>, 'data' | 'sigue'>;
  const useCosas = create<Cosas>(() => ({ data: [] }));
  const Conversacion = () => (
    <Lista {...useCosas()} renderItem={({ item }) => <Text>{item}</Text>} />
  );

  function montar(cosas: Cosas) {
    useCosas.setState(cosas, true);
    renderizar(<Conversacion />);
    const lista = screen.UNSAFE_getByType(FlatList);
    const instancia = lista.instance as FlatList;
    return {
      lista,
      alFinal: jest.spyOn(instancia, 'scrollToEnd').mockReturnValue(),
      alUltimo: jest.spyOn(instancia, 'scrollToIndex').mockReturnValue(),
      crece: () => fireEvent(lista, 'contentSizeChange', 320, 900),
    };
  }

  it('una lista cualquiera no se mueve sola', () => {
    const { crece, alFinal, alUltimo } = montar({ data: ['hola', 'adiós'] });

    crece();

    expect(alFinal).not.toHaveBeenCalled();
    expect(alUltimo).not.toHaveBeenCalled();
  });

  it('una conversación enseña el principio de lo último, no su final', () => {
    const { crece, alFinal, alUltimo } = montar({ data: ['hola', 'adiós'], sigue: 'ultimo' });

    crece();

    expect(alUltimo).toHaveBeenCalledWith(expect.objectContaining({ index: 1 }));
    expect(alFinal).not.toHaveBeenCalled();
  });

  describe('si lo último aún no se ha medido', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('baja para que se mida y vuelve a probar', () => {
      const { crece, lista, alFinal, alUltimo } = montar({
        data: ['hola', 'adiós'],
        sigue: 'ultimo',
      });
      alUltimo.mockImplementationOnce(() => void fireEvent(lista, 'scrollToIndexFailed', {}));

      crece();
      expect(alFinal).toHaveBeenCalledTimes(1);
      expect(alUltimo).toHaveBeenCalledTimes(1);
      jest.advanceTimersByTime(1000);

      expect(alUltimo).toHaveBeenCalledTimes(2);
    });

    it('no insiste sin fin', () => {
      const { crece, lista, alUltimo } = montar({ data: ['hola'], sigue: 'ultimo' });
      alUltimo.mockImplementation(() => void fireEvent(lista, 'scrollToIndexFailed', {}));

      crece();
      jest.advanceTimersByTime(60_000);

      expect(alUltimo.mock.calls.length).toBeLessThan(30);

      // Con algo nuevo, los intentos vuelven a estar enteros.
      alUltimo.mockClear();
      act(() => useCosas.setState({ data: ['hola', 'adiós'] }));
      crece();
      jest.advanceTimersByTime(60_000);
      expect(alUltimo.mock.calls.length).toBeGreaterThan(5);
    });

    it('deja de insistir si la persona la mueve o si se cierra', () => {
      const { crece, lista, alUltimo } = montar({ data: ['hola'], sigue: 'ultimo' });
      alUltimo.mockImplementation(() => void fireEvent(lista, 'scrollToIndexFailed', {}));

      crece();
      fireEvent(lista, 'scrollBeginDrag');
      jest.advanceTimersByTime(1000);
      expect(alUltimo).toHaveBeenCalledTimes(1);

      const pendientes = jest.getTimerCount();
      act(() => useCosas.setState({ data: ['hola', 'adiós'] }));
      crece();
      screen.unmount();
      expect(jest.getTimerCount()).toBeLessThanOrEqual(pendientes);
    });
  });

  it('y baja del todo cuando lo que hay que ver está debajo', () => {
    const { crece, alFinal } = montar({ data: ['hola'], sigue: 'final' });

    crece();

    expect(alFinal).toHaveBeenCalledTimes(1);
  });

  it('vacía no tiene a dónde ir', () => {
    const { crece, alUltimo } = montar({ data: [], sigue: 'ultimo' });

    expect(crece).not.toThrow();
    expect(alUltimo).not.toHaveBeenCalled();
  });

  it('no le quita el sitio a quien está leyendo, salvo que haya algo nuevo', () => {
    const { lista, crece, alUltimo } = montar({ data: ['hola'], sigue: 'ultimo' });
    fireEvent(lista, 'scrollBeginDrag');

    crece();
    expect(alUltimo).not.toHaveBeenCalled();

    act(() => useCosas.setState({ data: ['hola', 'adiós'] }));
    crece();
    expect(alUltimo).toHaveBeenCalledTimes(1);
  });
});

describe('Monograma', () => {
  it.each([
    ['ana', 'A'],
    ['  élida', 'É'],
    ['𝒜na', '𝒜'],
  ])('de «%s» enseña %s', (nombre, inicial) => {
    renderizar(<Monograma nombre={nombre} />);
    expect(screen.getByText(inicial, { includeHiddenElements: true })).toBeTruthy();
  });

  it('sin nombre no rompe', () => {
    expect(() => renderizar(<Monograma nombre="" />)).not.toThrow();
  });

  it('con foto se ve la foto, y si el teléfono no puede pintarla, la inicial', () => {
    const inicial = () => screen.queryByText('A', { includeHiddenElements: true });
    const { rerender } = renderizar(<Monograma nombre="ana" foto="VW5h" />);
    const foto = screen.UNSAFE_getByType(Image);
    expect(foto.props.source).toEqual({ uri: 'data:image/jpeg;base64,VW5h' });
    expect(inicial()).toBeNull();

    act(() => foto.props.onError());
    expect(screen.UNSAFE_queryByType(Image)).toBeNull();
    expect(inicial()).toBeTruthy();

    // La siguiente se intenta otra vez.
    rerender(<Monograma nombre="ana" foto="T3RyYQ==" />);
    expect(screen.UNSAFE_getByType(Image)).toBeTruthy();
    rerender(<Monograma nombre="ana" foto={null} />);
    expect(inicial()).toBeTruthy();
  });
});

describe('un aviso de fallo', () => {
  let decir: jest.SpyInstance;
  const enPlataforma = (os: 'ios' | 'android') => jest.replaceProperty(Platform, 'OS', os);
  beforeEach(() => {
    decir = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockReturnValue();
    decir.mockClear();
  });
  afterEach(() => jest.restoreAllMocks());

  it('en iOS se dice en voz alta, que ahí las regiones vivas no existen', () => {
    enPlataforma('ios');
    renderizar(<Aviso clase="error" texto="No se guardó" />);
    expect(decir).toHaveBeenCalledTimes(1);
    expect(decir).toHaveBeenCalledWith('No se guardó');
  });

  it('en Android no: lo leería dos veces', () => {
    enPlataforma('android');
    renderizar(<Aviso clase="error" texto="No se guardó" />);
    expect(decir).not.toHaveBeenCalled();
  });

  it('el de una pantalla no se va con lo que se desplaza', () => {
    renderizar(
      <PantallaBase titulo="Hábitos" fallo="errores.cambio">
        <Desplazable>
          <Text>Una lista larga</Text>
        </Desplazable>
      </PantallaBase>,
    );
    const aviso = /^No pudimos guardar ese cambio/;
    expect(screen.getByText(aviso)).toBeTruthy();
    expect(within(screen.UNSAFE_getByType(ScrollView)).queryByText(aviso)).toBeNull();
  });

  it('lo que no es un fallo no interrumpe', () => {
    enPlataforma('ios');
    renderizar(<Aviso texto="Se cifra en tu teléfono" />);
    expect(decir).not.toHaveBeenCalled();
  });
});

describe('BotonConPregunta', () => {
  const montar = (deshabilitado = false) => {
    const alConfirmar = jest.fn();
    renderizar(
      <BotonConPregunta
        etiqueta="Salir"
        pregunta="Dejarán de verte."
        confirmar="Sí, salir"
        alConfirmar={alConfirmar}
        deshabilitado={deshabilitado}
      />,
    );
    return alConfirmar;
  };
  const pulsar = (nombre: string): void =>
    void fireEvent.press(screen.getByRole('button', { name: nombre }));

  it('no hace nada hasta que se confirma, y entonces una sola vez', () => {
    const alConfirmar = montar();
    pulsar('Salir');
    expect(alConfirmar).not.toHaveBeenCalled();
    expect(screen.getByText('Dejarán de verte.').props.accessibilityLiveRegion).toBe('polite');

    pulsar('Sí, salir');
    expect(alConfirmar).toHaveBeenCalledTimes(1);
    // Si algo falla, quien llama lo dice; aquí queda todo como al principio.
    expect(screen.queryByText('Dejarán de verte.')).toBeNull();
  });

  it('con dos maneras de hacerlo, cada una hace solo la suya y se cierra la pregunta', () => {
    const alConfirmar = jest.fn();
    const alPulsar = jest.fn();
    renderizar(
      <BotonConPregunta
        etiqueta="Borrar el plan"
        pregunta="También lees con el grupo."
        confirmar="Salir y borrar"
        alConfirmar={alConfirmar}
        oTambien={{ etiqueta: 'Solo borrar el plan', alPulsar }}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Solo borrar el plan' })).toBeNull();

    pulsar('Borrar el plan');
    pulsar('Solo borrar el plan');

    expect(alPulsar).toHaveBeenCalledTimes(1);
    expect(alConfirmar).not.toHaveBeenCalled();
    expect(screen.queryByText('También lees con el grupo.')).toBeNull();
  });

  it('la pregunta se trae a la vista: suele salir donde se acababa la pantalla', () => {
    renderizar(
      <Desplazable>
        <Tramo>
          <Texto>Lo del final</Texto>
          <BotonConPregunta
            etiqueta="Salir"
            pregunta="Dejarán de verte."
            confirmar="Sí, salir"
            alConfirmar={() => undefined}
          />
        </Tramo>
      </Desplazable>,
    );
    const { mide, bajadas } = loQueSeDesplaza();
    mide();
    colocar('Lo del final', 800);
    pulsar('Salir');
    // Sale a 900 del principio, y la pantalla mide 600.
    colocar('Dejarán de verte.', 100);
    expect(bajadas.at(-1)).toBeGreaterThan(0);
  });

  it('cancelar deja todo como estaba', () => {
    const alConfirmar = montar();
    pulsar('Salir');
    pulsar('Cancelar');
    expect(alConfirmar).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Salir' })).toBeTruthy();
  });

  it('deshabilitado ni siquiera pregunta', () => {
    montar(true);
    pulsar('Salir');
    expect(screen.queryByText('Dejarán de verte.')).toBeNull();
  });
});

describe('Tramos', () => {
  const colores = () =>
    screen
      .getByRole('progressbar')
      .children.map((raya) =>
        typeof raya === 'string' ? null : estiloPlano(raya.props.style).backgroundColor,
      );

  it('de lo que no se hace por orden, están llenos los que se han hecho', () => {
    renderizar(<Tramos etiqueta="Lectura 4 de 5" total={5} hechos={new Set([2])} actual={4} />);
    const [una, dos, tres, cuatro, cinco] = colores();
    expect(una).toBe(tres);
    expect(una).toBe(cinco);
    expect(dos).not.toBe(una);
    expect(cuatro).not.toBe(una);
    expect(cuatro).not.toBe(dos);
  });

  it('por orden, los de antes', () => {
    renderizar(<Tramos etiqueta="Paso 3 de 3" total={3} hechos={2} actual={3} />);
    const [una, dos, tres] = colores();
    expect(una).toBe(dos);
    expect(tres).not.toBe(una);
  });

  it('con muchos no pinta una barra que diría que lo de antes está hecho', () => {
    renderizar(<Tramos etiqueta="Lectura 50 de 90" total={90} hechos={new Set()} actual={50} />);
    expect(screen.queryByRole('progressbar')).toBeNull();
  });
});

describe('BotonesDeCabecera', () => {
  it('lo que hay puesto se lee al lado del dibujo, y lo dice el lector de pantalla', () => {
    const alPulsar = jest.fn();
    renderizar(
      <BotonesDeCabecera
        botones={[
          { icono: 'etiqueta', etiqueta: 'Ver por partes', texto: 'Familia', alPulsar },
          { icono: 'buscar', etiqueta: 'Buscar', alPulsar: jest.fn() },
        ]}
      />,
    );

    const boton = screen.getByRole('button', { name: 'Ver por partes' });
    expect(within(boton).getByText('Familia')).toBeTruthy();
    expect(boton.props.accessibilityValue).toEqual({ text: 'Familia' });
    fireEvent.press(boton);
    expect(alPulsar).toHaveBeenCalledTimes(1);
  });
});

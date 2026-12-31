// Una lista de líneas que se escriben y se marcan: los puntos de una reunión, o los pasos de
// una predicación.
//
// O que solo se escriben, mientras se preparan (`sinMarcar`).
//
// Se escribe en la propia línea, como en un papel: tocarla basta para corregirla, y dejarla
// vacía la quita. Al terminar una se pasa a la siguiente, para apuntar varias seguidas.
import { Fragment, useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { CIRCULO, CirculoDeCasilla } from '@shared/components/Casilla';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { letraMaximaDe, Texto } from '@shared/components/Texto';
import { LARGO_DE_UN_PASO, MAXIMO_DE_PASOS, type Paso } from '@shared/services/contenido/lider';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import { registrarActividad } from '@shared/services/seguridad/actividad';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsListaPorMarcar {
  readonly pasos: readonly Paso[];
  /** Cada cambio, también a mitad de palabra: puede haber una línea todavía vacía. */
  readonly alCambiar: (pasos: readonly Paso[]) => void;
  /** Al marcar, al quitar y al dejar una línea: ya se puede guardar. Sin líneas vacías. */
  readonly alTerminar?: (pasos: readonly Paso[]) => void;
  /** Qué es cada línea: «Punto por tratar». Todo ya traducido por quien llama. */
  readonly campo: string;
  readonly anadir: string;
  readonly quitar: (texto: string) => string;
  /** Lo que se dice si no ha cabido todo lo que se ha pegado, y dónde ponerlo. */
  readonly noCabe: string;
  /**
   * Se prepara y todavía no hay nada que marcar: un punto en vez del círculo, que parecería
   * «elige cuáles», y cómo quitar cada una siempre a la vista.
   */
  readonly sinMarcar?: boolean;
  /** Lo que lleva cada línea debajo, a la altura de lo escrito: para cuándo es. */
  readonly bajoCada?: (paso: Paso) => ReactNode;
}

/** Lo que ocupa una línea respecto a su letra, si no se le dice otra cosa. */
const ALTO_DE_LETRA = 1.2;

/** Con lo que se empieza cada línea en un mensaje o una nota: «- », «• », «1. ». */
const VINETA = /^(?:[-–—*•·]\s*|\d{1,2}[.)]\s+)/;

/** Lo que se pega de otro sitio, línea a línea. Con una sola no hay nada que repartir. */
function lineasDe(escrito: string): readonly string[] {
  const lineas = escrito.split('\n').filter((linea) => linea.trim() !== '');
  return lineas.length < 2
    ? [escrito.replace(/\s*\n\s*/g, ' ')]
    : lineas.map((linea) => linea.trim().replace(VINETA, ''));
}

const nuevoPaso = (texto: string): Paso => ({ id: generarUuid(), texto, hecho: false });

export const sinVacios = (pasos: readonly Paso[]): readonly Paso[] =>
  pasos.map((paso) => ({ ...paso, texto: paso.texto.trim() })).filter(({ texto }) => texto !== '');

export function ListaPorMarcar({
  pasos,
  alCambiar,
  alTerminar,
  campo,
  anadir,
  quitar,
  noCabe,
  sinMarcar = false,
  bajoCada,
}: PropsListaPorMarcar) {
  const { espaciado } = useTema();
  /** La que se acaba de poner: es la única que se abre sola. */
  const [nueva, setNueva] = useState<string | null>(null);
  /** En la que se ha escrito algo que no cabía entero. */
  const [recortada, setRecortada] = useState<string | null>(null);

  const dejar = (cuales: readonly Paso[]): void => {
    alCambiar(cuales);
    alTerminar?.(sinVacios(cuales));
  };
  const ponerTras = (id: string | null): void => {
    if (pasos.length >= MAXIMO_DE_PASOS) return;
    const otro = nuevoPaso('');
    const tras = id === null ? pasos.length : pasos.findIndex((paso) => paso.id === id) + 1;
    setNueva(otro.id);
    alCambiar([...pasos.slice(0, tras), otro, ...pasos.slice(tras)]);
  };

  /** Pegar una lista entera deja cada línea en la suya. */
  const escribir = (id: string, escrito: string): void => {
    const lineas = lineasDe(escrito);
    const [primera = '', ...demas] = lineas.map((texto) => texto.slice(0, LARGO_DE_UN_PASO));
    const caben = demas.slice(0, MAXIMO_DE_PASOS - pasos.length);
    const cabeTodo =
      caben.length === demas.length && lineas.every(({ length }) => length <= LARGO_DE_UN_PASO);
    setRecortada(cabeTodo ? null : id);
    alCambiar(
      pasos.flatMap((paso) =>
        paso.id === id ? [{ ...paso, texto: primera }, ...caben.map(nuevoPaso)] : [paso],
      ),
    );
  };

  return (
    <View style={{ gap: espaciado.xs }}>
      {pasos.map((paso) => (
        <Fragment key={paso.id}>
          <Linea
            paso={paso}
            campo={campo}
            quitar={quitar(paso.texto)}
            recienPuesta={paso.id === nueva}
            sinMarcar={sinMarcar}
            alEscribir={(escrito) => escribir(paso.id, escrito)}
            alMarcar={() =>
              dejar(
                pasos.map((otro) => (otro.id === paso.id ? { ...otro, hecho: !otro.hecho } : otro)),
              )
            }
            alQuitar={() => dejar(pasos.filter(({ id }) => id !== paso.id))}
            alAcabar={() => {
              if (paso.texto.trim() !== '') ponerTras(paso.id);
            }}
            alSalir={() =>
              // Solo se quita la que se deja: la de al lado puede acabar de ponerse.
              dejar(paso.texto.trim() === '' ? pasos.filter(({ id }) => id !== paso.id) : pasos)
            }
          />
          {bajoCada === undefined ? null : (
            <View style={{ marginLeft: CIRCULO + espaciado.md }}>{bajoCada(paso)}</View>
          )}
          {/* Debajo de la suya: al final de una lista larga no se vería. */}
          {paso.id === recortada ? <Aviso clase="error" texto={noCabe} /> : null}
        </Fragment>
      ))}
      {pasos.length >= MAXIMO_DE_PASOS ? null : (
        <Pulsable
          onPress={() => ponerTras(null)}
          accessibilityRole="button"
          accessibilityLabel={anadir}
          estiloInterior={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: espaciado.md,
            minHeight: AREA_TACTIL_MINIMA,
          }}
        >
          <Anadir />
          <Texto nivel="boton" tono="acento">
            {anadir}
          </Texto>
        </Pulsable>
      )}
    </View>
  );
}

function Anadir() {
  const { colores } = useTema();
  return (
    <View style={{ width: CIRCULO, alignItems: 'center' }}>
      <Icono nombre="anadir" color={colores.acento} tamano={20} />
    </View>
  );
}

function Linea({
  paso: { texto, hecho },
  campo,
  quitar,
  recienPuesta,
  sinMarcar,
  alEscribir,
  alMarcar,
  alQuitar,
  alAcabar,
  alSalir,
}: {
  readonly paso: Paso;
  readonly campo: string;
  readonly quitar: string;
  readonly recienPuesta: boolean;
  readonly sinMarcar: boolean;
  readonly alEscribir: (escrito: string) => void;
  readonly alMarcar: () => void;
  readonly alQuitar: () => void;
  readonly alAcabar: () => void;
  readonly alSalir: () => void;
}) {
  const { colores, espaciado, esOscuro, tipografia } = useTema();
  const [escribiendo, setEscribiendo] = useState(false);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.md }}>
      {sinMarcar ? (
        <View style={styles.vineta}>
          <View style={[styles.punto, { backgroundColor: colores.acento }]} />
        </View>
      ) : (
        <Pulsable
          onPress={alMarcar}
          // Una línea sin nada no se puede haber hecho.
          disabled={texto.trim() === ''}
          accessibilityRole="checkbox"
          accessibilityLabel={texto === '' ? campo : texto}
          accessibilityState={{ checked: hecho }}
          estiloInterior={{ minHeight: AREA_TACTIL_MINIMA, justifyContent: 'center' }}
        >
          <CirculoDeCasilla marcado={hecho} />
        </Pulsable>
      )}
      <TextInput
        accessibilityLabel={campo}
        value={texto}
        onChangeText={(escrito) => {
          // Escribir es usar la aplicación, y las teclas no llegan como toques.
          registrarActividad();
          // Hay teclados que con «siguiente» añaden un salto en vez de avisar.
          if (escrito === `${texto}\n`) alAcabar();
          else alEscribir(escrito);
        }}
        placeholder={campo}
        placeholderTextColor={colores.textoTenue}
        // Lo de cada línea se recorta al repartirlo: aquí cortaría la lista que se pega.
        maxLength={LARGO_DE_UN_PASO * MAXIMO_DE_PASOS}
        maxFontSizeMultiplier={letraMaximaDe('texto')}
        keyboardAppearance={esOscuro ? 'dark' : 'light'}
        autoFocus={recienPuesta}
        // Lo largo baja de línea; terminar pasa a la siguiente.
        multiline
        scrollEnabled={false}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={alAcabar}
        onFocus={() => setEscribiendo(true)}
        onBlur={() => {
          setEscribiendo(false);
          alSalir();
        }}
        style={[
          styles.linea,
          {
            // Una sola línea queda a la altura de su círculo: en iPhone no se centra sola.
            paddingVertical:
              (AREA_TACTIL_MINIMA - tipografia.escala.texto.tamano * ALTO_DE_LETRA) / 2,
            fontFamily: tipografia.familias.texto,
            fontSize: tipografia.escala.texto.tamano,
            color: hecho ? colores.textoSecundario : colores.textoPrincipal,
          },
        ]}
      />
      {(escribiendo || sinMarcar) && texto !== '' ? (
        <Pulsable
          onPress={alQuitar}
          accessibilityRole="button"
          accessibilityLabel={quitar}
          estiloInterior={{
            minHeight: AREA_TACTIL_MINIMA,
            minWidth: AREA_TACTIL_MINIMA,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icono nombre="cerrar" color={colores.textoSecundario} tamano={18} />
        </Pulsable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  linea: { flex: 1, minHeight: AREA_TACTIL_MINIMA, textAlignVertical: 'center' },
  vineta: { width: CIRCULO, alignItems: 'center' },
  punto: { width: 6, height: 6, borderRadius: 3 },
});

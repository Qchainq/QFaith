// Contenedor común de pantalla: cabecera, áreas seguras, título, volver, lo que
// se hace desde arriba y lo que se queda fijo abajo. Garantiza que todas respiren igual
// y tengan la misma estructura (Documento 10: botón volver, título, acción principal).
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { NavigationRouteContext } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Keyboard,
  KeyboardAvoidingView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Aviso } from '@shared/components/Aviso';
import { BotonesDeCabecera, type BotonDeCabecera } from '@shared/components/BotonesDeCabecera';
import { Boton } from '@shared/components/Boton';
import { AIRE_ARRIBA, Cabecera, type AlPulsarTitulo } from '@shared/components/Cabecera';
import { CapaEncima, type Encima } from '@shared/components/CapaEncima';
import { Ficha } from '@shared/components/Ficha';
import { Cargando } from '@shared/components/Cargando';
import { Icono } from '@shared/components/Icono';
import { ContextoHuecos, type Huecos } from '@shared/components/huecos';
import { MenuDeCabecera, type AccionDeMenu } from '@shared/components/MenuDeCabecera';
import { Pulsable } from '@shared/components/Pulsable';
import { PreguntaDeSalida } from '@shared/components/PreguntaDeSalida';
import { letraMaximaDe, letraSinPartir, Texto } from '@shared/components/Texto';
import { useAtras } from '@shared/navigation/atras';
import { useGestoDeVolver } from '@shared/navigation/gestoDeVolver';
import { GuardiaDeRuta } from '@shared/navigation/GuardiaDeRuta';
import { ProveedorSalida, type Salir } from '@shared/navigation/salida';
import { useVolver } from '@shared/navigation/volver';
import { useMarco } from '@shared/state/estadoMarco';
import { letraQueCabe } from '@shared/theme/anchoDeLetra';
import {
  esCompacta,
  esLetraGrande,
  medidaDe,
  separacionDeLaBarra,
} from '@shared/theme/dimensiones';
import { ProveedorTono, SobreLaCabecera, useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, tipografia, type NombreTono } from '@shared/theme/tokens';

/**
 * `color`: la cabecera del módulo. `formulario`: se cierra con un aspa y se guarda arriba a
 * la derecha, sin pestañas debajo. `clara`: el título grande sin color detrás. `centrada`:
 * un paso dentro de otra cosa, con el título pequeño en medio.
 */
export type FormaDePantalla = 'color' | 'formulario' | 'clara' | 'centrada';

/**
 * Lo que tiene que medir la pantalla, con la letra de siempre, para que quepan en la misma
 * línea el aspa, el título más largo que hay y «Guardar».
 */
const ANCHO_CON_GUARDAR = 355;

/** El título que se toca: su flecha, y la letra con la que aún va en medio de verdad. */
const FLECHA = 16;
const LETRA_EN_MEDIO = 15;

export interface Guardar {
  /** Ya traducida por quien llama. Corta: comparte la línea con el título. */
  readonly etiqueta: string;
  readonly alPulsar: () => void;
  readonly cargando?: boolean;
  readonly deshabilitado?: boolean;
}

export interface PropsPantallaBase {
  readonly titulo: string;
  /**
   * El título se puede tocar para ver otra cosa: el mes, o el capítulo que se lee. `null` si
   * esta vez no la hay: se ve igual, sin la flecha.
   */
  readonly alPulsarTitulo?: AlPulsarTitulo | null;
  readonly forma?: FormaDePantalla;
  readonly descripcion?: string;
  /** La descripción dice quién puede leer lo que hay aquí. */
  readonly conCandado?: boolean;
  /**
   * En `color`, el título en la fila de los botones, y la cabecera baja. `grande`: a la
   * izquierda, con el selector a su derecha. `pequeno`: en medio, el de un paso entre dos.
   */
  readonly tituloEnLaFila?: 'grande' | 'pequeno';
  /**
   * Lo que no se mueve al desplazarse. Puesto encima de la lista, lo que sube
   * pasaría por detrás y se leerían las dos cosas a la vez.
   */
  readonly bajoElTitulo?: ReactNode;
  /** Lo mismo, pero ya fuera del color de la cabecera: en qué parte de la lista se está. */
  readonly bajoLaCabecera?: ReactNode;
  /**
   * Clave de i18n de lo último que se pulsó y no salió. No se desplaza con lo
   * demás: el botón puede estar al final de una lista larga, y un aviso que
   * queda fuera de la pantalla es como no darlo.
   */
  readonly fallo?: string | null;
  readonly children?: ReactNode;
  /** Mientras no hay nada que enseñar. Ya traducido por quien llama. */
  readonly mensajeCargando?: string;
  /**
   * A dónde vuelve la flecha. Sin decirlo, a la pantalla de antes si la hay.
   * Un formulario lo dice siempre: su «atrás» es la lista, no la portada.
   */
  readonly alVolver?: () => void;
  /** Mientras algo no se puede dejar a medias. */
  readonly volverInactivo?: boolean;
  /**
   * Hay algo escrito que se perdería al salir. Se pregunta antes, se salga por
   * donde se salga. Los botones propios que saquen de aquí van con
   * `BotonDeSalida`.
   */
  readonly sinGuardar?: boolean;
  /**
   * Se ha elegido salir sin guardar. No basta con enterarse de que la pantalla
   * se cierra: también se cierra sin que nadie lo decida.
   */
  readonly alDescartar?: () => void;
  /** Lo que se hace desde esta pantalla, arriba a la derecha. */
  readonly botones?: readonly BotonDeCabecera[];
  /** En cuál de varias cosas se está, y cómo cambiar a otra: la traducción de la Biblia. */
  readonly selector?: {
    /** Ya traducidas por quien llama. */
    readonly etiqueta: string;
    readonly nombre: string;
    readonly alPulsar: () => void;
  };
  /** Lo que se hace de vez en cuando, detrás de un «…». */
  readonly menu?: readonly AccionDeMenu[];
  /** En un formulario, en vez de los botones. */
  readonly guardar?: Guardar | undefined;
  /** En vez del título, entre los botones: el día de una entrada, o el campo de buscar. */
  readonly enMedio?: ReactNode;
  /** Se queda abajo, a la vista: lo que se ha venido a hacer aquí. */
  readonly pie?: ReactNode;
  /** El fondo es una hoja en blanco. */
  readonly enHoja?: boolean;
  readonly sinPestanas?: boolean;
  /** Un dibujo en la cabecera. Con él, se desplaza con lo demás: ocupa demasiado. */
  readonly dibujo?: {
    readonly alto: number;
    readonly pintado: ReactNode;
    /** Lo que deja a su izquierda para lo escrito, en puntos. */
    readonly libre?: number;
    /** De qué tono es, si no es el del módulo: sus botones, y su borde de arriba. */
    readonly tono?: NombreTono;
    readonly color?: string;
  };
  /**
   * Una cabecera suya, en vez de la del módulo. También se va con lo demás. `color` es el
   * de su borde de arriba: con él sigue detrás de la hora, y al tirar de la lista.
   */
  readonly propia?: { readonly pintada: ReactNode; readonly color: string };
  /**
   * La cabecera de siempre, pero que se va con lo demás al bajar, y arriba solo quedan sus
   * botones. Para lo que se viene a leer: con la letra grande, un título de dos renglones se
   * queda con media pantalla.
   */
  readonly cabeceraSeVa?: boolean;
  /** Se cierra con un aspa, y no con una flecha: no es un sitio, es algo que se responde. */
  readonly seCierra?: boolean;
  /** Sin el arco: lo que va bajo el título llega hasta el borde. */
  readonly sinArco?: boolean;
  /** Cuánto se mete lo primero en esa cabecera. */
  readonly montado?: number;
  /** Al lado del título, y otra línea debajo de la descripción: el Perfil. */
  readonly junto?: ReactNode;
  readonly bajoLaDescripcion?: ReactNode;
  /**
   * Algo que se abre sobre la pantalla sin salir de ella: lo que se escribía sigue
   * debajo. Volver atrás lo cierra.
   */
  readonly encima?: Encima | null;
}

export function PantallaBase({
  titulo,
  alPulsarTitulo,
  forma = 'color',
  descripcion,
  conCandado = false,
  tituloEnLaFila,
  bajoElTitulo,
  bajoLaCabecera,
  fallo = null,
  children,
  mensajeCargando,
  alVolver,
  volverInactivo = false,
  sinGuardar = false,
  alDescartar,
  botones: aLaVista = [],
  selector,
  menu = [],
  guardar,
  enMedio,
  pie,
  enHoja = false,
  sinPestanas = forma === 'formulario',
  dibujo,
  propia,
  cabeceraSeVa = false,
  seCierra = forma === 'formulario',
  sinArco = false,
  montado = 0,
  junto,
  bajoLaDescripcion,
  encima = null,
}: PropsPantallaBase) {
  const tema = useTema();
  const { colores, espaciado } = tema;
  const { t } = useTranslation();
  const margenes = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const volverDePila = useVolver();
  const volver = alVolver ?? volverDePila;
  const enRuta = useContext(NavigationRouteContext) !== undefined;

  const [conMenu, setConMenu] = useState(false);
  const todosLosBotones: readonly BotonDeCabecera[] =
    menu.length === 0
      ? aLaVista
      : [
          ...aLaVista,
          {
            icono: 'mas',
            etiqueta: t('comun.masOpciones'),
            alPulsar: () => {
              Keyboard.dismiss();
              setConMenu(true);
            },
          },
        ];

  // Lo que se iba a hacer al salir, mientras se pregunta.
  const [pendiente, setPendiente] = useState<(() => void) | null>(null);
  // Ya se ha decidido salir: la guardia de la ruta no vuelve a parar esa salida.
  const saliendo = useRef(false);
  const dejar = useCallback<Salir>((accion) => {
    saliendo.current = true;
    try {
      accion();
    } finally {
      saliendo.current = false;
    }
  }, []);
  const salir = useCallback<Salir>(
    (accion) => {
      if (!sinGuardar) {
        dejar(accion);
        return;
      }
      Keyboard.dismiss();
      setPendiente(() => accion);
    },
    [sinGuardar, dejar],
  );
  // Se guardó mientras se preguntaba: ya no hay nada que perder.
  if (pendiente !== null && !sinGuardar) setPendiente(null);

  const botones = todosLosBotones.map((boton) =>
    boton.saca === true ? { ...boton, alPulsar: () => salir(boton.alPulsar) } : boton,
  );

  const unPasoAtras = (): boolean => {
    if (pendiente !== null) setPendiente(null);
    else if (conMenu) setConMenu(false);
    else if (encima !== null) encima.alCerrar();
    else if (volver === null) return false;
    else if (!volverInactivo) salir(volver);
    return true;
  };
  useAtras(unPasoAtras);
  const gestoDeVolver = useGestoDeVolver(unPasoAtras);

  const deColor = forma === 'color';
  const delTema = tema.esOscuro ? 'light' : 'dark';
  useMarco({
    arriba: deColor ? colores.tonos[tema.tono].barraDeEstado : delTema,
    abajo: delTema,
    sinPestanas,
  });

  // Toda la adaptación al tamaño pasa por aquí, y por aquí pasan todas las
  // pantallas. Repartir la decisión por cada una acabaría con unas adaptadas
  // y otras no, que es peor que no adaptar ninguna: la incoherencia se nota.
  const medida = medidaDe(width, height);
  const { lateral } = medida;
  const compacta = esCompacta(medida);
  // La barra de pestañas flota sobre la pantalla. Lo que quedara detrás no se
  // podría pulsar. Fuera de las pestañas no hay barra, pero sí la franja del sistema.
  const barra = useContext(BottomTabBarHeightContext);
  const conBarra = barra !== undefined && !sinPestanas;
  const ocupadoAbajo = conBarra ? barra + separacionDeLaBarra(margenes.bottom) : margenes.bottom;
  const libreAbajo = ocupadoAbajo + espaciado.sm;
  // Lo que `Lista` y `Desplazable` dejan entre lo último y la barra.
  const aireSobreLaBarra = espaciado.sm + espaciado.md;
  const bajoLosBotones = margenes.top + AIRE_ARRIBA + AREA_TACTIL_MINIMA + espaciado.sm;

  // Mientras se carga no hay nada que desplazar, y la cabecera se queda en su sitio.
  const conLoDemas =
    (dibujo !== undefined || propia !== undefined || cabeceraSeVa) && children !== undefined;
  const tapada = pendiente !== null || encima !== null || conMenu;
  const fondo = enHoja ? colores.hoja : colores.fondo;
  const colorDeArriba =
    propia?.color ?? dibujo?.color ?? (deColor ? colores.tonos[tema.tono].cabecera : fondo);

  // Con el botón de guardar al lado, el título de en medio necesita sitio. Si no lo hay, por
  // un teléfono estrecho o una letra grande, baja a su propio renglón.
  const tituloDebajo = guardar !== undefined && width / fontScale < ANCHO_CON_GUARDAR;
  // En las del título en medio, lo que piden los de la derecha se deja también a la izquierda.
  const anchoDeLado = AREA_TACTIL_MINIMA * Math.max(1, botones.length);
  const alCerrar: BotonDeCabecera[] =
    volver === null
      ? []
      : [
          {
            icono: seCierra ? 'cerrar' : 'volver',
            etiqueta: t(seCierra ? 'comun.cerrar' : 'comun.volver'),
            alPulsar: () => salir(volver),
            inactivo: volverInactivo,
          },
        ];
  const elSelector =
    selector === undefined ? null : (
      <Ficha
        despliega
        enUnaLinea
        etiqueta={selector.etiqueta}
        nombre={selector.nombre}
        alPulsar={selector.alPulsar}
      />
    );
  // Con la letra grande no caben juntos, y cada uno va en su renglón.
  const selectorDebajo = elSelector !== null && esLetraGrande(fontScale);
  // El que se toca va en un renglón: «1 Tesalonicenses 5» partido no dice qué se lee. Primero
  // se encoge un poco; si no basta, se corre a la izquierda, donde solo está la flecha; y
  // después, lo que haga falta.
  const flecha = espaciado.xs + 2 + FLECHA;
  const letraConALaIzquierda = (izquierda: number): number =>
    letraQueCabe(
      titulo,
      width -
        2 * (lateral + espaciado.sm) -
        izquierda -
        anchoDeLado -
        (alPulsarTitulo ? flecha : 0),
      'titular',
    ) / Math.min(letraMaximaDe('subtitulo'), Math.max(1, fontScale));
  const seCorre =
    alPulsarTitulo !== undefined && letraConALaIzquierda(anchoDeLado) < LETRA_EN_MEDIO;
  const ladoDeVolver = seCorre ? AREA_TACTIL_MINIMA * alCerrar.length : anchoDeLado;
  const letraDelTitulo = Math.min(
    tipografia.escala.subtitulo.tamano,
    letraConALaIzquierda(ladoDeVolver),
  );
  const elQueSeToca = (rol?: 'header') => (
    <Texto
      nivel="subtitulo"
      serif
      accessibilityRole={rol}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.8}
      style={[styles.encoge, { fontSize: letraDelTitulo }]}
    >
      {titulo}
    </Texto>
  );
  // Tumbado, lo de debajo del título va a su lado: dos renglones se llevarían medio teléfono.
  const enElMismo = compacta && tituloEnLaFila === 'grande' && bajoElTitulo !== undefined;
  const alLado = enElMismo ? <View style={styles.ancho}>{bajoElTitulo}</View> : null;
  const conElTitulo = {
    grande: () => (
      <View style={{ gap: espaciado.sm }}>
        <View style={[styles.fila, { minHeight: AREA_TACTIL_MINIMA, gap: espaciado.md }]}>
          <BotonesDeCabecera botones={alCerrar} />
          <Texto nivel="tituloPrincipal" serif accessibilityRole="header">
            {titulo}
          </Texto>
          {selectorDebajo ? null : alLado}
          <View style={[styles.alFinal, { gap: espaciado.sm }]}>
            <BotonesDeCabecera botones={botones} />
            {selectorDebajo ? null : elSelector}
          </View>
        </View>
        {selectorDebajo ? (
          <View style={enElMismo ? [styles.fila, { gap: espaciado.md }] : styles.alPrincipio}>
            {alLado}
            {elSelector}
          </View>
        ) : null}
      </View>
    ),
    pequeno: () => (
      <View style={[styles.fila, { minHeight: AREA_TACTIL_MINIMA, gap: espaciado.sm }]}>
        <View style={[styles.lado, { minWidth: anchoDeLado }]}>
          <BotonesDeCabecera botones={alCerrar} />
        </View>
        <Texto
          nivel="subtitulo"
          accessibilityRole="header"
          numberOfLines={2}
          style={[styles.encoge, styles.centrado]}
        >
          {titulo}
        </Texto>
        <View style={[styles.lado, styles.derecha, { minWidth: anchoDeLado }]}>
          <BotonesDeCabecera botones={botones} />
        </View>
      </View>
    ),
  };
  const fila =
    tituloEnLaFila !== undefined ? (
      conElTitulo[tituloEnLaFila]()
    ) : alCerrar.length + botones.length === 0 &&
      enMedio === undefined &&
      selector === undefined ? undefined : (
      <View style={[styles.fila, { gap: espaciado.sm }]}>
        <BotonesDeCabecera botones={alCerrar} />
        {deColor && enMedio !== undefined ? <View style={styles.ancho}>{enMedio}</View> : null}
        {botones.length === 0 && selector === undefined ? null : (
          <View style={[styles.alFinal, { gap: espaciado.sm }]}>
            <BotonesDeCabecera botones={botones} />
            {elSelector}
          </View>
        )}
      </View>
    );

  const tituloEnMedio = (
    <View style={styles.medio}>
      {enMedio !== undefined ? (
        enMedio
      ) : alPulsarTitulo === null ? (
        elQueSeToca('header')
      ) : alPulsarTitulo !== undefined ? (
        <Pulsable
          onPress={alPulsarTitulo.alPulsar}
          // Sigue siendo el título: así se llega a él saltando de encabezado en encabezado. Que
          // se toca lo dicen la pista y si está abierto.
          accessibilityRole="header"
          accessibilityLabel={titulo}
          accessibilityHint={alPulsarTitulo.pista}
          accessibilityState={{ expanded: alPulsarTitulo.abierto }}
          estiloInterior={{
            minHeight: AREA_TACTIL_MINIMA,
            flexDirection: 'row',
            alignItems: 'center',
            gap: espaciado.xs + 2,
          }}
        >
          {elQueSeToca()}
          <Icono nombre="desplegar" color={colores.textoPrincipal} tamano={FLECHA} />
        </Pulsable>
      ) : (
        <Texto nivel="boton" accessibilityRole="header" numberOfLines={2} style={styles.centrado}>
          {titulo}
        </Texto>
      )}
    </View>
  );

  const enSuTono = (algo: ReactNode): ReactNode =>
    dibujo?.tono === undefined ? algo : <ProveedorTono tono={dibujo.tono}>{algo}</ProveedorTono>;
  const cabecera =
    propia !== undefined ? (
      propia.pintada
    ) : deColor ? (
      enSuTono(
        <Cabecera
          titulo={enMedio === undefined && tituloEnLaFila === undefined ? titulo : null}
          baja={tituloEnLaFila !== undefined}
          alPulsarTitulo={alPulsarTitulo ?? undefined}
          descripcion={descripcion}
          conCandado={conCandado}
          // Si se va con lo demás, los botones se quedan: aquí solo dejan su hueco.
          fila={conLoDemas && fila !== undefined && !compacta ? <View /> : fila}
          bajo={enElMismo ? undefined : bajoElTitulo}
          dibujo={dibujo?.pintado}
          {...(dibujo === undefined ? {} : { altoMinimo: dibujo.alto })}
          {...(dibujo?.libre === undefined ? {} : { anchoLibre: dibujo.libre })}
          montado={montado}
          junto={junto}
          bajoLaDescripcion={bajoLaDescripcion}
          conOla={tema.conOla && dibujo === undefined}
          compacta={compacta}
          sinArco={sinArco}
          arriba={margenes.top}
          lateral={lateral}
        />,
      )
    ) : (
      <View
        style={{
          paddingTop: margenes.top + AIRE_ARRIBA,
          paddingHorizontal: lateral,
          gap: espaciado.sm,
          zIndex: 1,
        }}
      >
        {forma === 'clara' && compacta ? (
          // En horizontal no se gasta un renglón en el título: es lo que falta para leer.
          <View style={[styles.fila, { gap: espaciado.sm }]}>
            <Texto nivel="tituloSecundario" serif accessibilityRole="header" style={styles.ancho}>
              {titulo}
            </Texto>
            <BotonesDeCabecera botones={botones} />
          </View>
        ) : forma === 'clara' ? (
          <>
            {conLoDemas && fila !== undefined ? <View style={styles.huecoDeFila} /> : fila}
            <Texto
              nivel="tituloPrincipal"
              serif
              accessibilityRole="header"
              maxFontSizeMultiplier={letraSinPartir(titulo, 'tituloPrincipal', width - 2 * lateral)}
            >
              {titulo}
            </Texto>
          </>
        ) : (
          <View style={[styles.fila, { gap: espaciado.sm }]}>
            <View style={[styles.lado, { minWidth: ladoDeVolver }]}>
              <BotonesDeCabecera botones={alCerrar} />
            </View>
            {tituloDebajo ? null : tituloEnMedio}
            <View style={[styles.lado, styles.derecha, { minWidth: anchoDeLado }]}>
              {guardar === undefined ? (
                <BotonesDeCabecera botones={botones} />
              ) : (
                <Boton
                  compacto
                  etiqueta={guardar.etiqueta}
                  onPress={guardar.alPulsar}
                  cargando={guardar.cargando ?? false}
                  deshabilitado={guardar.deshabilitado ?? false}
                  {...(tema.tono === 'dorado' ? { color: 'dorado' as const } : {})}
                />
              )}
            </View>
          </View>
        )}
        {forma !== 'clara' && tituloDebajo ? tituloEnMedio : null}
        {descripcion === undefined ? null : (
          <Texto nivel="nota" tono="secundario">
            {descripcion}
          </Texto>
        )}
        {bajoElTitulo}
      </View>
    );

  const reservado = pie === undefined ? libreAbajo : 0;
  const huecos = useMemo<Huecos>(() => ({ lateral, reservado }), [lateral, reservado]);
  // Solo la llevan las que tienen dibujo, y esas la pintan una vez: no hace falta recordarla.
  const conCabecera: Huecos = conLoDemas
    ? {
        ...huecos,
        cabecera,
        colorDeArriba,
        tapadoArriba: bajoLosBotones,
        montado: compacta ? 0 : montado,
      }
    : huecos;

  return (
    <View style={[styles.contenedor, { backgroundColor: fondo }]} {...gestoDeVolver}>
      {enRuta ? (
        <GuardiaDeRuta
          // Un formulario va dentro de la pantalla de la pila: sin esto, el
          // gesto de volver se saltaría su lista.
          cerrada={
            sinGuardar || volverInactivo || alVolver !== undefined || encima !== null || conMenu
          }
          alSalir={(seguir, esPasoAtras) => {
            if (saliendo.current) seguir();
            else if (conMenu && esPasoAtras) setConMenu(false);
            else if (encima !== null && esPasoAtras) encima.alCerrar();
            else if (!volverInactivo) salir(esPasoAtras ? (alVolver ?? seguir) : seguir);
          }}
        />
      ) : null}
      <KeyboardAvoidingView
        // Suma solo lo que el teclado tapa de verdad: si el sistema ya ha
        // encogido la ventana, no añade nada.
        behavior="padding"
        // El teclado tapa también la barra: sin descontarla quedaría un hueco.
        keyboardVerticalOffset={-ocupadoAbajo}
        style={styles.contenedor}
        // Con algo encima, el lector de pantalla no se pasea por detrás.
        accessibilityElementsHidden={tapada}
        importantForAccessibility={tapada ? 'no-hide-descendants' : 'auto'}
      >
        <View
          style={[
            styles.contenedor,
            // Con la letra grande la cabecera puede llevarse media pantalla. Si por eso no cabe
            // lo de abajo, que es lo que se está usando, cede ella y se queda a medias. Donde se
            // va con lo demás, sus botones se quedan: tampoco se tapan.
            pie === undefined
              ? null
              : {
                  minHeight: conLoDemas
                    ? bajoLosBotones
                    : Math.max(margenes.top + AIRE_ARRIBA, espaciado.ml),
                },
          ]}
        >
          {conLoDemas ? null : (
            <View
              style={[
                styles.fija,
                pie === undefined
                  ? null
                  : {
                      flexShrink: 1,
                      overflow: 'hidden',
                      // Hasta lo que se desplaza: cortada en su borde, perdería las sombras.
                      paddingBottom: espaciado.ml,
                      marginBottom: -espaciado.ml,
                    },
              ]}
            >
              <ContextoHuecos.Provider value={huecos}>{cabecera}</ContextoHuecos.Provider>
            </View>
          )}
          {bajoLaCabecera === undefined ? null : (
            <View
              style={{
                paddingTop: espaciado.sm + 2,
                paddingHorizontal: lateral,
                backgroundColor: fondo,
                zIndex: 1,
              }}
            >
              <ContextoHuecos.Provider value={huecos}>{bajoLaCabecera}</ContextoHuecos.Provider>
            </View>
          )}
          {fallo === null || conLoDemas ? null : (
            <View style={{ paddingTop: espaciado.md, paddingHorizontal: lateral, zIndex: 1 }}>
              <Aviso clase="error" texto={t(fallo)} />
            </View>
          )}

          <View
            style={[
              styles.cuerpo,
              {
                marginTop: conLoDemas ? 0 : espaciado.ml,
                paddingHorizontal: lateral,
                paddingBottom: reservado,
              },
            ]}
          >
            <ContextoHuecos.Provider value={conCabecera}>
              <ProveedorSalida value={salir}>
                {children ??
                  (mensajeCargando === undefined ? null : (
                    <View style={styles.cargando}>
                      <Cargando mensaje={mensajeCargando} />
                    </View>
                  ))}
              </ProveedorSalida>
            </ContextoHuecos.Provider>
            {deColor && bajoLaCabecera === undefined ? null : (
              // Sin color que lo tape, lo que sube se desvanece en vez de cortarse en seco.
              <LinearGradient
                colors={[fondo, `${fondo}00`]}
                style={{
                  position: 'absolute',
                  top: -espaciado.ml,
                  height: espaciado.ml - 4,
                  left: 0,
                  right: 0,
                  pointerEvents: 'none',
                }}
              />
            )}
            {conBarra && pie === undefined ? (
              // Se desvanece antes de llegar a la barra, y detrás de ella no asoma nada: medio
              // renglón por encima y otro medio por debajo parecen un fallo. Lo último de una
              // lista se queda por encima, en el aire que ya deja.
              <LinearGradient
                colors={[`${fondo}00`, fondo, fondo]}
                locations={[0, aireSobreLaBarra / (ocupadoAbajo + aireSobreLaBarra), 1]}
                style={{
                  position: 'absolute',
                  bottom: 0,
                  height: ocupadoAbajo + aireSobreLaBarra,
                  left: 0,
                  right: 0,
                  pointerEvents: 'none',
                }}
              />
            ) : null}
            {pie === undefined ? null : (
              // Lo mismo por abajo: lo que se lee no se corta a media línea.
              <LinearGradient
                colors={[`${fondo}00`, fondo]}
                style={{
                  position: 'absolute',
                  bottom: 0,
                  height: espaciado.ml,
                  left: 0,
                  right: 0,
                  pointerEvents: 'none',
                }}
              />
            )}
          </View>
        </View>

        {pie === undefined ? null : (
          <View
            style={{
              // Una hoja que aun así no quepa se encoge, y se desplaza por dentro.
              flexShrink: 1,
              gap: espaciado.sm + espaciado.xs,
              paddingTop: espaciado.sm,
              paddingHorizontal: lateral,
              paddingBottom: libreAbajo,
            }}
          >
            {fallo === null || !conLoDemas ? null : <Aviso clase="error" texto={t(fallo)} />}
            <ContextoHuecos.Provider value={huecos}>
              <ProveedorSalida value={salir}>{pie}</ProveedorSalida>
            </ContextoHuecos.Provider>
          </View>
        )}

        {conLoDemas ? (
          <>
            {fallo === null || pie !== undefined ? null : (
              // Arriba taparía el dibujo, o lo empujaría. Abajo se ve, se haya bajado o no.
              // Con un pie va dentro de él, que si no taparía su botón.
              <View
                style={{
                  position: 'absolute',
                  left: lateral,
                  right: lateral,
                  bottom: libreAbajo,
                  borderRadius: tema.radios.lg,
                  boxShadow: colores.sombraFlotante,
                }}
              >
                <Aviso clase="error" texto={t(fallo)} />
              </View>
            )}
            {/* La hora del teléfono, siempre sobre su color aunque la cabecera se haya ido. */}
            <View
              style={[
                styles.franja,
                {
                  height: margenes.top,
                  backgroundColor: colorDeArriba,
                },
              ]}
            />
            {fila === undefined || compacta ? null : (
              <View
                style={[
                  styles.franja,
                  { top: margenes.top + AIRE_ARRIBA, left: lateral, right: lateral },
                ]}
              >
                {deColor ? enSuTono(<SobreLaCabecera>{fila}</SobreLaCabecera>) : fila}
              </View>
            )}
          </>
        ) : null}
      </KeyboardAvoidingView>
      {encima === null ? null : (
        <CapaEncima
          {...encima}
          arriba={margenes.top + AIRE_ARRIBA}
          abajo={libreAbajo}
          lateral={lateral}
        />
      )}
      {conMenu ? (
        <MenuDeCabecera
          acciones={menu}
          alCerrar={() => setConMenu(false)}
          arriba={bajoLosBotones}
          abajo={libreAbajo}
          lateral={lateral}
        />
      ) : null}
      {pendiente === null ? null : (
        <PreguntaDeSalida
          alSeguir={() => setPendiente(null)}
          alSalir={() => {
            setPendiente(null);
            alDescartar?.();
            dejar(pendiente);
          }}
          arriba={margenes.top + AIRE_ARRIBA}
          abajo={ocupadoAbajo}
          lateral={lateral}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  huecoDeFila: { height: AREA_TACTIL_MINIMA },
  contenedor: { flex: 1 },
  // Por encima de lo que se desplaza.
  fija: { zIndex: 1, pointerEvents: 'box-none' },
  fila: { flexDirection: 'row', alignItems: 'center', pointerEvents: 'box-none' },
  // Aunque no haya flecha, los de la derecha se quedan en su esquina.
  alPrincipio: { flexDirection: 'row' },
  alFinal: { marginLeft: 'auto', flexShrink: 1, flexDirection: 'row', alignItems: 'center' },
  ancho: { flex: 1 },
  // Los dos lados miden lo mismo: así el título queda en medio de verdad.
  lado: { flexGrow: 1, flexBasis: 0, alignItems: 'flex-start' },
  derecha: { alignItems: 'flex-end' },
  encoge: { flexShrink: 1 },
  medio: { flexShrink: 1, alignItems: 'center' },
  centrado: { textAlign: 'center' },
  cuerpo: { flex: 1 },
  cargando: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  franja: { position: 'absolute', top: 0, left: 0, right: 0, pointerEvents: 'box-none' },
});

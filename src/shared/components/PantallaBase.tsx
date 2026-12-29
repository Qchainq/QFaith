// Contenedor común de pantalla: fondo del tema, áreas seguras, título, volver y
// la acción principal. Garantiza que todas respiren igual y tengan la misma
// estructura (Documento 10: botón volver, título, acción principal).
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
import { CapaEncima, type Encima } from '@shared/components/CapaEncima';
import { Cargando } from '@shared/components/Cargando';
import { ALTO_BOTON, Boton } from '@shared/components/Boton';
import { Fondo } from '@shared/components/Fondo';
import { ContextoHuecos, type Huecos } from '@shared/components/huecos';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Marca } from '@shared/components/Marca';
import { PreguntaDeSalida } from '@shared/components/PreguntaDeSalida';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useAtras } from '@shared/navigation/atras';
import { GuardiaDeRuta } from '@shared/navigation/GuardiaDeRuta';
import { ProveedorSalida, type Salir } from '@shared/navigation/salida';
import { useVolver } from '@shared/navigation/volver';
import { colorDelFondo } from '@shared/theme/degradado';
import { medidaDe, separacionDeLaBarra } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface AccionPrincipal {
  /** Ya traducida por quien llama. */
  readonly etiqueta: string;
  readonly icono?: NombreIcono;
  readonly alPulsar: () => void;
  readonly cargando?: boolean;
  /** Redondo y sin letras, para lo que ya se entiende con el dibujo: el «+» de la agenda. */
  readonly soloIcono?: NombreIcono;
}

/** Lo que se tiene a mano junto al título. La etiqueta la dice el lector de pantalla. */
export interface JuntoAlTitulo {
  readonly icono: NombreIcono;
  readonly etiqueta: string;
  readonly alPulsar: () => void;
}

const LADO_REDONDO = 60;

export interface PropsPantallaBase {
  readonly titulo: string;
  readonly descripcion?: string;
  /**
   * Lo que no se mueve al desplazarse. Puesto encima de la lista, lo que sube
   * pasaría por detrás y se leerían las dos cosas a la vez.
   */
  readonly bajoElTitulo?: ReactNode;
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
  /** El nombre de la aplicación encima del título. Solo antes de haber entrado. */
  readonly conMarca?: boolean;
  /** Flota sobre la lista, al alcance del pulgar. */
  readonly accion?: AccionPrincipal;
  readonly alLado?: JuntoAlTitulo | undefined;
  /**
   * Algo que se abre sobre la pantalla sin salir de ella: lo que se escribía sigue
   * debajo. Volver atrás lo cierra.
   */
  readonly encima?: Encima | null;
}

export function PantallaBase({
  titulo,
  descripcion,
  bajoElTitulo,
  fallo = null,
  children,
  mensajeCargando,
  alVolver,
  volverInactivo = false,
  sinGuardar = false,
  alDescartar,
  conMarca = false,
  accion,
  alLado,
  encima = null,
}: PropsPantallaBase) {
  const tema = useTema();
  const { t } = useTranslation();
  const margenes = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const volverDePila = useVolver();
  const volver = alVolver ?? volverDePila;
  const enRuta = useContext(NavigationRouteContext) !== undefined;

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

  useAtras(() => {
    if (pendiente !== null) setPendiente(null);
    else if (encima !== null) encima.alCerrar();
    else if (volver === null) return false;
    else if (!volverInactivo) salir(volver);
    return true;
  });
  // Toda la adaptación al tamaño pasa por aquí, y por aquí pasan todas las
  // pantallas. Repartir la decisión por cada una acabaría con unas adaptadas
  // y otras no, que es peor que no adaptar ninguna: la incoherencia se nota.
  const medida = medidaDe(width, height);
  // La barra de pestañas flota sobre la pantalla. Lo que quedara detrás no se
  // podría pulsar, y es donde vive la acción principal. Fuera de las pestañas
  // no hay barra, pero sí la franja del sistema.
  const barra = useContext(BottomTabBarHeightContext);
  const ocupadoAbajo =
    barra === undefined ? margenes.bottom : barra + separacionDeLaBarra(margenes.bottom);

  // Dónde empieza el cuerpo, para que lo que se desplaza se desvanezca al llegar
  // a la cabecera en vez de cortarse en seco.
  const [altoCabecera, setAltoCabecera] = useState<number | null>(null);
  const arriba = margenes.top + medida.margenSuperior;

  const lateral = medida.margenLateral;
  const reservado = ocupadoAbajo + tema.espaciado.sm;
  const altoAccion =
    accion === undefined ? 0 : accion.soloIcono === undefined ? ALTO_BOTON : LADO_REDONDO;
  const tapada = pendiente !== null || encima !== null;
  const huecos = useMemo<Huecos>(
    () => ({ lateral, reservado, accion: altoAccion === 0 ? 0 : altoAccion + tema.espaciado.md }),
    [lateral, reservado, altoAccion, tema],
  );

  return (
    <View style={[styles.contenedor, { backgroundColor: tema.colores.fondo }]}>
      <Fondo />
      {enRuta ? (
        <GuardiaDeRuta
          // Un formulario va dentro de la pantalla de la pila: sin esto, el
          // gesto de volver se saltaría su lista.
          cerrada={sinGuardar || volverInactivo || alVolver !== undefined || encima !== null}
          alSalir={(seguir, esPasoAtras) => {
            if (saliendo.current) seguir();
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
        style={[styles.contenedor, { paddingTop: arriba, paddingHorizontal: lateral }]}
        // Con algo encima, el lector de pantalla no se pasea por detrás.
        accessibilityElementsHidden={tapada}
        importantForAccessibility={tapada ? 'no-hide-descendants' : 'auto'}
      >
        <View style={[styles.contenedor, { paddingBottom: reservado }]}>
          <View
            style={[
              styles.columna,
              { maxWidth: medida.anchoDeContenido },
              // Centrada solo cuando sobra sitio. En una tableta, el texto pegado
              // al borde izquierdo con medio metro de fondo vacío a la derecha es
              // justo «estirar la interfaz móvil sin adaptación».
              medida.seCentra ? styles.centrada : null,
            ]}
          >
            {conMarca ? (
              <View style={{ marginBottom: tema.espaciado.xl }}>
                <Marca />
              </View>
            ) : null}
            <View style={[styles.cabecera, { gap: tema.espaciado.sm + tema.espaciado.xs }]}>
              {volver === null ? null : (
                <BotonDeCabecera
                  icono="volver"
                  etiqueta={t('comun.volver')}
                  alPulsar={() => salir(volver)}
                  inactivo={volverInactivo}
                />
              )}
              <Texto
                nivel={volver === null ? 'tituloPrincipal' : 'tituloSecundario'}
                espiritual
                accessibilityRole="header"
                style={styles.titulo}
              >
                {titulo}
              </Texto>
              {alLado === undefined ? null : (
                <View style={styles.alFinal}>
                  <BotonDeCabecera {...alLado} />
                </View>
              )}
            </View>
            {descripcion === undefined ? null : (
              <Texto nivel="nota" tono="secundario" style={{ marginTop: tema.espaciado.sm }}>
                {descripcion}
              </Texto>
            )}

            {bajoElTitulo === undefined || bajoElTitulo === null ? null : (
              <View style={[styles.fijo, { marginTop: tema.espaciado.md }]}>
                <ContextoHuecos.Provider value={huecos}>{bajoElTitulo}</ContextoHuecos.Provider>
              </View>
            )}

            {fallo === null ? null : (
              <View style={[styles.fijo, { marginTop: tema.espaciado.md }]}>
                <Aviso clase="error" texto={t(fallo)} />
              </View>
            )}

            <View
              style={[styles.cuerpo, { marginTop: tema.espaciado.ml }]}
              onLayout={({ nativeEvent }) => setAltoCabecera(nativeEvent.layout.y)}
            >
              <ContextoHuecos.Provider value={huecos}>
                <ProveedorSalida value={salir}>
                  {children ??
                    (mensajeCargando === undefined ? null : (
                      <View style={styles.cargando}>
                        <Cargando mensaje={mensajeCargando} />
                      </View>
                    ))}
                </ProveedorSalida>
              </ContextoHuecos.Provider>
              {altoCabecera === null ? null : (
                <LinearGradient
                  colors={[
                    colorDelFondo(tema.colores.degradadoFondo, (arriba + altoCabecera) / height),
                    colorDelFondo(tema.colores.degradadoFondo, (arriba + altoCabecera) / height, 0),
                  ]}
                  style={{
                    position: 'absolute',
                    // Justo el hueco que `Desplazable` y `Lista` dejan encima de
                    // lo primero: quieto no tapa nada.
                    top: -tema.espaciado.md,
                    height: tema.espaciado.md,
                    left: -lateral,
                    right: -lateral,
                    pointerEvents: 'none',
                  }}
                />
              )}
            </View>
          </View>

          {accion === undefined ? null : (
            <View
              style={[
                styles.accion,
                { bottom: reservado + tema.espaciado.sm, maxWidth: medida.anchoDeContenido },
                medida.seCentra ? styles.centrada : null,
              ]}
            >
              {accion.soloIcono === undefined ? (
                <Boton
                  etiqueta={accion.etiqueta}
                  onPress={accion.alPulsar}
                  {...(accion.icono === undefined ? {} : { icono: accion.icono })}
                  {...(accion.cargando === undefined ? {} : { cargando: accion.cargando })}
                />
              ) : (
                <Pulsable
                  onPress={accion.alPulsar}
                  accessibilityLabel={accion.etiqueta}
                  estiloInterior={{
                    width: LADO_REDONDO,
                    height: LADO_REDONDO,
                    borderRadius: tema.radios.completo,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: tema.colores.acento,
                    boxShadow: tema.colores.sombraBoton,
                  }}
                >
                  <Icono
                    nombre={accion.soloIcono}
                    color={tema.colores.acentoContraste}
                    tamano={28}
                  />
                </Pulsable>
              )}
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
      {encima === null ? null : (
        <CapaEncima
          {...encima}
          arriba={arriba}
          abajo={reservado}
          lateral={lateral}
          anchoMaximo={medida.anchoDeContenido}
        />
      )}
      {pendiente === null ? null : (
        <PreguntaDeSalida
          alSeguir={() => setPendiente(null)}
          alSalir={() => {
            setPendiente(null);
            alDescartar?.();
            dejar(pendiente);
          }}
          abajo={ocupadoAbajo}
          lateral={lateral}
          anchoMaximo={medida.anchoDeContenido}
        />
      )}
    </View>
  );
}

function BotonDeCabecera({
  icono,
  etiqueta,
  alPulsar,
  inactivo = false,
}: JuntoAlTitulo & { readonly inactivo?: boolean }) {
  const tema = useTema();
  return (
    <Pulsable
      onPress={alPulsar}
      disabled={inactivo}
      accessibilityLabel={etiqueta}
      accessibilityState={{ disabled: inactivo }}
      estiloInterior={[
        styles.deCabecera,
        {
          borderRadius: tema.radios.completo,
          borderColor: tema.colores.cristalBorde,
          backgroundColor: tema.colores.cristal,
          boxShadow: tema.colores.sombraTarjeta,
          opacity: inactivo ? 0.5 : 1,
        },
      ]}
    >
      <Icono nombre={icono} color={tema.colores.textoPrincipal} tamano={22} />
    </Pulsable>
  );
}

const styles = StyleSheet.create({
  contenedor: { flex: 1 },
  columna: { flex: 1, width: '100%' },
  centrada: { alignSelf: 'center' },
  // Por encima del desvanecido, que si no recortaría la sombra del botón.
  cabecera: { flexDirection: 'row', alignItems: 'center', zIndex: 1 },
  fijo: { zIndex: 1 },
  titulo: { flexShrink: 1 },
  // Aunque el título ocupe varias líneas, se queda en su esquina.
  alFinal: { marginLeft: 'auto' },
  deCabecera: {
    width: AREA_TACTIL_MINIMA,
    height: AREA_TACTIL_MINIMA,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cuerpo: { flex: 1 },
  cargando: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // Solo ocupa lo que mide el botón: a su lado, la lista se sigue pudiendo tocar.
  accion: {
    position: 'absolute',
    right: 0,
    width: '100%',
    alignItems: 'flex-end',
    pointerEvents: 'box-none',
  },
});

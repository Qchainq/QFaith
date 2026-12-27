// Contenedor común de pantalla: fondo del tema, áreas seguras, título, volver y
// la acción principal. Garantiza que todas respiren igual y tengan la misma
// estructura (Documento 10: botón volver, título, acción principal).
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { LinearGradient } from 'expo-linear-gradient';
import { useContext, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ALTO_BOTON, Boton } from '@shared/components/Boton';
import { Fondo } from '@shared/components/Fondo';
import { ContextoHuecos, type Huecos } from '@shared/components/huecos';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Marca } from '@shared/components/Marca';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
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
}

export interface PropsPantallaBase {
  readonly titulo: string;
  readonly descripcion?: string;
  /**
   * Lo que no se mueve al desplazarse. Puesto encima de la lista, lo que sube
   * pasaría por detrás y se leerían las dos cosas a la vez.
   */
  readonly bajoElTitulo?: ReactNode;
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
  /** El nombre de la aplicación encima del título. Solo antes de haber entrado. */
  readonly conMarca?: boolean;
  /** Flota sobre la lista, al alcance del pulgar. */
  readonly accion?: AccionPrincipal;
}

export function PantallaBase({
  titulo,
  descripcion,
  bajoElTitulo,
  children,
  mensajeCargando,
  alVolver,
  volverInactivo = false,
  conMarca = false,
  accion,
}: PropsPantallaBase) {
  const tema = useTema();
  const { t } = useTranslation();
  const margenes = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const volverDePila = useVolver();
  const volver = alVolver ?? volverDePila;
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
  const hayAccion = accion !== undefined;
  const huecos = useMemo<Huecos>(
    () => ({ lateral, reservado, accion: hayAccion ? ALTO_BOTON + tema.espaciado.md : 0 }),
    [lateral, reservado, hayAccion, tema],
  );

  return (
    <View style={[styles.contenedor, { backgroundColor: tema.colores.fondo }]}>
      <Fondo />
      <KeyboardAvoidingView
        // Suma solo lo que el teclado tapa de verdad: si el sistema ya ha
        // encogido la ventana, no añade nada.
        behavior="padding"
        // El teclado tapa también la barra: sin descontarla quedaría un hueco.
        keyboardVerticalOffset={-ocupadoAbajo}
        style={[styles.contenedor, { paddingTop: arriba, paddingHorizontal: lateral }]}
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
                <Pulsable
                  onPress={volver}
                  disabled={volverInactivo}
                  accessibilityLabel={t('comun.volver')}
                  accessibilityState={{ disabled: volverInactivo }}
                  estiloInterior={[
                    styles.volver,
                    {
                      borderRadius: tema.radios.completo,
                      borderColor: tema.colores.cristalBorde,
                      backgroundColor: tema.colores.cristal,
                      boxShadow: tema.colores.sombraTarjeta,
                      opacity: volverInactivo ? 0.5 : 1,
                    },
                  ]}
                >
                  <Icono nombre="volver" color={tema.colores.textoPrincipal} tamano={22} />
                </Pulsable>
              )}
              <Texto
                nivel={volver === null ? 'tituloPrincipal' : 'tituloSecundario'}
                espiritual
                accessibilityRole="header"
                style={styles.titulo}
              >
                {titulo}
              </Texto>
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

            <View
              style={[styles.cuerpo, { marginTop: tema.espaciado.ml }]}
              onLayout={({ nativeEvent }) => setAltoCabecera(nativeEvent.layout.y)}
            >
              <ContextoHuecos.Provider value={huecos}>
                {children ??
                  (mensajeCargando === undefined ? null : (
                    <View style={[styles.cargando, { gap: tema.espaciado.md }]}>
                      <ActivityIndicator color={tema.colores.acento} accessibilityElementsHidden />
                      <Texto nivel="nota" tono="secundario">
                        {mensajeCargando}
                      </Texto>
                    </View>
                  ))}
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
              <Boton
                etiqueta={accion.etiqueta}
                onPress={accion.alPulsar}
                {...(accion.icono === undefined ? {} : { icono: accion.icono })}
                {...(accion.cargando === undefined ? {} : { cargando: accion.cargando })}
              />
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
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
  volver: {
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

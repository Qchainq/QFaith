// Lo que se ve cuando algo no se puede dibujar.
//
// Sin esto React quita todo lo que había, y la aplicación se queda en blanco o se cierra. Hay
// una red alrededor de cada pantalla, para que las demás y la barra sigan en su sitio, y otra
// alrededor de todo, por si lo que falla está más arriba.
//
// Del fallo no se enseña, ni se apunta, ni se manda nada: puede llevar dentro lo que la
// persona escribió (invariante 2).
import { useQueryClient } from '@tanstack/react-query';
import { Component, useCallback, useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useALaVista } from '@shared/navigation/atras';
import { useEstaDelante } from '@shared/navigation/delante';
import { bloquear } from '@shared/services/keys/servicioClaves';
import { useEstadoSesion } from '@shared/state/estadoSesion';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';
import { medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';

/**
 * React Native escribe en el registro del teléfono el error que recoge una red, también en
 * producción y sin que se le pueda decir que no. Lo escribe después de pasar por aquí, así
 * que le llega vacío: queda su tipo y en qué componente fue.
 *
 * En desarrollo se deja entero. Ahí no hay datos de nadie, y sin él no se podría arreglar.
 */
function vaciar(error: unknown): void {
  if (__DEV__ || !(error instanceof Error)) return;
  try {
    // La causa, y lo que cada clase de error lleve además.
    for (const campo of Object.getOwnPropertyNames(error)) {
      if (campo !== 'name') Reflect.deleteProperty(error, campo);
    }
    error.message = '';
    // Empieza repitiendo el mensaje.
    error.stack = '';
  } catch {
    // No se deja cambiar. Peor sería que fallara también esto.
  }
}

interface PropsRed {
  readonly children: ReactNode;
  /** Lo que se ha pedido abrir aquí. Si se pide otra cosa, se intenta con ella. */
  readonly pedido?: unknown;
  readonly enSuLugar: (caida: Caida) => ReactNode;
}

interface Caida {
  /** Ya se había vuelto a intentar. */
  readonly otraVez: boolean;
  readonly volverAIntentar: () => void;
}

interface EstadoRed {
  readonly caida: boolean;
  readonly otraVez: boolean;
  readonly pedido: unknown;
}

/**
 * Solo se vuelve a intentar cuando alguien lo pide: hacerlo sola, con algo que falla siempre,
 * sería un bucle.
 */
class Red extends Component<PropsRed, EstadoRed> {
  override state: EstadoRed = { caida: false, otraVez: false, pedido: this.props.pedido };

  static getDerivedStateFromError(error: unknown): Partial<EstadoRed> {
    vaciar(error);
    return { caida: true };
  }

  static getDerivedStateFromProps(
    { pedido }: PropsRed,
    estado: EstadoRed,
  ): Partial<EstadoRed> | null {
    return pedido === estado.pedido ? null : { pedido, caida: false, otraVez: false };
  }

  private readonly volverAIntentar = (): void => this.setState({ caida: false, otraVez: true });

  override render(): ReactNode {
    const { caida, otraVez } = this.state;
    if (!caida) return this.props.children;
    return this.props.enSuLugar({ otraVez, volverAIntentar: this.volverAIntentar });
  }
}

/** La segunda vez lo dice distinto: si no, parecería que el botón no hace nada. */
function LoQuePasa({ otraVez }: Pick<Caida, 'otraVez'>) {
  const { t } = useTranslation();
  const titulo = t('rescate.titulo');
  const mensaje = t(otraVez ? 'rescate.otraVez' : 'rescate.texto');

  // Cambia todo lo que hay delante, y quien no lo ve no se enteraría. Pero solo si está
  // delante: debajo del bloqueo, o en otra pestaña, hablaría de algo que no se ve.
  const delante = useEstaDelante();
  const seVe = useALaVista() && delante;
  useEffect(() => {
    if (seVe) AccessibilityInfo.announceForAccessibility(`${titulo}. ${mensaje}`);
  }, [seVe, titulo, mensaje]);

  return <EstadoVacio icono="aviso" tinte="neutro" titulo={titulo} mensaje={mensaje} />;
}

export interface PropsRescateDePantalla {
  /** El de la pantalla, ya traducido. */
  readonly titulo: string | undefined;
  /** Con qué se ha abierto. */
  readonly pedido: unknown;
  readonly children: ReactNode;
}

/** Alrededor de una pantalla. Si está en una pila, la flecha de arriba vuelve a la de antes. */
export function RescateDePantalla({ titulo, pedido, children }: PropsRescateDePantalla) {
  const { t } = useTranslation();
  return (
    <Red
      pedido={pedido}
      enSuLugar={({ otraVez, volverAIntentar }) => (
        <PantallaBase
          titulo={titulo ?? t('comun.marca')}
          // Abajo y fijo: con la letra grande, detrás del texto no se vería.
          pie={<Boton etiqueta={t('comun.reintentar')} onPress={volverAIntentar} />}
        >
          <Desplazable>
            <LoQuePasa otraVez={otraVez} />
          </Desplazable>
        </PantallaBase>
      )}
    >
      {children}
    </Red>
  );
}

/**
 * Alrededor de todo. Se empieza otra vez como al abrir la aplicación, y eso incluye el
 * bloqueo: quien lo tenga puesto pasa por él.
 */
export function RescateDeRaiz({ children }: { readonly children: ReactNode }) {
  const consultas = useQueryClient();

  // Lo mismo que si se hubiera cerrado: ni claves, ni lo ya descifrado, ni quién estaba. No
  // vale `bloquearSesion`, que deja con qué reabrir una sesión que ya no está montada.
  const cerrarTodo = useCallback((): void => {
    useEstadoSesion.setState({ fase: 'comprobando', usuario: null, dispositivoId: null });
    bloquear();
    consultas.clear();
    useEstadoSincronizacion.getState().reiniciar();
  }, [consultas]);

  return (
    <Red
      enSuLugar={({ otraVez, volverAIntentar }) => (
        <AplicacionCaida
          otraVez={otraVez}
          cerrarTodo={cerrarTodo}
          alAbrirOtraVez={() => {
            // Otra vez: algo que estuviera a medias ha podido abrir la sesión entretanto.
            cerrarTodo();
            volverAIntentar();
          }}
        />
      )}
    >
      {children}
    </Red>
  );
}

/** Sin `PantallaBase`: si es ella la que falla, esto es lo único que queda. */
function AplicacionCaida({
  otraVez,
  cerrarTodo,
  alAbrirOtraVez,
}: {
  readonly otraVez: boolean;
  readonly cerrarTodo: () => void;
  readonly alAbrirOtraVez: () => void;
}) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const margenes = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { lateral } = medidaDe(width, height);

  // Ya no está quien bloquea por inactividad, así que se cierra en cuanto esto se ve y no al
  // pulsar. Y aquí, no en `componentDidCatch`: los formularios guardan lo último que se
  // escribió al quitarse, que es justo antes de esto, y necesitan las claves.
  useEffect(cerrarTodo, [cerrarTodo]);

  return (
    <View style={{ flex: 1, paddingTop: margenes.top }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: lateral }}
      >
        <LoQuePasa otraVez={otraVez} />
      </ScrollView>
      <View
        style={{
          paddingTop: espaciado.sm,
          paddingHorizontal: lateral,
          paddingBottom: Math.max(margenes.bottom, espaciado.ml),
        }}
      >
        <Boton etiqueta={t('rescate.abrir')} onPress={alAbrirOtraVez} />
      </View>
    </View>
  );
}

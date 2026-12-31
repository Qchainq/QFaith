// Una línea que lleva a otra pantalla o hace algo, dentro de un `GrupoFilas`.
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Renglon, type PropsRenglon } from '@shared/components/Renglon';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsFila extends PropsRenglon {
  /** Sin esto solo se lee. */
  readonly alPulsar?: () => void;
  /** Un aspa al final, para quitarla de donde está. */
  readonly quitar?: { readonly nombre: string; readonly alPulsar: () => void };
  readonly deshabilitada?: boolean;
  /** En una lista para elegir una: si es la que está puesta. */
  readonly elegida?: boolean;
  /**
   * El detalle se lee con el título, y no como una pista, que se puede tener apagada: es la hora, o
   * algo sin lo que el título no dice bastante.
   */
  readonly detalleEnElNombre?: boolean;
}

export function Fila({
  alPulsar,
  quitar,
  deshabilitada = false,
  elegida,
  detalleEnElNombre = false,
  ...renglon
}: PropsFila) {
  const tema = useTema();
  const { titulo, detalle } = renglon;
  const todoSeguido = detalleEnElNombre && detalle !== undefined;
  const cuerpo =
    alPulsar === undefined ? (
      <View style={{ flex: quitar === undefined ? undefined : 1 }}>
        <Renglon {...renglon} />
      </View>
    ) : (
      <Pulsable
        onPress={alPulsar}
        disabled={deshabilitada}
        accessibilityLabel={todoSeguido ? `${titulo}. ${detalle}` : titulo}
        accessibilityState={{
          disabled: deshabilitada,
          ...(elegida === undefined ? {} : { selected: elegida }),
        }}
        // Un nombre que se tapa al leerlo entero no ayuda: el detalle va aparte.
        {...(detalle === undefined || todoSeguido ? {} : { accessibilityHint: detalle })}
        {...(renglon.valor === undefined ? {} : { accessibilityValue: { text: renglon.valor } })}
        estiloInterior={{ opacity: deshabilitada ? 0.5 : 1 }}
        {...(quitar === undefined ? {} : { estilo: { flex: 1 } })}
      >
        <Renglon
          {...renglon}
          fin={renglon.fin ?? <Icono nombre="seguir" color={tema.colores.textoTenue} tamano={20} />}
        />
      </Pulsable>
    );
  if (quitar === undefined) return cuerpo;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {cuerpo}
      <Pulsable
        onPress={quitar.alPulsar}
        accessibilityLabel={quitar.nombre}
        estiloInterior={{
          minHeight: AREA_TACTIL_MINIMA,
          minWidth: AREA_TACTIL_MINIMA,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icono nombre="cerrar" color={tema.colores.textoTenue} tamano={18} />
      </Pulsable>
    </View>
  );
}

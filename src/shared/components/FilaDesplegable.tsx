// Una línea que dice cómo está algo y que, al tocarla, se abre ahí mismo para cambiarlo.
//
// Dentro de un `GrupoFilas`. Abre una sola a la vez quien la usa: con dos abiertas, lo que
// se está cambiando se va de la pantalla.
import { useContext, useRef, type ReactNode } from 'react';
import { Keyboard, View } from 'react-native';

import { ContextoTraerALaVista, Tramo } from '@shared/components/Desplazable';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsFilaDesplegable {
  readonly icono: NombreIcono;
  /** Qué es, para el lector de pantalla: a la vista lo dice el icono. */
  readonly nombre: string;
  /** Cómo está ahora. */
  readonly valor: string;
  /** Debajo, en pequeño: cuánto dura un plan. */
  readonly detalle?: string | undefined;
  /** No tiene nada puesto: se escribe más flojo. */
  readonly vacia?: boolean;
  readonly abierta: boolean;
  readonly alAlternar: () => void;
  readonly children: ReactNode;
}

/** Va en un `GrupoFilas` que sea hijo directo de `Desplazable` o de un `Tramo`. */
export function FilaDesplegable({
  icono,
  nombre,
  valor,
  detalle,
  vacia = false,
  abierta,
  alAlternar,
  children,
}: PropsFilaDesplegable) {
  const tema = useTema();
  const traerALaVista = useContext(ContextoTraerALaVista);
  const recienAbierta = useRef(false);

  return (
    // Lo de dentro puede abrir algo más, y para traerlo hay que saber a qué altura está.
    <Tramo
      alColocar={({ nativeEvent: { layout } }) => {
        // Solo al abrirla: después se está eligiendo, y no se mueve bajo el dedo.
        if (!recienAbierta.current) return;
        recienAbierta.current = false;
        traerALaVista?.(layout);
      }}
    >
      <Pulsable
        onPress={() => {
          Keyboard.dismiss();
          recienAbierta.current = !abierta;
          alAlternar();
        }}
        // «Aviso: 30 minutos antes» ya dice de qué es: con el nombre delante se oiría dos veces.
        accessibilityLabel={valor.startsWith(nombre) ? valor : `${nombre}: ${valor}`}
        accessibilityState={{ expanded: abierta }}
        {...(detalle === undefined ? {} : { accessibilityHint: detalle })}
        estiloInterior={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: tema.espaciado.md,
          minHeight: AREA_TACTIL_MINIMA + tema.espaciado.xs,
          paddingVertical: tema.espaciado.sm,
        }}
      >
        <Icono
          nombre={icono}
          color={vacia ? tema.colores.textoTenue : tema.colores.acento}
          tamano={20}
        />
        <View style={{ flex: 1 }}>
          <Texto tono={vacia ? 'tenue' : 'principal'}>{valor}</Texto>
          {detalle === undefined ? null : (
            <Texto nivel="nota" tono="secundario">
              {detalle}
            </Texto>
          )}
        </View>
        <Icono
          nombre={abierta ? 'plegar' : 'desplegar'}
          color={tema.colores.textoTenue}
          tamano={20}
        />
      </Pulsable>
      {abierta ? (
        <Tramo style={{ gap: tema.espaciado.md, paddingBottom: tema.espaciado.md }}>
          {children}
        </Tramo>
      ) : null}
    </Tramo>
  );
}

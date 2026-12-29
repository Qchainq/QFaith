// Elegir una entre pocas, cuando de cada una hay que decir algo más que su nombre.
import { View } from 'react-native';

import { Pulsable } from '@shared/components/Pulsable';
import { Rotulo } from '@shared/components/Rotulo';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

export interface Eleccion<T> {
  readonly valor: T;
  /** Ya traducidos por quien llama. */
  readonly titulo: string;
  readonly detalle?: string | undefined;
}

export interface PropsElecciones<T> {
  readonly titulo: string;
  readonly opciones: readonly Eleccion<T>[];
  /** `null` si todavía no se ha elegido ninguna. */
  readonly valor: T | null;
  readonly alElegir: (valor: T) => void;
  readonly deshabilitado?: boolean;
}

const LADO = 24;

export function Elecciones<T extends string>({
  titulo,
  opciones,
  valor,
  alElegir,
  deshabilitado = false,
}: PropsElecciones<T>) {
  const { colores, espaciado, radios } = useTema();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={titulo} style={{ gap: espaciado.sm }}>
      <Rotulo texto={titulo} />
      {opciones.map((opcion) => {
        const elegida = opcion.valor === valor;
        return (
          <Pulsable
            key={opcion.valor}
            onPress={() => alElegir(opcion.valor)}
            disabled={deshabilitado}
            accessibilityRole="radio"
            accessibilityLabel={
              opcion.detalle === undefined ? opcion.titulo : `${opcion.titulo}, ${opcion.detalle}`
            }
            accessibilityState={{ checked: elegida, disabled: deshabilitado }}
            estiloInterior={{
              minHeight: 68,
              flexDirection: 'row',
              alignItems: 'center',
              gap: espaciado.md - 2,
              paddingHorizontal: espaciado.md,
              paddingVertical: espaciado.sm + espaciado.xs,
              borderRadius: radios.lg - 2,
              // Siempre ocupa lo mismo: al elegir no se mueve nada.
              borderWidth: 2,
              borderColor: elegida ? colores.acento : colores.fondoElevado,
              backgroundColor: colores.fondoElevado,
              boxShadow: colores.sombraTarjeta,
              opacity: deshabilitado ? 0.5 : 1,
            }}
          >
            <View
              style={{
                width: LADO,
                height: LADO,
                borderRadius: radios.completo,
                alignItems: 'center',
                justifyContent: 'center',
                ...(elegida
                  ? { backgroundColor: colores.relleno }
                  : { borderWidth: 1.75, borderColor: colores.textoTenue }),
              }}
            >
              {elegida ? (
                <View
                  style={{
                    width: LADO / 2.6,
                    height: LADO / 2.6,
                    borderRadius: radios.completo,
                    backgroundColor: colores.sobreRelleno,
                  }}
                />
              ) : null}
            </View>
            <View style={{ flex: 1, gap: 1 }}>
              <Texto nivel="boton">{opcion.titulo}</Texto>
              {opcion.detalle === undefined ? null : (
                <Texto nivel="nota" tono="secundario">
                  {opcion.detalle}
                </Texto>
              )}
            </View>
          </Pulsable>
        );
      })}
    </View>
  );
}

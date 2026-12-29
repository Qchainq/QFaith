// La inicial de la persona, a falta de una foto que no se le ha pedido.
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

const LADOS = { normal: 44, grande: 68 } as const;

export interface PropsMonograma {
  /** Sin saberlo, una silueta. */
  readonly nombre: string | null;
  readonly tamano?: keyof typeof LADOS;
  readonly tinte?: NombreTinte;
  /** Sobre un paisaje: en blanco, que es lo que se ve sobre cualquiera. */
  readonly enBlanco?: boolean;
}

export function Monograma({
  nombre,
  tamano = 'normal',
  tinte = 'azul',
  enBlanco = false,
}: PropsMonograma) {
  const { colores, escena, radios } = useTema();
  const { fondo, color } = colores.tintes[tinte];
  // Por punto de código: cortar por posición partiría en dos algunas letras.
  const inicial = [...(nombre ?? '').trim()][0]?.toLocaleUpperCase() ?? null;
  const tinta = enBlanco ? escena.sobreBlanco : color;
  const lado = LADOS[tamano];
  return (
    <View
      // Adorno: el nombre entero está al lado.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: lado,
        height: lado,
        borderRadius: radios.completo,
        backgroundColor: enBlanco ? escena.sobre : fondo,
        ...(enBlanco ? { boxShadow: colores.fichaSombra } : {}),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {inicial === null ? (
        <Icono nombre="perfil" color={tinta} tamano={lado * 0.45} />
      ) : (
        <Texto
          nivel={tamano === 'grande' ? 'tituloSecundario' : 'boton'}
          serif={tamano === 'grande'}
          maxFontSizeMultiplier={1.3}
          style={{ color: tinta }}
        >
          {inicial}
        </Texto>
      )}
    </View>
  );
}

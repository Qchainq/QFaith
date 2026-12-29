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
  /** Con el arco del sol alrededor, en una cabecera de color. */
  readonly enOrbita?: boolean;
}

/** Lo que se separa la órbita, y el punto que va por ella. */
const ORBITA = 11;
const PUNTO = 18;
/** Dónde queda, a media altura entre arriba y la derecha. */
const EN_DIAGONAL = 1 - Math.SQRT1_2;

export function Monograma({
  nombre,
  tamano = 'normal',
  tinte = 'azul',
  enBlanco = false,
  enOrbita = false,
}: PropsMonograma) {
  const { colores, escena, radios, tono } = useTema();
  const { fondo, color } = colores.tintes[tinte];
  // Por punto de código: cortar por posición partiría en dos algunas letras.
  const inicial = [...(nombre ?? '').trim()][0]?.toLocaleUpperCase() ?? null;
  const tinta = enBlanco ? escena.sobreBlanco : color;
  const lado = LADOS[tamano];
  const inicialEnSuCirculo = (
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
  if (!enOrbita) return inicialEnSuCirculo;

  const { linea, punto } = colores.tonos[tono];
  const fuera = lado + ORBITA * 2;
  const borde = (fuera / 2) * EN_DIAGONAL - PUNTO / 2;
  return (
    <View
      style={{
        width: fuera,
        height: fuera,
        padding: ORBITA - 1,
        borderRadius: radios.completo,
        borderWidth: 1,
        borderColor: linea,
      }}
    >
      {inicialEnSuCirculo}
      <View
        style={{
          position: 'absolute',
          top: borde,
          right: borde,
          width: PUNTO,
          height: PUNTO,
          borderRadius: radios.completo,
          backgroundColor: punto,
        }}
      />
    </View>
  );
}

// Un número que se pone con dos botones, o escribiéndolo si es de los grandes.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';

import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Rotulo } from '@shared/components/Rotulo';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsContador {
  /** Ya traducidos por quien llama. */
  readonly titulo: string;
  /** Qué se cuenta: «días por semana». Va debajo del número. */
  readonly unidad?: string;
  readonly valor: number;
  readonly minimo?: number;
  readonly maximo: number;
  readonly alCambiar: (valor: number) => void;
}

/** El de la letra más grande que cabe con cuatro cifras en un teléfono pequeño. */
const LETRA_MAXIMA = 1.4;
const ANCHO_DEL_NUMERO = 112;

export function Contador({ titulo, unidad, valor, minimo = 1, maximo, alCambiar }: PropsContador) {
  const { t } = useTranslation();
  const { colores, espaciado, tipografia } = useTema();
  // Lo que se está escribiendo. Vacío o a medias no es un número, y no se cambia nada.
  const [escrito, setEscrito] = useState<string | null>(null);

  const escribir = (texto: string): void => {
    const cifras = texto.replace(/\D/g, '').slice(0, String(maximo).length);
    setEscrito(cifras);
    const numero = Number(cifras);
    if (cifras !== '' && numero >= minimo && numero <= maximo) alCambiar(numero);
  };
  const mover = (cuanto: 1 | -1): void => {
    setEscrito(null);
    alCambiar(Math.min(maximo, Math.max(minimo, valor + cuanto)));
  };

  const { tamano, alturaLinea } = tipografia.escala.tituloPrincipal;
  return (
    <View style={{ gap: espaciado.sm }}>
      <Rotulo texto={titulo} />
      <Superficie relleno="md">
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: espaciado.sm,
          }}
        >
          <Paso
            icono="restar"
            nombre={t('comun.contador.menos', { titulo })}
            inactivo={valor <= minimo}
            alPulsar={() => mover(-1)}
          />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <TextInput
              value={escrito ?? String(valor)}
              onChangeText={escribir}
              onBlur={() => setEscrito(null)}
              accessibilityLabel={titulo}
              keyboardType="number-pad"
              returnKeyType="done"
              selectTextOnFocus
              maxFontSizeMultiplier={LETRA_MAXIMA}
              style={{
                width: ANCHO_DEL_NUMERO,
                minHeight: AREA_TACTIL_MINIMA,
                padding: 0,
                textAlign: 'center',
                color: colores.textoPrincipal,
                fontFamily: tipografia.familias.titular,
                fontSize: tamano,
                lineHeight: alturaLinea,
                fontWeight: '600',
              }}
            />
            {unidad === undefined ? null : (
              <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
                {unidad}
              </Texto>
            )}
          </View>
          <Paso
            icono="anadir"
            nombre={t('comun.contador.mas', { titulo })}
            inactivo={valor >= maximo}
            alPulsar={() => mover(1)}
          />
        </View>
      </Superficie>
    </View>
  );
}

const LADO = AREA_TACTIL_MINIMA + 4;

function Paso({
  icono,
  nombre,
  inactivo,
  alPulsar,
}: {
  readonly icono: NombreIcono;
  readonly nombre: string;
  readonly inactivo: boolean;
  readonly alPulsar: () => void;
}) {
  const { colores, radios } = useTema();
  const { fondo, color } = colores.tintes.acento;
  return (
    <Pulsable
      onPress={alPulsar}
      disabled={inactivo}
      accessibilityLabel={nombre}
      accessibilityState={{ disabled: inactivo }}
      estiloInterior={{
        width: LADO,
        height: LADO,
        borderRadius: radios.completo,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: fondo,
        opacity: inactivo ? 0.45 : 1,
      }}
    >
      <Icono nombre={icono} color={color} tamano={22} />
    </Pulsable>
  );
}

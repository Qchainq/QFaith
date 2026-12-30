// Una parte tal y como se dice: su nombre, su título, sus pasajes a mano y lo escrito.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import {
  claveDeReferencia,
  referenciaLegible,
  type Referencia,
} from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { enTrozos } from '../use-cases/bosquejo';
import type { ParteQueSeVe } from './aspectoDelBloque';
import type { MedidaDelAtril } from './letraDelAtril';

/** El título, algo mayor que lo que lleva debajo. */
const TITULO = 1.16;
/** Los botones de los pasajes se leen también desde lejos. */
const PASAJE = 0.72;
/** Con la letra al máximo se saldrían de la pantalla, y no dejarían dónde tocar para seguir. */
const PASAJE_COMO_MUCHO = 28;

export interface PropsTextoDelAtril {
  readonly parte: ParteQueSeVe;
  readonly medida: MedidaDelAtril;
  /** Sin esto, los pasajes solo se nombran. */
  readonly alAbrir?: (pasaje: Referencia) => void;
  /** Una muestra: solo sus primeros renglones. */
  readonly renglones?: number;
}

export function TextoDelAtril({ parte, medida, alAbrir, renglones }: PropsTextoDelAtril) {
  const { t } = useTranslation();
  const { nombre } = parte;
  const { colores, espaciado, radios } = useTema();
  const { tamano, alturaLinea } = medida;
  const letra = { fontSize: tamano, lineHeight: alturaLinea };
  const deUnPasaje = Math.min(Math.round(tamano * PASAJE), PASAJE_COMO_MUCHO);
  const trozos = enTrozos(parte.texto);
  return (
    <View style={{ gap: espaciado.md }}>
      {nombre === '' && parte.titulo === '' ? null : (
        <View style={{ gap: espaciado.xs }}>
          {nombre === '' ? null : (
            <Texto nivel="boton" tono="acento">
              {nombre}
            </Texto>
          )}
          {parte.titulo === '' ? null : (
            <Texto
              nivel="tituloPrincipal"
              accessibilityRole="header"
              // Ya va contada la letra del teléfono.
              allowFontScaling={false}
              {...(renglones === undefined ? {} : { numberOfLines: 2 })}
              style={{
                fontSize: Math.round(tamano * TITULO),
                lineHeight: Math.round(alturaLinea * TITULO * 0.92),
              }}
            >
              {parte.titulo}
            </Texto>
          )}
        </View>
      )}
      {parte.pasajes.length === 0 ? null : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.sm }}>
          {parte.pasajes.map((pasaje) => {
            const cual = referenciaLegible(t, pasaje);
            const dentro = (
              <>
                <Icono nombre="biblia" color={colores.acento} tamano={deUnPasaje} />
                <Texto
                  nivel="boton"
                  tono="acento"
                  allowFontScaling={false}
                  style={{
                    flexShrink: 1,
                    fontSize: deUnPasaje,
                    lineHeight: Math.round(deUnPasaje * 1.4),
                  }}
                >
                  {cual}
                </Texto>
              </>
            );
            const caja = {
              maxWidth: '100%',
              minHeight: AREA_TACTIL_MINIMA + espaciado.sm,
              flexDirection: 'row',
              alignItems: 'center',
              gap: espaciado.sm,
              paddingHorizontal: espaciado.md,
              paddingVertical: espaciado.sm,
              borderRadius: radios.lg,
              borderWidth: 1,
              borderColor: colores.fichaBorde,
              backgroundColor: colores.ficha,
            } as const;
            return alAbrir === undefined ? (
              <View key={claveDeReferencia(pasaje)} style={caja}>
                {dentro}
              </View>
            ) : (
              <Pulsable
                key={claveDeReferencia(pasaje)}
                onPress={() => alAbrir(pasaje)}
                accessibilityLabel={cual}
                accessibilityHint={t('predicaciones.pulpito.abrirPasaje')}
                estilo={{ maxWidth: '100%' }}
                estiloInterior={caja}
              >
                {dentro}
              </Pulsable>
            );
          })}
        </View>
      )}
      {(renglones === undefined ? trozos : trozos.slice(0, 1)).map((trozo, posicion) => (
        <Texto
          key={posicion}
          nivel="lectura"
          allowFontScaling={false}
          {...(renglones === undefined ? {} : { numberOfLines: renglones })}
          style={letra}
        >
          {trozo}
        </Texto>
      ))}
    </View>
  );
}

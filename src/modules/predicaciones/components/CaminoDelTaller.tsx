// Las cinco paradas, una debajo de otra y unidas por una línea, y al final el púlpito.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Predicacion } from '../models/predicacion';
import { hayAlgoEn, PARADAS, paradaEnLaQueVa, type Parada } from '../use-cases/paradas';
import { ICONO_DE_LA_PARADA } from './aspectoDeParada';
import { useLoQueHayEn } from './loQueHayEn';

const CIRCULO = 36;
/** Con menos, la línea del camino le quitaría a lo escrito el sitio que necesita. */
const ANCHO_CON_CAMINO = 240;

export interface PropsCaminoDelTaller {
  readonly predicacion: Predicacion;
  readonly hoy: string;
  /** Ya hay otra cosa que hacer en la pantalla: aquí no se propone ninguna parada. */
  readonly sinProponer: boolean;
  readonly alIr: (parada: Parada) => void;
  /** «Predicar», o «Dar la clase». */
  readonly darla: string;
  /** Si todavía no hay nada que decir, no viene. */
  readonly alPredicar?: () => void;
}

export function CaminoDelTaller({
  predicacion,
  hoy,
  sinProponer,
  alIr,
  darla,
  alPredicar,
}: PropsCaminoDelTaller) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const loQueHayEn = useLoQueHayEn(predicacion, hoy);
  const enCual = sinProponer ? null : paradaEnLaQueVa(predicacion);

  return (
    <View>
      {PARADAS.map((parada) => {
        const conAlgo = hayAlgoEn(predicacion, parada);
        const { lineas, pie = null } = loQueHayEn(parada);
        const nombre = t(`predicaciones.paradas.${parada}.nombre`);
        const dicho = conAlgo ? lineas : [t(`predicaciones.paradas.${parada}.ayuda`)];
        return (
          <EnElCamino
            key={parada}
            icono={ICONO_DE_LA_PARADA[parada]}
            estado={parada === enCual ? 'aqui' : conAlgo ? 'conAlgo' : 'vacia'}
          >
            <Superficie relleno="md" separacion="md">
              <Pulsable
                onPress={() => alIr(parada)}
                accessibilityLabel={`${nombre}. ${dicho.join('. ')}`}
                estiloInterior={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: espaciado.sm,
                }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Texto nivel="boton">{nombre}</Texto>
                  {dicho.map((linea, i) => (
                    <Texto
                      key={i}
                      nivel={conAlgo && parada === 'idea' ? 'texto' : 'nota'}
                      serif={conAlgo && parada === 'idea'}
                      tono={conAlgo && parada === 'idea' ? 'principal' : 'secundario'}
                      numberOfLines={dicho.length > 1 ? 1 : 3}
                    >
                      {linea}
                    </Texto>
                  ))}
                  {pie === null ? null : (
                    <Texto nivel="pie" tono="acento">
                      {pie}
                    </Texto>
                  )}
                </View>
                {parada === enCual ? null : (
                  <Icono nombre="seguir" color={colores.textoTenue} tamano={18} />
                )}
              </Pulsable>
              {parada === enCual ? (
                <Boton
                  iconoFinal="seguir"
                  etiqueta={
                    parada === 'pasaje'
                      ? t('predicaciones.pasaje.elegir')
                      : t(`predicaciones.paradas.${parada}.seguir`)
                  }
                  onPress={() => alIr(parada)}
                />
              ) : null}
            </Superficie>
          </EnElCamino>
        );
      })}
      <EnElCamino
        icono="predicacion"
        estado={alPredicar === undefined ? 'vacia' : 'conAlgo'}
        elUltimo
      >
        <Superficie relleno="md" separacion="md">
          <View style={{ gap: 2 }}>
            <Texto nivel="boton">{t('predicaciones.pulpito.nombre')}</Texto>
            <Texto nivel="nota" tono="secundario">
              {t(
                alPredicar === undefined
                  ? 'predicaciones.camino.pulpitoVacio'
                  : 'predicaciones.camino.pulpito',
              )}
            </Texto>
          </View>
          {alPredicar === undefined ? null : (
            <Boton variante="secundario" icono="reproducir" etiqueta={darla} onPress={alPredicar} />
          )}
        </Superficie>
      </EnElCamino>
    </View>
  );
}

function EnElCamino({
  icono,
  estado,
  elUltimo = false,
  children,
}: {
  readonly icono: NombreIcono;
  readonly estado: 'aqui' | 'conAlgo' | 'vacia';
  readonly elUltimo?: boolean;
  readonly children: ReactNode;
}) {
  const { colores, espaciado, radios } = useTema();
  const { width, fontScale } = useWindowDimensions();
  const debajo = elUltimo ? 0 : espaciado.md;
  if (width / fontScale < ANCHO_CON_CAMINO) {
    return <View style={{ paddingBottom: debajo }}>{children}</View>;
  }
  const { fondo, color } = colores.tintes.acento;
  return (
    <View style={{ flexDirection: 'row', gap: espaciado.sm + espaciado.xs }}>
      <View style={{ width: CIRCULO, alignItems: 'center' }}>
        {/* A la altura del nombre de la parada, y la línea hasta el siguiente. */}
        <View
          style={{
            width: CIRCULO,
            height: CIRCULO,
            marginTop: espaciado.md - 6,
            borderRadius: radios.completo,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: estado === 'vacia' ? 1 : 0,
            borderColor: colores.campoBorde,
            backgroundColor:
              estado === 'aqui' ? colores.relleno : estado === 'conAlgo' ? fondo : colores.ficha,
          }}
        >
          <Icono
            nombre={icono}
            color={
              estado === 'aqui'
                ? colores.sobreRelleno
                : estado === 'conAlgo'
                  ? color
                  : colores.textoTenue
            }
            tamano={17}
          />
        </View>
        {elUltimo ? null : (
          <View
            style={{
              flex: 1,
              width: 2,
              marginTop: espaciado.xs,
              marginBottom: espaciado.xs - (espaciado.md - 6),
              borderRadius: radios.completo,
              backgroundColor: colores.campoBorde,
              opacity: 0.5,
            }}
          />
        )}
      </View>
      <View style={{ flex: 1, paddingBottom: debajo }}>{children}</View>
    </View>
  );
}

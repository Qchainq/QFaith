// Una historia de las apuntadas: cómo se llama, cómo empieza y dónde se ha usado.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Emblema } from '@shared/components/Emblema';
import { Icono } from '@shared/components/Icono';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { IlustracionConSusUsos } from '../use-cases/ilustraciones';

/** Para reconocerla: el resto se lee al abrirla. */
const COMO_EMPIEZA = 220;

export interface PropsTarjetaDeIlustracion extends IlustracionConSusUsos {
  readonly alPulsar: () => void;
}

export function TarjetaDeIlustracion({
  ilustracion: { titulo, texto },
  usadaEn,
  alPulsar,
}: PropsTarjetaDeIlustracion) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const empieza = texto.slice(0, COMO_EMPIEZA).replace(/\s+/g, ' ');
  const [una] = usadaEn;
  const usos =
    una === undefined
      ? null
      : usadaEn.length === 1
        ? t('predicaciones.ilustraciones.usadaEn', { titulo: una.titulo })
        : t('predicaciones.ilustraciones.usadaEnVarias', { count: usadaEn.length });
  // Sin título se llama como empieza: repetirlo debajo no dice nada.
  const conTexto = empieza !== '' && empieza !== titulo;
  return (
    <TarjetaPulsable
      etiqueta={titulo}
      {...(usos === null ? {} : { pista: usos })}
      relleno="md"
      alPulsar={alPulsar}
    >
      <View style={{ flexDirection: 'row', gap: espaciado.sm + espaciado.xs }}>
        <Emblema icono="foto" tinte="arcilla" tamano="pequeno" />
        <View style={{ flex: 1, gap: 2 }}>
          <Texto nivel="boton" numberOfLines={2}>
            {titulo}
          </Texto>
          {conTexto ? (
            <Texto nivel="nota" tono="secundario" numberOfLines={3}>
              {empieza}
            </Texto>
          ) : null}
          {usos === null ? null : (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: espaciado.xs + 2,
                paddingTop: espaciado.xs,
              }}
            >
              <Icono nombre="predicacion" color={colores.textoTenue} tamano={14} />
              <Texto nivel="pie" tono="tenue" numberOfLines={1} style={{ flexShrink: 1 }}>
                {usos}
              </Texto>
            </View>
          )}
        </View>
      </View>
    </TarjetaPulsable>
  );
}

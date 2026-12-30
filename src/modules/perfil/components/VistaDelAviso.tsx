// El aviso tal como lo enseña el teléfono bloqueado, para decidir con él delante si se
// quiere que diga de qué es.
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, View, type ImageSourcePropType } from 'react-native';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { Texto } from '@shared/components/Texto';
import { momentoDelDia } from '@shared/i18n/momentoDelDia';
import { contenidoVisible } from '@shared/services/notificaciones/contenidoVisible';
import { imagenDeAviso } from '@shared/services/notificaciones/imagenesDeAviso';
import { useTema } from '@shared/theme/ProveedorTema';

import type { DetalleNotificacion } from '../models/perfil';

const ICONO = require('../../../../assets/icono/icono.png') as ImageSourcePropType;
const LADO = 38;

export function VistaDelAviso({ detalle }: { readonly detalle: DetalleNotificacion }) {
  const { t } = useTranslation();
  const { colores, escena, espaciado, radios } = useTema();
  const { sobre, sobreSecundario, cristal, cristalBorde } = colores.tonos.marino;
  // Uno de la agenda a esta hora, que es el que llega al pulsar «Probar un aviso».
  const [ahora] = useState(() => new Date());
  const { claveTitulo, claveCuerpo } = contenidoVisible('agenda', detalle, momentoDelDia(ahora));
  const titulo = t(claveTitulo);
  const cuerpo = t(claveCuerpo);

  return (
    <View
      accessible
      accessibilityLabel={`${titulo}. ${cuerpo}`}
      style={{ borderRadius: radios.lg, overflow: 'hidden' }}
    >
      <View {...CALLADO}>
        <LinearGradient
          colors={[escena.cielo.noche.colores[0], escena.cielo.noche.colores[2]]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ padding: espaciado.sm + espaciado.xs }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: espaciado.sm + espaciado.xs,
              padding: espaciado.sm + espaciado.xs,
              borderRadius: radios.md + 2,
              borderWidth: 1,
              borderColor: cristalBorde,
              backgroundColor: cristal,
            }}
          >
            <Image
              source={ICONO}
              style={{ width: LADO, height: LADO, borderRadius: radios.sm - 1 }}
            />
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', gap: espaciado.sm }}>
                <Texto nivel="etiqueta" style={{ flex: 1, color: sobre }}>
                  {titulo}
                </Texto>
                <Texto nivel="pie" style={{ color: sobreSecundario }}>
                  {t('perfil.ajustes.ahora')}
                </Texto>
              </View>
              <Texto nivel="nota" style={{ color: sobre }}>
                {cuerpo}
              </Texto>
            </View>
            <Image
              source={imagenDeAviso(ahora.getHours() * 60)}
              resizeMode="cover"
              style={{ width: LADO, height: LADO, borderRadius: radios.sm - 3 }}
            />
          </View>
        </LinearGradient>
      </View>
    </View>
  );
}

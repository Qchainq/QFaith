// Dispositivos con acceso a la cuenta. Pantalla pura.
//
// El dispositivo actual se marca y **no ofrece el botón de retirar acceso**.
// Retirárselo a uno mismo desde aquí dejaría a la persona con una aplicación
// que ya no sincroniza sin entender por qué; el camino es cerrar sesión.
//
// Retirarlo no tiene vuelta atrás y echa a quien lo esté usando, así que antes se
// pregunta y se cuenta qué va a pasar.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Insignia } from '@shared/components/Insignia';
import { Lista } from '@shared/components/Lista';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Renglon } from '@shared/components/Renglon';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { fechaYHoraLegible } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Dispositivo } from '../models/perfil';

export interface PropsPantallaDispositivos {
  readonly dispositivos: readonly Dispositivo[];
  readonly cargando?: boolean;
  readonly revocando?: boolean;
  /** Qué no se pudo hacer. Clave dentro de `perfil.dispositivosPantalla`. */
  readonly fallo?: 'errorConsultar' | 'errorRevocar' | null;
  readonly alRevocar: (id: string) => void;
  readonly alVolver: () => void;
}

export function PantallaDispositivos({
  dispositivos,
  cargando = false,
  revocando = false,
  fallo = null,
  alRevocar,
  alVolver,
}: PropsPantallaDispositivos) {
  const { t, i18n } = useTranslation();
  const tema = useTema();
  const [preguntando, setPreguntando] = useState<string | null>(null);

  if (cargando) {
    return (
      <PantallaBase
        titulo={t('perfil.dispositivosPantalla.titulo')}
        mensajeCargando={t('perfil.cargando')}
        alVolver={alVolver}
      />
    );
  }

  return (
    <PantallaBase
      titulo={t('perfil.dispositivosPantalla.titulo')}
      descripcion={t('perfil.dispositivosPantalla.descripcion')}
      alVolver={alVolver}
    >
      <Lista
        data={dispositivos}
        keyExtractor={(dispositivo) => dispositivo.id}
        ListHeaderComponent={
          fallo === null ? null : (
            <View style={{ marginBottom: tema.espaciado.md }}>
              <Aviso clase="error" texto={t(`perfil.dispositivosPantalla.${fallo}`)} />
            </View>
          )
        }
        ListEmptyComponent={
          // Si no se pudo preguntar, no se dice que no hay ninguno.
          fallo === 'errorConsultar' ? null : (
            <EstadoVacio
              icono="dispositivos"
              mensaje={t('perfil.dispositivosPantalla.sinDispositivos')}
            />
          )
        }
        renderItem={({ item }) => (
          <Superficie separacion="sm">
            <Renglon
              icono="dispositivos"
              tinte={item.esEste ? 'acento' : 'neutro'}
              titulo={
                item.nombre ??
                t(`perfil.dispositivosPantalla.plataforma.${item.plataforma}`, {
                  defaultValue: t('perfil.dispositivosPantalla.plataforma.otra'),
                })
              }
              detalle={
                item.vistoEn === null
                  ? t('perfil.dispositivosPantalla.vistoNunca')
                  : t('perfil.dispositivosPantalla.visto', {
                      cuando: fechaYHoraLegible(item.vistoEn, i18n.language),
                    })
              }
            />
            {item.esEste ? (
              <Insignia tinte="acento" texto={t('perfil.dispositivosPantalla.esteDispositivo')} />
            ) : null}
            {item.estado === 'revoked' ? (
              <Insignia texto={t('perfil.dispositivosPantalla.revocado')} />
            ) : item.esEste ? null : preguntando === item.id ? (
              <View style={{ gap: tema.espaciado.sm }}>
                <Texto nivel="nota" accessibilityLiveRegion="polite">
                  {t('perfil.dispositivosPantalla.quePasa')}
                </Texto>
                <Boton
                  variante="secundario"
                  destructivo
                  etiqueta={t('perfil.dispositivosPantalla.revocarSi')}
                  onPress={() => {
                    setPreguntando(null);
                    alRevocar(item.id);
                  }}
                />
                <Boton
                  variante="texto"
                  etiqueta={t('comun.cancelar')}
                  onPress={() => setPreguntando(null)}
                />
              </View>
            ) : (
              <Boton
                variante="texto"
                destructivo
                etiqueta={t('perfil.dispositivosPantalla.revocar')}
                onPress={() => setPreguntando(item.id)}
                deshabilitado={revocando}
              />
            )}
          </Superficie>
        )}
      />
    </PantallaBase>
  );
}

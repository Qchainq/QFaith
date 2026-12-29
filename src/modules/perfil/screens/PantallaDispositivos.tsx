// Dispositivos con acceso a la cuenta. Pantalla pura.
//
// El dispositivo actual se marca y **no ofrece el botón de quitar**. Quitárselo a uno mismo
// desde aquí dejaría a la persona con una aplicación que ya no sincroniza sin entender por
// qué; el camino es cerrar sesión.
//
// Quitarlo no tiene vuelta atrás y echa a quien lo esté usando, así que antes se pregunta y
// se cuenta qué va a pasar.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Insignia } from '@shared/components/Insignia';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Renglon } from '@shared/components/Renglon';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import { useMomentoLegible } from '@shared/i18n/useMomentoLegible';

import type { Dispositivo } from '../models/perfil';

export interface PropsPantallaDispositivos {
  readonly dispositivos: readonly Dispositivo[];
  readonly cargando?: boolean;
  readonly revocando?: boolean;
  /** Qué no se pudo hacer. Clave dentro de `perfil.dispositivosPantalla`. */
  readonly fallo?: 'errorRevocar' | null;
  /** No se ha podido preguntar cuáles son. */
  readonly sinCargar?: CargaFallida | null;
  readonly alRevocar: (id: string) => void;
  readonly alVolver: () => void;
  /** Inyectable para que la prueba no dependa del día en que se ejecute. */
  readonly ahora?: Date;
}

/** Solo se guarda el sistema, no el tamaño: el nombre suele decirlo. */
const PARECE_TABLETA = /ipad|tablet|galaxy tab/i;

export function PantallaDispositivos({
  dispositivos,
  cargando = false,
  revocando = false,
  fallo = null,
  sinCargar = null,
  alRevocar,
  alVolver,
  ahora,
}: PropsPantallaDispositivos) {
  const { t } = useTranslation();
  const { suelto } = useMomentoLegible(ahora);
  const [quitando, setQuitando] = useState<Dispositivo | null>(null);

  if (cargando) {
    return (
      <PantallaBase
        titulo={t('perfil.dispositivosPantalla.titulo')}
        mensajeCargando={t('perfil.cargando')}
        alVolver={alVolver}
      />
    );
  }

  const nombreDe = ({ nombre, plataforma }: Dispositivo): string =>
    nombre ??
    t(`perfil.dispositivosPantalla.plataforma.${plataforma}`, {
      defaultValue: t('perfil.dispositivosPantalla.plataforma.otra'),
    });

  return (
    <PantallaBase
      titulo={t('perfil.dispositivosPantalla.titulo')}
      alVolver={alVolver}
      fallo={fallo === null ? null : `perfil.dispositivosPantalla.${fallo}`}
      sinPestanas={quitando !== null}
      pie={
        quitando === null ? undefined : (
          <HojaInferior
            titulo={t('perfil.dispositivosPantalla.pregunta', { nombre: nombreDe(quitando) })}
            alCerrar={() => setQuitando(null)}
          >
            <Texto>{t('perfil.dispositivosPantalla.quePasa')}</Texto>
            <Boton
              destructivo
              etiqueta={t('perfil.dispositivosPantalla.revocarSi')}
              onPress={() => {
                alRevocar(quitando.id);
                setQuitando(null);
              }}
            />
          </HojaInferior>
        )
      }
    >
      <Desplazable separacion="md">
        {dispositivos.length > 0 ? (
          <>
            <Texto nivel="nota" tono="secundario">
              {t('perfil.dispositivosPantalla.descripcion')}
            </Texto>
            <GrupoFilas>
              {dispositivos.map((dispositivo) => (
                <Renglon
                  key={dispositivo.id}
                  icono={PARECE_TABLETA.test(dispositivo.nombre ?? '') ? 'tableta' : 'dispositivos'}
                  tinte={dispositivo.estado === 'revoked' ? 'neutro' : 'acento'}
                  titulo={nombreDe(dispositivo)}
                  detalle={
                    dispositivo.vistoEn === null
                      ? t('perfil.dispositivosPantalla.vistoNunca')
                      : suelto(dispositivo.vistoEn)
                  }
                  fin={
                    dispositivo.estado === 'revoked' || dispositivo.esEste ? (
                      <View>
                        <Insignia
                          tinte={dispositivo.esEste ? 'oliva' : 'neutro'}
                          texto={t(
                            dispositivo.esEste
                              ? 'perfil.dispositivosPantalla.esteDispositivo'
                              : 'perfil.dispositivosPantalla.revocado',
                          )}
                        />
                      </View>
                    ) : (
                      <Boton
                        compacto
                        destructivo
                        variante="texto"
                        etiqueta={t('perfil.dispositivosPantalla.revocar')}
                        accessibilityLabel={t('perfil.dispositivosPantalla.revocarNombre', {
                          nombre: nombreDe(dispositivo),
                        })}
                        deshabilitado={revocando}
                        onPress={() => setQuitando(dispositivo)}
                      />
                    )
                  }
                />
              ))}
            </GrupoFilas>
            <Aviso
              icono="seguridad"
              titulo={t('perfil.dispositivosPantalla.perdido.titulo')}
              texto={t('perfil.dispositivosPantalla.perdido.texto')}
            />
          </>
        ) : sinCargar !== null ? (
          <ErrorDePantalla mensaje={t(sinCargar.error)} alReintentar={sinCargar.alReintentar} />
        ) : (
          <EstadoVacio
            icono="dispositivos"
            mensaje={t('perfil.dispositivosPantalla.sinDispositivos')}
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}

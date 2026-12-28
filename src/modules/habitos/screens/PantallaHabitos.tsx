// Lista de hábitos con la acción del día.
//
// Cada tarjeta muestra lo cumplido, nunca lo fallado. No hay rachas, no hay
// «llevas X días sin» y no hay color de alarma: el Documento 13 lo prohíbe y
// además no ayuda a nadie.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Emblema } from '@shared/components/Emblema';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Lista } from '@shared/components/Lista';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { Sitio } from '@shared/components/sitio';
import { claveDeMotivo } from '@shared/services/notificaciones/aperturaDeNotificacion';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Habito } from '../models/habito';
import type { ResumenHabito } from '../use-cases/gestionHabitos';

export interface PropsPantallaHabitos {
  readonly habitos: readonly Habito[];
  readonly resumenes: Readonly<Record<string, ResumenHabito | undefined>>;
  readonly ilegibles: number;
  /** Se ha llegado desde un aviso de un hábito que ya no existe. */
  readonly yaNoEsta?: boolean;
  readonly cargando?: boolean;
  readonly error?: boolean;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly alCrear: () => void;
  readonly alAbrir: (habito: Habito) => void;
  readonly alAlternarHoy: (habitoId: string) => void;
  readonly alReintentar?: () => void;
}

export function PantallaHabitos({
  habitos,
  resumenes,
  ilegibles,
  yaNoEsta = false,
  cargando = false,
  error = false,
  fallo = null,
  sitio,
  alCrear,
  alAbrir,
  alAlternarHoy,
  alReintentar,
}: PropsPantallaHabitos) {
  const { t } = useTranslation();
  const tema = useTema();

  if (cargando) {
    return <PantallaBase titulo={t('habitos.titulo')} mensajeCargando={t('habitos.cargando')} />;
  }

  if (error) {
    return (
      <PantallaBase titulo={t('habitos.titulo')}>
        <ErrorDePantalla {...(alReintentar === undefined ? {} : { alReintentar })} />
      </PantallaBase>
    );
  }

  return (
    <PantallaBase
      titulo={t('habitos.titulo')}
      descripcion={t('habitos.descripcion')}
      fallo={fallo}
      accion={{ etiqueta: t('habitos.nuevo'), icono: 'anadir', alPulsar: alCrear }}
    >
      <Lista
        data={habitos}
        sitio={sitio}
        keyExtractor={(habito) => habito.id}
        ListHeaderComponent={
          ilegibles > 0 || yaNoEsta ? (
            <View style={{ marginBottom: tema.espaciado.md, gap: tema.espaciado.md }}>
              {yaNoEsta ? <Aviso texto={t(claveDeMotivo('noExiste'))} /> : null}
              {ilegibles > 0 ? (
                <Aviso texto={t('habitos.ilegibles', { count: ilegibles })} />
              ) : null}
            </View>
          ) : null
        }
        ListEmptyComponent={
          <EstadoVacio icono="habitos" tinte="oliva" mensaje={t('habitos.sinHabitos')} />
        }
        renderItem={({ item }) => {
          const resumen = resumenes[item.id];
          const hecho = resumen?.cumplidoHoy === true;
          return (
            <Superficie separacion="md">
              <Pulsable
                accessibilityLabel={item.titulo}
                onPress={() => alAbrir(item)}
                estiloInterior={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: tema.espaciado.md,
                }}
              >
                <Emblema icono="habitos" tinte={hecho ? 'oliva' : 'neutro'} />
                <View style={{ flex: 1 }}>
                  <Texto nivel="subtitulo">{item.titulo}</Texto>
                  <Texto nivel="nota" tono="secundario">
                    {item.activo
                      ? t(`habitos.frecuencias.${item.frecuencia}`)
                      : `${t(`habitos.frecuencias.${item.frecuencia}`)} · ${t('habitos.pausado')}`}
                  </Texto>
                  {/* Sin ninguno todavía no se cuenta: «0 días» es un reproche
                      con forma de dato. */}
                  {resumen === undefined || resumen.cumplidos === 0 ? null : (
                    <Texto nivel="nota" tono="tenue">
                      {t('habitos.resumen', {
                        count: resumen.cumplidos,
                        ventana: resumen.ventana,
                      })}
                    </Texto>
                  )}
                </View>
              </Pulsable>

              <Boton
                variante="secundario"
                {...(hecho ? { icono: 'hecho' as const } : {})}
                etiqueta={hecho ? t('habitos.hechoHoy') : t('habitos.marcarHoy')}
                onPress={() => alAlternarHoy(item.id)}
              />
            </Superficie>
          );
        }}
      />
    </PantallaBase>
  );
}

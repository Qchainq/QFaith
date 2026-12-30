// Lista de hábitos con la acción del día.
//
// Cada tarjeta muestra lo cumplido, nunca lo fallado. No hay rachas, no hay
// «llevas X días sin» y no hay color de alarma: el Documento 13 lo prohíbe y
// además no ayuda a nadie.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Lista } from '@shared/components/Lista';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import type { Sitio } from '@shared/components/sitio';
import { claveDeMotivo } from '@shared/services/notificaciones/aperturaDeNotificacion';
import { useTema } from '@shared/theme/ProveedorTema';

import { TarjetaDeHabito } from '../components/TarjetaDeHabito';
import type { Habito } from '../models/habito';
import type { ResumenHabito } from '../use-cases/gestionHabitos';

export interface PropsPantallaHabitos {
  readonly habitos: readonly Habito[];
  readonly resumenes: Readonly<Record<string, ResumenHabito | undefined>>;
  /** El día del que son los resúmenes. */
  readonly hoy: string;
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
  /** Día a día, con lo demás que toca: el calendario de todos a la vez. */
  readonly alVerAgenda?: (() => void) | undefined;
  readonly alAbrir: (habito: Habito) => void;
  readonly alAlternarHoy: (habitoId: string) => void;
  readonly alReintentar?: () => void;
}

export function PantallaHabitos({
  habitos,
  resumenes,
  hoy,
  ilegibles,
  yaNoEsta = false,
  cargando = false,
  error = false,
  fallo = null,
  sitio,
  alCrear,
  alVerAgenda,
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

  const veces = habitos.reduce((suma, { id }) => suma + (resumenes[id]?.ultimos.length ?? 0), 0);

  return (
    <PantallaBase
      titulo={t('habitos.titulo')}
      descripcion={t('habitos.descripcion')}
      fallo={fallo}
      botones={
        alVerAgenda === undefined
          ? []
          : [{ etiqueta: t('habitos.verAgenda'), icono: 'calendario', alPulsar: alVerAgenda }]
      }
    >
      <Lista
        data={habitos}
        sitio={sitio}
        keyExtractor={(habito) => habito.id}
        alPrincipio={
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
          <EstadoVacio icono="habitos" tinte="oliva" mensaje={t('habitos.sinHabitos')}>
            <Boton icono="anadir" etiqueta={t('habitos.nuevo')} onPress={alCrear} />
          </EstadoVacio>
        }
        renderItem={({ item }) => (
          <TarjetaDeHabito
            habito={item}
            resumen={resumenes[item.id]}
            hoy={hoy}
            alAbrir={() => alAbrir(item)}
            alAlternarHoy={() => alAlternarHoy(item.id)}
          />
        )}
        ListFooterComponent={
          // Entre todos, y solo si hay algo que contar.
          veces === 0 ? null : (
            <Texto
              nivel="etiqueta"
              tono="acento"
              style={{ textAlign: 'center', marginTop: tema.espaciado.ml }}
            >
              {t('habitos.enSieteDias', { count: veces })}
            </Texto>
          )
        }
      />
    </PantallaBase>
  );
}

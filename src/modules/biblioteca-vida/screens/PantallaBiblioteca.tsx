// Recorrido clasificado. Pantalla pura.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Insignia } from '@shared/components/Insignia';
import { Lista } from '@shared/components/Lista';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { TEMAS, type ElementoBiblioteca } from '../models/biblioteca';

export interface PropsPantallaBiblioteca {
  readonly elementos: readonly ElementoBiblioteca[];
  readonly ilegibles: number;
  readonly temaActivo: string | null;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly cargando?: boolean;
  readonly organizando?: boolean;
  readonly alElegirTema: (tema: string | null) => void;
  readonly alOrganizar: () => void;
}

export function PantallaBiblioteca({
  elementos,
  ilegibles,
  temaActivo,
  fallo = null,
  cargando = false,
  organizando = false,
  alElegirTema,
  alOrganizar,
}: PropsPantallaBiblioteca) {
  const { t } = useTranslation();
  const tema = useTema();

  if (cargando) {
    return (
      <PantallaBase titulo={t('biblioteca.titulo')} mensajeCargando={t('biblioteca.cargando')} />
    );
  }

  return (
    <PantallaBase
      titulo={t('biblioteca.titulo')}
      descripcion={t('biblioteca.descripcion')}
      fallo={fallo}
      botones={[
        {
          etiqueta: organizando ? t('biblioteca.organizando') : t('biblioteca.organizar'),
          icono: 'organizar',
          alPulsar: alOrganizar,
          inactivo: organizando,
        },
      ]}
    >
      <Lista
        data={elementos}
        keyExtractor={(elemento) => elemento.id}
        alPrincipio={
          <View style={{ gap: tema.espaciado.md, marginBottom: tema.espaciado.md }}>
            {ilegibles > 0 ? (
              <Aviso texto={t('biblioteca.ilegibles', { count: ilegibles })} />
            ) : null}
            <Opciones<string | null>
              enLinea
              opciones={[
                { valor: null, etiqueta: t('biblioteca.todos') },
                ...TEMAS.map((valor) => ({ valor, etiqueta: t(`biblioteca.temas.${valor}`) })),
              ]}
              valor={temaActivo}
              alElegir={alElegirTema}
            />
            <Texto nivel="nota" tono="tenue">
              {t('biblioteca.clasificacionLocal')}
            </Texto>
          </View>
        }
        ListEmptyComponent={
          <EstadoVacio icono="biblioteca" tinte="oliva" mensaje={t('biblioteca.sinElementos')} />
        }
        renderItem={({ item }) => (
          <Superficie>
            <Texto nivel="nota" tono="tenue">
              {t(`biblioteca.origenes.${item.origen}`)}
            </Texto>
            <Texto nivel="subtitulo">{item.titulo}</Texto>
            <Texto nivel="texto" tono="secundario" numberOfLines={2}>
              {item.resumen}
            </Texto>
            {item.temas.length === 0 ? null : (
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  gap: tema.espaciado.sm,
                  marginTop: tema.espaciado.sm,
                }}
              >
                {item.temas.map((nombre) => (
                  <Insignia key={nombre} tinte="oliva" texto={t(`biblioteca.temas.${nombre}`)} />
                ))}
              </View>
            )}
          </Superficie>
        )}
      />
    </PantallaBase>
  );
}

// La papelera. Pantalla pura.
//
// No ofrece vaciarla ni borrar antes de tiempo: los treinta días son una red
// por si alguien se arrepiente, o por si no fue quien lo borró.
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { PantallaBase } from '@shared/components/PantallaBase';
import { RotuloContenido } from '@shared/components/RotuloContenido';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { EnPapelera, ResultadoRestaurar } from '../use-cases/papelera';

export interface PropsPantallaPapelera {
  readonly elementos: readonly EnPapelera[];
  readonly cargando: boolean;
  readonly falloAlCargar: boolean;
  readonly restaurando: boolean;
  /** Cómo fue lo último que se intentó restaurar. */
  readonly resultado: ResultadoRestaurar | 'error' | null;
  readonly alRestaurar: (elemento: EnPapelera) => void;
  readonly alVolver: () => void;
}

export function PantallaPapelera({
  elementos,
  cargando,
  falloAlCargar,
  restaurando,
  resultado,
  alRestaurar,
  alVolver,
}: PropsPantallaPapelera) {
  const { t } = useTranslation();
  const tema = useTema();

  return (
    <PantallaBase titulo={t('papelera.titulo')}>
      <FlatList
        data={elementos}
        keyExtractor={(elemento) => `${elemento.tipo}:${elemento.id}`}
        ItemSeparatorComponent={() => <View style={{ height: tema.espaciado.md }} />}
        ListHeaderComponent={
          <View style={{ gap: tema.espaciado.sm, marginBottom: tema.espaciado.md }}>
            <Texto tono="secundario">{t('papelera.explicacion')}</Texto>
            {resultado === null ? null : (
              <Texto
                tono={resultado === 'error' ? 'error' : 'principal'}
                accessibilityLiveRegion="polite"
              >
                {t(`papelera.${resultado}`)}
              </Texto>
            )}
          </View>
        }
        ListEmptyComponent={
          <Texto tono="secundario">
            {t(
              cargando
                ? 'papelera.cargando'
                : falloAlCargar
                  ? 'papelera.errorLista'
                  : 'papelera.vacia',
            )}
          </Texto>
        }
        ListFooterComponent={
          <View style={{ marginTop: tema.espaciado.md }}>
            <Boton variante="texto" etiqueta={t('comun.volver')} onPress={alVolver} />
          </View>
        }
        renderItem={({ item }) => (
          <Superficie estilo={{ gap: tema.espaciado.sm }}>
            <RotuloContenido contenido={item.contenido} />
            <Texto nivel="nota" tono="secundario">
              {t('papelera.quedan', { count: item.diasQueQuedan })}
            </Texto>
            <Boton
              variante="secundario"
              etiqueta={t('papelera.restaurar')}
              accessibilityHint={t('papelera.restaurarAyuda')}
              onPress={() => alRestaurar(item)}
              deshabilitado={restaurando}
            />
          </Superficie>
        )}
      />
    </PantallaBase>
  );
}

// La papelera. Pantalla pura.
//
// No ofrece vaciarla ni borrar antes de tiempo: los treinta días son una red
// por si alguien se arrepiente, o por si no fue quien lo borró.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Lista } from '@shared/components/Lista';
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
    <PantallaBase
      titulo={t('papelera.titulo')}
      descripcion={t('papelera.explicacion')}
      alVolver={alVolver}
    >
      <Lista
        data={elementos}
        keyExtractor={(elemento) => `${elemento.tipo}:${elemento.id}`}
        ListHeaderComponent={
          resultado === null ? null : (
            <View style={{ marginBottom: tema.espaciado.md }}>
              <Aviso
                clase={
                  resultado === 'error'
                    ? 'error'
                    : resultado === 'restaurado'
                      ? 'hecho'
                      : 'informacion'
                }
                texto={t(`papelera.${resultado}`)}
              />
            </View>
          )
        }
        ListEmptyComponent={
          <EstadoVacio
            icono="papelera"
            tinte="neutro"
            mensaje={t(
              cargando
                ? 'papelera.cargando'
                : falloAlCargar
                  ? 'papelera.errorLista'
                  : 'papelera.vacia',
            )}
          />
        }
        renderItem={({ item }) => (
          <Superficie separacion="sm">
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

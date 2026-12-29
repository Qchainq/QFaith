// La papelera. Pantalla pura.
//
// No ofrece vaciarla ni borrar antes de tiempo: los treinta días son una red
// por si alguien se arrepiente, o por si no fue quien lo borró.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { ASPECTO_DE_CONTENIDO } from '@shared/components/aspectoDeContenido';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Lista } from '@shared/components/Lista';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Renglon } from '@shared/components/Renglon';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { presentar } from '@shared/services/contenido/enPalabras';
import { esLetraGrande } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';

import type { EnPapelera, ResultadoRestaurar } from '../use-cases/papelera';

export interface PropsPantallaPapelera {
  readonly elementos: readonly EnPapelera[];
  readonly cargando: boolean;
  readonly falloAlCargar: boolean;
  readonly alReintentarCarga?: () => void;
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
  alReintentarCarga,
  restaurando,
  resultado,
  alRestaurar,
  alVolver,
}: PropsPantallaPapelera) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  // Al lado, «Restaurar» le quitaría el sitio a lo que se restaura.
  const debajo = esLetraGrande(useWindowDimensions().fontScale);

  if (cargando) {
    return (
      <PantallaBase
        titulo={t('papelera.titulo')}
        mensajeCargando={t('papelera.cargando')}
        alVolver={alVolver}
      />
    );
  }

  const comoFue =
    resultado === null ? null : (
      <Aviso
        clase={
          resultado === 'error' ? 'error' : resultado === 'restaurado' ? 'hecho' : 'informacion'
        }
        texto={t(`papelera.${resultado}`)}
      />
    );

  return (
    <PantallaBase titulo={t('papelera.titulo')} alVolver={alVolver}>
      <Lista
        data={elementos}
        separacion="sm"
        keyExtractor={(elemento) => `${elemento.tipo}:${elemento.id}`}
        alPrincipio={
          comoFue === null && elementos.length === 0 ? null : (
            <View style={{ gap: espaciado.md, marginBottom: espaciado.sm }}>
              {comoFue}
              {elementos.length === 0 ? null : (
                <Texto nivel="nota" tono="secundario">
                  {t('papelera.explicacion')}
                </Texto>
              )}
            </View>
          )
        }
        ListEmptyComponent={
          falloAlCargar ? (
            <ErrorDePantalla
              mensaje={t('papelera.errorLista')}
              {...(alReintentarCarga === undefined ? {} : { alReintentar: alReintentarCarga })}
            />
          ) : (
            <EstadoVacio
              icono="papelera"
              tinte="azul"
              titulo={t('papelera.vacia')}
              mensaje={t('papelera.explicacion')}
            />
          )
        }
        renderItem={({ item }) => {
          const { titulo, detalle } = presentar(t, i18n.language, item.contenido);
          const dias = t('papelera.quedan', { count: item.diasQueQuedan });
          const restaurar = (
            <Boton
              variante="texto"
              compacto
              etiqueta={t('papelera.restaurar')}
              accessibilityLabel={t('papelera.restaurarCual', { titulo })}
              accessibilityHint={t('papelera.restaurarAyuda')}
              onPress={() => alRestaurar(item)}
              deshabilitado={restaurando}
            />
          );
          return (
            <Superficie relleno="sm" estilo={{ paddingHorizontal: espaciado.md }}>
              <Renglon
                {...ASPECTO_DE_CONTENIDO[item.tipo]}
                titulo={titulo}
                detalle={detalle === '' ? dias : `${detalle} · ${dias}`}
                fin={debajo ? undefined : restaurar}
              />
              {debajo ? restaurar : null}
            </Superficie>
          );
        }}
      />
    </PantallaBase>
  );
}

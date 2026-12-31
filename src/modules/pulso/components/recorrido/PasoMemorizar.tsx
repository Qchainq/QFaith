// Un versículo corto, para llevárselo puesto: se guarda entre los favoritos de la Biblia, o se
// le manda a alguien.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Pasaje } from '@modules/biblia/hooks/usePasaje';
import { Boton } from '@shared/components/Boton';
import { Cargando } from '@shared/components/Cargando';
import { Pareja } from '@shared/components/Pareja';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { referenciaLegible, type Referencia } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsPasoMemorizar {
  readonly referencia: Referencia;
  /** `undefined` mientras se busca, y `null` si no se puede tener. */
  readonly versiculo: Pasaje | null | undefined;
  /** Si está entre los favoritos. `null` si todavía no se sabe. */
  readonly guardado: boolean | null;
  readonly alGuardar: () => void;
  readonly alCompartir: () => void;
  readonly alLeer: (referencia: Referencia) => void;
}

export function PasoMemorizar({
  referencia,
  versiculo,
  guardado,
  alGuardar,
  alCompartir,
  alLeer,
}: PropsPasoMemorizar) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const enMedio = { textAlign: 'center' } as const;
  return (
    <View style={{ flexGrow: 1, justifyContent: 'center', gap: espaciado.lg }}>
      <Texto tono="secundario" style={enMedio}>
        {t('pulso.recorrido.paraLlevar')}
      </Texto>
      <Superficie separacion="md" relleno="lg">
        {versiculo === undefined ? (
          <Cargando mensaje={t('pulso.recorrido.buscando')} />
        ) : (
          <>
            {versiculo === null ? null : (
              <Texto nivel="tituloSecundario" serif style={enMedio}>
                {versiculo.texto}
              </Texto>
            )}
            <Texto nivel="etiqueta" style={enMedio}>
              {referenciaLegible(t, referencia)}
            </Texto>
            <Texto nivel="pie" tono="secundario" style={enMedio}>
              {versiculo === null ? t('pulso.recorrido.sinTexto') : versiculo.atribucion}
            </Texto>
          </>
        )}
      </Superficie>
      {versiculo === undefined || versiculo === null ? (
        <Boton
          variante="secundario"
          icono="biblia"
          etiqueta={t('pulso.recorrido.enLaBiblia')}
          onPress={() => alLeer(referencia)}
        />
      ) : (
        <Pareja>
          <Boton
            variante="secundario"
            icono={guardado === true ? 'guardadoLleno' : 'guardado'}
            etiqueta={t(guardado === true ? 'biblia.guardar.guardado' : 'biblia.guardar.guardar')}
            accessibilityLabel={t(
              guardado === true ? 'biblia.guardar.quitar' : 'biblia.guardar.poner',
            )}
            deshabilitado={guardado === null}
            onPress={alGuardar}
          />
          <Boton
            variante="secundario"
            icono="compartir"
            etiqueta={t('biblia.compartir.compartir')}
            onPress={alCompartir}
          />
        </Pareja>
      )}
    </View>
  );
}

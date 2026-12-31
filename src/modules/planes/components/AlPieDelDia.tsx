// Lo que se puede hacer con un día además de leerlo: que el plan siga por él, quitarle la marca, o
// pasar al de antes y al siguiente.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { BotonDeSalida } from '@shared/components/BotonDeSalida';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsAlPieDelDia {
  /** Se cuentan lecturas, y no días. */
  readonly porLecturas: boolean;
  readonly ocupado: boolean;
  /** `null` cuando no se puede, o no hay a dónde ir. */
  readonly alSeguirDesdeAqui: (() => void) | null;
  readonly alDesmarcar: (() => void) | null;
  readonly alAnterior: (() => void) | null;
  readonly alSiguiente: (() => void) | null;
}

export function AlPieDelDia({
  porLecturas,
  ocupado,
  alSeguirDesdeAqui,
  alDesmarcar,
  alAnterior,
  alSiguiente,
}: PropsAlPieDelDia) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  return (
    <>
      {alSeguirDesdeAqui === null ? null : (
        <View style={{ gap: espaciado.sm }}>
          <Boton
            variante="secundario"
            icono="bandera"
            etiqueta={t('planes.propio.lectura.seguirAqui')}
            deshabilitado={ocupado}
            onPress={alSeguirDesdeAqui}
          />
          <Texto nivel="nota" tono="secundario">
            {t(
              porLecturas
                ? 'planes.propio.lectura.seguirAquiDetalle'
                : 'planes.guiado.seguirAquiDetalle',
            )}
          </Texto>
        </View>
      )}

      {alDesmarcar === null ? null : (
        <Boton
          variante="texto"
          etiqueta={t(
            porLecturas ? 'planes.propio.lectura.quitarMarca' : 'planes.guiado.quitarMarca',
          )}
          deshabilitado={ocupado}
          onPress={alDesmarcar}
        />
      )}

      {alAnterior === null && alSiguiente === null ? null : (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: espaciado.sm,
          }}
        >
          {alAnterior === null ? (
            <View />
          ) : (
            <BotonDeSalida
              variante="secundario"
              compacto
              icono="volver"
              etiqueta={t(porLecturas ? 'planes.propio.lectura.anterior' : 'planes.diaAnterior')}
              onPress={alAnterior}
            />
          )}
          {alSiguiente === null ? null : (
            <BotonDeSalida
              variante="secundario"
              compacto
              iconoFinal="seguir"
              etiqueta={t(porLecturas ? 'planes.propio.lectura.siguiente' : 'planes.diaSiguiente')}
              onPress={alSiguiente}
            />
          )}
        </View>
      )}
    </>
  );
}

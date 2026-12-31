// Lo guardado en el teléfono no se ha podido abrir. Pantalla pura.
//
// Se ve antes de que haya nada detrás —ni cabecera, ni pestañas—, y por eso no es la de
// siempre cuando algo no carga. Sin ella quedaba una pantalla vacía de la que no se salía.
//
// Si lo que falta es la clave, volver a probar no suele servir: se ofrece empezar otra, con lo
// que se pierde dicho antes. Nunca se hace solo.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@shared/components/Boton';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { useMarco } from '@shared/state/estadoMarco';
import { medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsPantallaSinBase {
  readonly alReintentar: () => void;
  /** Solo si falta la clave. Tira lo que hay, que ya no lo abre nadie. */
  readonly alEmpezarDeNuevo?: () => void;
  readonly alCerrarSesion?: () => void;
}

export function PantallaSinBase({
  alReintentar,
  alEmpezarDeNuevo,
  alCerrarSesion,
}: PropsPantallaSinBase) {
  const { t } = useTranslation();
  const { colores, esOscuro, espaciado } = useTema();
  const margenes = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const textos =
    alEmpezarDeNuevo === undefined ? 'sincronizacion.sinBase' : 'sincronizacion.sinBase.sinLlave';
  const tinta = esOscuro ? 'light' : 'dark';
  useMarco({ arriba: tinta, abajo: tinta, sinPestanas: true });

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colores.fondo,
        paddingTop: margenes.top,
        paddingBottom: margenes.bottom,
        paddingHorizontal: medidaDe(width, height).lateral,
      }}
    >
      <Desplazable>
        <EstadoVacio
          icono="dispositivos"
          titulo={t(`${textos}.titulo`)}
          mensaje={t(`${textos}.mensaje`)}
        >
          <View style={{ alignSelf: 'stretch', gap: espaciado.sm }}>
            <Boton etiqueta={t('comun.reintentar')} onPress={alReintentar} />
            {alCerrarSesion === undefined ? null : (
              <Boton
                variante="secundario"
                etiqueta={t('perfil.cerrarSesion')}
                onPress={alCerrarSesion}
              />
            )}
            {alEmpezarDeNuevo === undefined ? null : (
              <BotonConPregunta
                etiqueta={t('sincronizacion.sinBase.sinLlave.empezar')}
                pregunta={t('sincronizacion.sinBase.sinLlave.pregunta')}
                confirmar={t('sincronizacion.sinBase.sinLlave.confirmar')}
                alConfirmar={alEmpezarDeNuevo}
              />
            )}
          </View>
        </EstadoVacio>
      </Desplazable>
    </View>
  );
}

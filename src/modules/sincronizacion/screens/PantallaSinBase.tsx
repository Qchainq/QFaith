// Lo guardado en el teléfono no se ha podido abrir. Pantalla pura.
//
// Se ve antes de que haya nada detrás —ni cabecera, ni pestañas—, y por eso no es la de
// siempre cuando algo no carga. Sin ella quedaba una pantalla vacía de la que no se salía.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { useMarco } from '@shared/state/estadoMarco';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsPantallaSinBase {
  readonly alReintentar: () => void;
  readonly alCerrarSesion?: () => void;
}

export function PantallaSinBase({ alReintentar, alCerrarSesion }: PropsPantallaSinBase) {
  const { t } = useTranslation();
  const { colores, esOscuro, espaciado } = useTema();
  const margenes = useSafeAreaInsets();
  const tinta = esOscuro ? 'light' : 'dark';
  useMarco({ arriba: tinta, abajo: tinta, sinPestanas: true });

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colores.fondo,
        paddingTop: margenes.top,
        paddingBottom: margenes.bottom,
      }}
    >
      <Desplazable>
        <EstadoVacio
          icono="dispositivos"
          titulo={t('sincronizacion.sinBase.titulo')}
          mensaje={t('sincronizacion.sinBase.mensaje')}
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
          </View>
        </EstadoVacio>
      </Desplazable>
    </View>
  );
}

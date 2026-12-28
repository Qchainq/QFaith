// Pantalla de desbloqueo.
//
// Aparece cuando hay cuenta y claves en este dispositivo pero el contenido
// privado sigue cifrado. La biometría solo desbloquea la clave local; si el
// dispositivo no la tiene configurada, la aplicación sigue siendo usable y
// el bloqueo recae en el PIN del sistema (Documento 5).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Ilustracion } from '@shared/components/Ilustracion';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIdentificarse } from '@shared/services/seguridad/useIdentificarse';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsPantallaDesbloqueo {
  /**
   * Devuelve true si el usuario se identificó correctamente.
   *
   * Si se identificó pero no se pudo abrir —sin conexión al arrancar, por
   * ejemplo—, lanza un error con el motivo ya clasificado.
   */
  readonly alDesbloquear: () => Promise<boolean>;
  readonly alCerrarSesion: () => void;
}

export function PantallaDesbloqueo({ alDesbloquear, alCerrarSesion }: PropsPantallaDesbloqueo) {
  const { t } = useTranslation();
  const tema = useTema();
  const { intentando, claveError, intentar } = useIdentificarse(alDesbloquear);

  return (
    <PantallaBase titulo={t('seguridad.bloqueado')} conMarca>
      <View style={{ flex: 1, gap: tema.espaciado.md }}>
        <Texto nivel="texto" tono="secundario">
          {t('seguridad.bloqueadoDescripcion')}
        </Texto>

        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Ilustracion icono="seguridad" tamano="grande" />
        </View>

        {claveError === null ? null : (
          // Sin reproche: el desbloqueo puede fallar por mil motivos y
          // ninguno es culpa del usuario.
          <Aviso clase="error" texto={t(claveError)} />
        )}

        <Boton
          etiqueta={t('seguridad.desbloquear')}
          cargando={intentando}
          onPress={() => {
            void intentar();
          }}
        />

        {/*
          Dice lo que hace. Ponía «Cancelar», y quien lo pulsara para quitarse
          el diálogo de encima se encontraba con la sesión cerrada. Mientras se
          abre no se puede pulsar: la sesión se reabriría después de salir.
        */}
        <Boton
          etiqueta={t('perfil.cerrarSesion')}
          variante="texto"
          onPress={alCerrarSesion}
          deshabilitado={intentando}
        />
      </View>
    </PantallaBase>
  );
}

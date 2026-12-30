// Pantalla de desbloqueo.
//
// Aparece cuando hay cuenta y claves en este dispositivo pero el contenido
// privado sigue cifrado. La biometría solo desbloquea la clave local; si el
// dispositivo no la tiene configurada, la aplicación sigue siendo usable y
// el bloqueo recae en el PIN del sistema (Documento 5).
//
// Se abre al pulsar el botón, y no sola al aparecer. El rostro se reconoce tan deprisa que la
// pantalla no llegaba a verse, y parecía que cualquiera podía entrar (decisión del propietario
// del producto).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Icono } from '@shared/components/Icono';
import { useComoSeAbre } from '@shared/services/seguridad/useComoSeAbre';
import { useIdentificarse } from '@shared/services/seguridad/useIdentificarse';
import { useTema } from '@shared/theme/ProveedorTema';

import { SobreElPaisaje } from '../components/SobreElPaisaje';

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

const LADO = 76;

export function PantallaDesbloqueo({ alDesbloquear, alCerrarSesion }: PropsPantallaDesbloqueo) {
  const { t } = useTranslation();
  const { escena, radios } = useTema();
  const { intentando, claveError, intentar } = useIdentificarse(alDesbloquear);
  const como = useComoSeAbre();
  const [saliendo, setSaliendo] = useState(false);

  // Se pregunta, porque «Cerrar sesión» queda debajo de lo que se pulsa cada vez que se abre.
  // Y «Cancelar» ocupa su sitio: tocar dos veces seguidas no la cierra.
  if (saliendo) {
    return (
      <SobreElPaisaje
        sol="noche"
        titulo={t('perfil.cuenta.cerrarPregunta')}
        texto={t('seguridad.salirQuePasa')}
      >
        <Boton etiqueta={t('seguridad.salirSi')} variante="cristal" onPress={alCerrarSesion} />
        <Boton color="dorado" etiqueta={t('comun.cancelar')} onPress={() => setSaliendo(false)} />
      </SobreElPaisaje>
    );
  }

  return (
    <SobreElPaisaje
      sol="noche"
      titulo={t('seguridad.bloqueado')}
      texto={t('seguridad.bloqueadoDescripcion')}
      senal={
        <View
          style={{
            width: LADO,
            height: LADO,
            borderRadius: radios.completo,
            borderWidth: 1,
            borderColor: escena.cristalBorde,
            backgroundColor: escena.cristalClaro,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icono nombre="privacidad" color={escena.sobre} tamano={28} />
        </View>
      }
    >
      {claveError === null ? null : (
        // Sin reproche: el desbloqueo puede fallar por mil motivos y
        // ninguno es culpa del usuario.
        <Aviso clase="error" texto={t(claveError)} />
      )}

      <Boton
        color="dorado"
        icono={como.icono}
        etiqueta={t(como.clave)}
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
        variante="cristal"
        onPress={() => setSaliendo(true)}
        deshabilitado={intentando}
      />
    </SobreElPaisaje>
  );
}

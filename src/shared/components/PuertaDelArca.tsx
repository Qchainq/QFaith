// Lo que se guarda en el Arca no se enseña sin identificarse otra vez.
//
// La aplicación ya está desbloqueada: esto protege de quien coge el teléfono
// abierto. Por eso no basta con haber entrado, y se pide cada vez que se abre.
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Keyboard, StyleSheet, View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Ilustracion } from '@shared/components/Ilustracion';
import { PantallaBase } from '@shared/components/PantallaBase';
import { ProveedorALaVista, useALaVista } from '@shared/navigation/atras';
import { pedirDesbloqueoBiometrico } from '@shared/services/keys/almacenSeguro';
import { useIdentificarse } from '@shared/services/seguridad/useIdentificarse';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsPuertaDelArca {
  /** Si lo que hay detrás está en el Arca. */
  readonly cerrada: boolean;
  /**
   * Se cierra también al dejar la aplicación, y al volver hay que identificarse otra vez. Lo de
   * detrás no se pierde: se tapa, como al bloquear.
   */
  readonly seCierraAlSalir?: boolean;
  readonly alVolver: () => void;
  readonly children: ReactNode;
}

export function PuertaDelArca({
  cerrada,
  seCierraAlSalir = false,
  alVolver,
  children,
}: PropsPuertaDelArca) {
  // Lo que había al abrir. Meterlo en el Arca mientras se escribe no puede
  // cerrárselo a quien lo está escribiendo.
  const [abierta, setAbierta] = useState(!cerrada);
  const [seHaAbierto, setSeHaAbierto] = useState(abierta);
  const aLaVista = useALaVista();

  useEffect(() => {
    if (!seCierraAlSalir) return;
    const suscripcion = AppState.addEventListener('change', (estado) => {
      // `inactive` no: es lo que pasa mientras se pide la cara o la huella.
      if (estado !== 'background') return;
      Keyboard.dismiss();
      setAbierta(false);
    });
    return () => suscripcion.remove();
  }, [seCierraAlSalir]);

  const puerta = abierta ? null : (
    <Cerrada
      // Al volver puede estar pidiéndose ya para entrar en la aplicación: dos a la vez no salen.
      alAparecer={!seHaAbierto}
      alAbrir={() => {
        setAbierta(true);
        setSeHaAbierto(true);
      }}
      alVolver={alVolver}
    />
  );
  if (!seCierraAlSalir) return puerta ?? <>{children}</>;
  return (
    <>
      {seHaAbierto ? (
        <View
          style={abierta ? styles.lleno : styles.oculto}
          accessibilityElementsHidden={!abierta}
          importantForAccessibility={abierta ? 'auto' : 'no-hide-descendants'}
        >
          <ProveedorALaVista value={aLaVista && abierta}>{children}</ProveedorALaVista>
        </View>
      ) : null}
      {puerta}
    </>
  );
}

const styles = StyleSheet.create({
  lleno: { flex: 1 },
  oculto: { display: 'none' },
});

function Cerrada({
  alAparecer,
  alAbrir,
  alVolver,
}: {
  /** Pide identificarse sin esperar a que se pulse. */
  readonly alAparecer: boolean;
  readonly alAbrir: () => void;
  readonly alVolver: () => void;
}) {
  const { t } = useTranslation();
  const tema = useTema();
  const identificar = useCallback(async () => {
    const esQuienDice = await pedirDesbloqueoBiometrico(t('arca.motivo'));
    if (esQuienDice) alAbrir();
    return esQuienDice;
  }, [alAbrir, t]);
  const { intentando, claveError, intentar } = useIdentificarse(identificar, { alAparecer });

  return (
    <PantallaBase titulo={t('arca.titulo')} descripcion={t('arca.descripcion')} alVolver={alVolver}>
      <View style={{ flex: 1, gap: tema.espaciado.md }}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Ilustracion icono="privacidad" />
        </View>
        {claveError === null ? null : <Aviso clase="error" texto={t(claveError)} />}
        <Boton
          etiqueta={t('arca.identificarme')}
          cargando={intentando}
          onPress={() => void intentar()}
        />
      </View>
    </PantallaBase>
  );
}

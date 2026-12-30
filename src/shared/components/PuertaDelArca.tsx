// Lo que se guarda en el Arca no se enseña sin identificarse otra vez.
//
// La aplicación ya está desbloqueada: esto protege de quien coge el teléfono
// abierto. Por eso no basta con haber entrado, y se pide cada vez que se abre.
import { useCallback, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Ilustracion } from '@shared/components/Ilustracion';
import { PantallaBase } from '@shared/components/PantallaBase';
import { pedirDesbloqueoBiometrico } from '@shared/services/keys/almacenSeguro';
import { useIdentificarse } from '@shared/services/seguridad/useIdentificarse';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsPuertaDelArca {
  /** Si lo que hay detrás está en el Arca. */
  readonly cerrada: boolean;
  readonly alVolver: () => void;
  readonly children: ReactNode;
}

export function PuertaDelArca({ cerrada, alVolver, children }: PropsPuertaDelArca) {
  // Lo que había al abrir. Meterlo en el Arca mientras se escribe no puede
  // cerrárselo a quien lo está escribiendo.
  const [abierta, setAbierta] = useState(!cerrada);

  if (abierta) return <>{children}</>;
  return <Cerrada alAbrir={() => setAbierta(true)} alVolver={alVolver} />;
}

function Cerrada({
  alAbrir,
  alVolver,
}: {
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
  const { intentando, claveError, intentar } = useIdentificarse(identificar, {
    alAparecer: true,
  });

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

// El retrato de la cabecera del Perfil: al tocarlo se pone una foto, se cambia o se quita.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Monograma } from '@shared/components/Monograma';
import { Pulsable } from '@shared/components/Pulsable';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsRetratoPulsable {
  readonly nombre: string;
  readonly foto: string | null;
  readonly alTocar: () => void;
}

/** La cámara de la esquina, que es lo que dice que se puede tocar. */
const LADO_DE_LA_CAMARA = 28;
/** Lo que la órbita se separa del retrato: con ello, la cámara se apoya en su borde. */
const HACIA_DENTRO = 6;

export function RetratoPulsable({ nombre, foto, alTocar }: PropsRetratoPulsable) {
  const { t } = useTranslation();
  const { colores, escena, radios } = useTema();
  return (
    <Pulsable
      onPress={alTocar}
      accessibilityLabel={t(foto === null ? 'perfil.retrato.poner' : 'perfil.retrato.cambiar')}
    >
      <Monograma nombre={nombre} foto={foto} tamano="grande" enBlanco enOrbita />
      <View
        style={{
          position: 'absolute',
          right: HACIA_DENTRO,
          bottom: HACIA_DENTRO,
          width: LADO_DE_LA_CAMARA,
          height: LADO_DE_LA_CAMARA,
          borderRadius: radios.completo,
          alignItems: 'center',
          justifyContent: 'center',
          // Los del retrato: en una cabecera de color, el acento es blanco.
          backgroundColor: escena.sobre,
          boxShadow: colores.fichaSombra,
        }}
      >
        <Icono nombre="camara" color={escena.sobreBlanco} tamano={15} />
      </View>
    </Pulsable>
  );
}

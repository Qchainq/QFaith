// Lo que se ve cuando no hay nada, o cuando no se ha podido traer.
//
// Invita, no reprocha: el texto lo pone quien llama y la ilustración hace que
// una pantalla sin contenido no parezca una pantalla rota.
//
// En un teléfono nuevo, lo de la persona puede no haber llegado todavía. Ahí no se le dice
// que no tiene nada: se le dice por qué no lo ve.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { NombreIcono } from '@shared/components/Icono';
import { Ilustracion } from '@shared/components/Ilustracion';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';
import type { NombreTinte } from '@shared/theme/tokens';

export interface PropsEstadoVacio {
  readonly icono: NombreIcono;
  readonly tinte?: NombreTinte;
  /** Ya traducidos por quien llama. */
  readonly titulo?: string;
  readonly mensaje: string;
  /** Lo que saldría aquí lo escribió la persona, y podría estar por llegar de la nube. */
  readonly loTuyo?: boolean;
  readonly children?: ReactNode;
}

export function EstadoVacio({
  icono,
  tinte,
  loTuyo = false,
  children,
  ...dicho
}: PropsEstadoVacio) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const porTraer = useEstadoSincronizacion((estado) => (loTuyo ? estado.porTraer : null));
  const titulo = porTraer === null ? dicho.titulo : t('sincronizacion.porTraer.titulo');
  const mensaje = porTraer === null ? dicho.mensaje : t(`sincronizacion.porTraer.${porTraer}`);
  return (
    <View
      style={{
        flexGrow: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: espaciado.lg,
        paddingVertical: espaciado.xl,
      }}
    >
      <Ilustracion icono={icono} {...(tinte === undefined ? {} : { tinte })} />
      <View style={{ gap: espaciado.sm, alignItems: 'center' }}>
        {titulo === undefined ? null : (
          <Texto nivel="tituloSecundario" serif style={{ textAlign: 'center' }}>
            {titulo}
          </Texto>
        )}
        <Texto nivel="texto" tono="secundario" style={{ textAlign: 'center', maxWidth: 270 }}>
          {mensaje}
        </Texto>
      </View>
      {children}
    </View>
  );
}

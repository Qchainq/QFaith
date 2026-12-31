// En un teléfono nuevo, por qué no está todavía lo que la persona ya tenía.
//
// Va encima de lo que se ofrece a quien empieza: sin decirlo, se empezaría otra vez algo que
// está a punto de llegar. Donde solo hay un hueco lo dice `EstadoVacio`.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { useEstadoSincronizacion } from '@shared/state/estadoSincronizacion';

export interface PropsAvisoPorTraer {
  /** Donde se arregla, si depende de la persona. */
  readonly alAbrirPerfil?: () => void;
}

export function AvisoPorTraer({ alAbrirPerfil }: PropsAvisoPorTraer) {
  const { t } = useTranslation();
  const porTraer = useEstadoSincronizacion((estado) => estado.porTraer);
  if (porTraer === null) return null;
  const seArregla = porTraer === 'apagada' || porTraer === 'esperaWifi';
  return (
    <Aviso
      icono="nube"
      titulo={t('sincronizacion.porTraer.titulo')}
      texto={t(`sincronizacion.porTraer.${porTraer}`)}
    >
      {seArregla && alAbrirPerfil !== undefined ? (
        <Boton
          compacto
          variante="texto"
          etiqueta={t('sincronizacion.porTraer.irAlPerfil')}
          onPress={alAbrirPerfil}
        />
      ) : null}
    </Aviso>
  );
}

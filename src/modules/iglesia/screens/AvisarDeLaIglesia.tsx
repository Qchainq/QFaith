// Avisar de un abuso en lo que publica una iglesia: ella misma, un grupo, un evento o un
// sermón. Es la misma hoja que la de una oración compartida.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { falloDeLoUltimo } from '@shared/errores/fallos';
import { MOTIVOS } from '@shared/services/supabase/repositorioComparticion';
import type {
  RepositorioOrganizarIglesia,
  SobreQueSeAvisa,
} from '@shared/services/supabase/repositorioOrganizarIglesia';

import { useAccionDeOrganizar } from '../hooks/useOrganizar';
import { PantallaAvisarDeAbuso } from './PantallaAvisarDeAbuso';

export interface PropsAvisarDeLaIglesia {
  readonly sobre: SobreQueSeAvisa;
  readonly id: string;
  /** Inyectable para las pruebas: evita depender de la red. */
  readonly repositorio?: RepositorioOrganizarIglesia | undefined;
  readonly alCerrar: () => void;
}

export function AvisarDeLaIglesia({ sobre, id, repositorio, alCerrar }: PropsAvisarDeLaIglesia) {
  const { t } = useTranslation();
  const accion = useAccionDeOrganizar(repositorio);

  if (accion.isSuccess) {
    return (
      <PantallaBase forma="formulario" titulo={t('compartir.recibidas.avisar')} alVolver={alCerrar}>
        <EstadoVacio
          icono="hecho"
          tinte="oliva"
          titulo={t('iglesia.avisar.hecho')}
          mensaje={t('iglesia.avisar.hechoTexto')}
        >
          <Boton etiqueta={t('comun.volver')} onPress={alCerrar} />
        </EstadoVacio>
      </PantallaBase>
    );
  }
  return (
    <PantallaAvisarDeAbuso
      motivos={MOTIVOS}
      nota={t(`iglesia.avisar.nota.${sobre}`)}
      trabajando={accion.isPending}
      fallo={falloDeLoUltimo([accion, 'errores.cambio'])}
      alEnviar={(motivo) => accion.mutate({ hacer: 'avisar', sobre, id, motivo })}
      alCerrar={alCerrar}
    />
  );
}

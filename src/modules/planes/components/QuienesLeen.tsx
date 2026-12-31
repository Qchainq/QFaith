// Quiénes participan en una lectura, por su nombre y en orden. Nada más: de lo que ha leído
// cada cual aquí no se dice nada.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { PersonaEnFila } from '@modules/iglesia/components/PersonaDeIglesia';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Cargando } from '@shared/components/Cargando';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Insignia } from '@shared/components/Insignia';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import { esLetraGrande } from '@shared/theme/dimensiones';

import type { AlguienDelGrupo } from '../models/loDelGrupo';

export interface PropsQuienesLeen {
  /** `undefined` mientras llegan. */
  readonly personas: readonly AlguienDelGrupo[] | undefined;
  readonly sinCargar: CargaFallida | null;
  readonly organizadorId: string | null;
  readonly alCerrar: () => void;
}

export function QuienesLeen({ personas, sinCargar, organizadorId, alCerrar }: PropsQuienesLeen) {
  const { t } = useTranslation();
  const organiza = t('planes.grupo.grupo.organiza');
  // Al lado del nombre lo dejaría sin sitio, y partiría hasta el más corto: va debajo.
  const debajo = esLetraGrande(useWindowDimensions().fontScale);
  return (
    <HojaInferior titulo={t('planes.grupo.grupo.quienes')} alCerrar={alCerrar}>
      {sinCargar !== null ? <AvisoDeCarga carga={sinCargar} /> : null}
      {personas === undefined && sinCargar === null ? (
        <Cargando mensaje={t('comun.cargando')} />
      ) : null}
      <View>
        {(personas ?? []).map(({ usuarioId, nombre, soyYo }) => (
          <PersonaEnFila
            key={usuarioId}
            nombre={nombre}
            {...(soyYo ? { titulo: t('planes.grupo.llevo.tuya') } : {})}
            {...(usuarioId !== organizadorId
              ? {}
              : debajo
                ? { detalle: organiza }
                : {
                    // Sola en su caja, la insignia queda a la altura del nombre.
                    fin: (
                      <View>
                        <Insignia tinte="oliva" texto={organiza} />
                      </View>
                    ),
                  })}
          />
        ))}
      </View>
      {personas?.length === 1 ? (
        <Texto nivel="nota" tono="secundario">
          {t('planes.grupo.grupo.sinNadie')}
        </Texto>
      ) : null}
    </HojaInferior>
  );
}

// Quiénes participan en una lectura, por su nombre y en orden. De lo que ha leído cada cual aquí no
// se dice nada. A una de invitación puede haber entrado quien no debía: ahí la saca quien organiza.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { PersonaEnFila } from '@modules/iglesia/components/PersonaDeIglesia';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { Cargando } from '@shared/components/Cargando';
import { Fila } from '@shared/components/Fila';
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
  /** Solo para quien organiza, y en las de invitación. */
  readonly alSacar?: ((persona: AlguienDelGrupo) => void) | undefined;
  /** Donde el nombre se elige: las que no son de una iglesia. */
  readonly alCambiarMiNombre?: (() => void) | undefined;
  readonly alCerrar: () => void;
}

export function QuienesLeen({
  personas,
  sinCargar,
  organizadorId,
  alSacar,
  alCambiarMiNombre,
  alCerrar,
}: PropsQuienesLeen) {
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
        {(personas ?? []).map((persona) => {
          const { usuarioId, nombre, soyYo } = persona;
          const laOrganiza = usuarioId === organizadorId;
          return (
            <PersonaEnFila
              key={usuarioId}
              nombre={nombre}
              {...(soyYo ? { titulo: t('planes.grupo.llevo.tuya') } : {})}
              {...(laOrganiza && debajo ? { detalle: organiza } : {})}
              // Sola en su caja, la insignia queda a la altura del nombre.
              fin={
                laOrganiza && !debajo ? (
                  <View>
                    <Insignia tinte="oliva" texto={organiza} />
                  </View>
                ) : alSacar === undefined || soyYo ? undefined : (
                  <Boton
                    compacto
                    variante="texto"
                    destructivo
                    etiqueta={t('planes.grupo.grupo.sacar')}
                    accessibilityLabel={t('planes.grupo.grupo.sacarA', {
                      nombre: nombre ?? t('planes.grupo.sinNombre'),
                    })}
                    onPress={() => alSacar(persona)}
                  />
                )
              }
            />
          );
        })}
      </View>
      {personas?.length === 1 ? (
        <Texto nivel="nota" tono="secundario">
          {t('planes.grupo.grupo.sinNadie')}
        </Texto>
      ) : null}
      {alCambiarMiNombre === undefined || personas === undefined ? null : (
        <Fila
          icono="editar"
          tinte="neutro"
          titulo={t('planes.grupo.grupo.miNombre')}
          alPulsar={alCambiarMiNombre}
        />
      )}
    </HojaInferior>
  );
}

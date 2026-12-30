// A quién de la iglesia se le encarga algo. Se abre encima de lo que se estaba haciendo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import type { PersonaDeIglesia as Persona } from '@shared/services/supabase/repositorioOrganizarIglesia';
import { useTema } from '@shared/theme/ProveedorTema';

import { ordenarPersonas } from '../use-cases/personas';
import { BuscarPersona, ListaDePersonas } from './ListaDePersonas';

export interface PropsElegirPersona {
  /** `undefined` mientras se traen. */
  readonly personas: readonly Persona[] | undefined;
  readonly sinCargar: CargaFallida | null;
  /** `null` es nadie, por ahora. */
  readonly alElegir: (persona: Persona | null) => void;
}

export function ElegirPersona({ personas, sinCargar, alElegir }: PropsElegirPersona) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const [buscado, setBuscado] = useState('');
  if (personas === undefined) {
    return sinCargar === null ? (
      <Texto tono="secundario">{t('comun.cargando')}</Texto>
    ) : (
      <AvisoDeCarga carga={sinCargar} />
    );
  }
  return (
    <View style={{ flex: 1, gap: espaciado.md }}>
      <BuscarPersona cuantas={personas.length} buscado={buscado} alBuscar={setBuscado} />
      <ListaDePersonas
        personas={ordenarPersonas(personas)}
        buscado={buscado}
        detalleDe={({ encargo }) => t(`iglesia.roles.${encargo}`)}
        alPrincipio={
          <GrupoFilas>
            <Fila
              icono="ocultar"
              tinte="neutro"
              titulo={t('iglesia.grupo.nadieTodavia')}
              alPulsar={() => alElegir(null)}
            />
          </GrupoFilas>
        }
        alTocar={alElegir}
      />
    </View>
  );
}

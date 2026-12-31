// Lo que ya se escribió hoy sobre este pasaje. No se vuelve a preguntar: se enseña, y para
// cambiarlo está el diario, que es donde vive.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Pasaje } from '@modules/biblia/hooks/usePasaje';
import type { EntradaDiario } from '@modules/diario/models/entradaDiario';
import { Boton } from '@shared/components/Boton';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { ElPasaje } from '../components/ElPasaje';
import { HojaDeReflexion, type PasoDelRecorrido } from '../components/HojaDeReflexion';

export interface PropsPantallaReflexionEscrita {
  readonly entrada: Pick<EntradaDiario, 'id' | 'cuerpo'>;
  readonly cita: string;
  readonly pasaje: Pick<Pasaje, 'texto' | 'atribucion'> | null | undefined;
  readonly paso: PasoDelRecorrido | undefined;
  readonly alTerminar: (entradaId: string) => void;
  readonly alVolver: (() => void) | undefined;
  readonly alAbrirEntrada: ((id: string) => void) | undefined;
}

export function PantallaReflexionEscrita({
  entrada: { id, cuerpo },
  cita,
  pasaje,
  paso,
  alTerminar,
  alVolver,
  alAbrirEntrada,
}: PropsPantallaReflexionEscrita) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  return (
    <HojaDeReflexion
      titulo={t('reflexion.pasaje.pantalla')}
      paso={paso}
      alVolver={alVolver}
      alSeguir={() => alTerminar(id)}
    >
      <ElPasaje cita={cita} pasaje={pasaje} />
      <View style={{ gap: espaciado.sm + espaciado.xs }}>
        <Texto nivel="nota" tono="secundario">
          {t('reflexion.pasaje.yaEscrita')}
        </Texto>
        <Superficie>
          <Texto selectable>{cuerpo}</Texto>
        </Superficie>
        {alAbrirEntrada === undefined ? null : (
          <Boton
            variante="texto"
            etiqueta={t('reflexion.pasaje.abrirEnElDiario')}
            onPress={() => alAbrirEntrada(id)}
          />
        )}
      </View>
    </HojaDeReflexion>
  );
}

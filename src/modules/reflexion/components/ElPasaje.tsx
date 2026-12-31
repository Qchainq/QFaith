// El pasaje del que se escribe, siempre a la vista: nadie tiene que salir para releerlo.
//
// Sin poder traer el texto se queda la cita. Quien lo tiene en papel puede reflexionar igual.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Pasaje } from '@modules/biblia/hooks/usePasaje';
import { Boton } from '@shared/components/Boton';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

/** Un capítulo entero mandaría las preguntas a donde no se ven. */
const LARGO = 420;
const RENGLONES = 6;
/** Los de un versículo corriente, para que al llegar el texto no baje lo de debajo. */
const MIENTRAS = 3;

export interface PropsElPasaje {
  /** «Juan 3:16». */
  readonly cita: string;
  /** `undefined` mientras se busca, y `null` si no se puede tener. */
  readonly pasaje: Pick<Pasaje, 'texto' | 'atribucion'> | null | undefined;
}

export function ElPasaje({ cita, pasaje }: PropsElPasaje) {
  const { t } = useTranslation();
  const { tipografia } = useTema();
  const [entero, setEntero] = useState(false);
  const esLargo = (pasaje?.texto.length ?? 0) > LARGO;
  return (
    <Superficie separacion="sm">
      {pasaje === undefined ? (
        <View style={{ minHeight: tipografia.escala.lectura.alturaLinea * MIENTRAS }} />
      ) : pasaje === null ? null : (
        <Texto
          nivel="lectura"
          serif
          selectable
          {...(esLargo && !entero ? { numberOfLines: RENGLONES } : {})}
        >
          {pasaje.texto}
        </Texto>
      )}
      <Texto nivel="nota" tono="secundario">
        {pasaje === null || pasaje === undefined
          ? cita
          : t('biblia.delDia.cita', { cita, traduccion: pasaje.atribucion })}
      </Texto>
      {esLargo ? (
        <Boton
          variante="texto"
          compacto
          estilo={{ alignSelf: 'flex-start' }}
          etiqueta={t(`reflexion.pasaje.${entero ? 'recoger' : 'entero'}`)}
          onPress={() => setEntero(!entero)}
        />
      ) : null}
    </Superficie>
  );
}

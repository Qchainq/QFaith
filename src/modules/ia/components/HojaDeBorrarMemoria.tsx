// La pregunta antes de borrar todas las conversaciones.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Texto } from '@shared/components/Texto';

export interface PropsHojaDeBorrarMemoria {
  readonly borrando: boolean;
  /** Se intentó y no se pudo. */
  readonly fallo: boolean;
  /** Mientras llega una respuesta: se guardaría en lo que se acaba de borrar. */
  readonly deshabilitada?: boolean;
  readonly alConfirmar: () => void;
  readonly alCancelar: () => void;
}

export function HojaDeBorrarMemoria({
  borrando,
  fallo,
  deshabilitada = false,
  alConfirmar,
  alCancelar,
}: PropsHojaDeBorrarMemoria) {
  const { t } = useTranslation();
  return (
    <HojaInferior titulo={t('ia.borrarMemoria')} alCerrar={alCancelar}>
      <Texto>{t('ia.confirmarBorrado')}</Texto>
      {fallo ? <Aviso clase="error" texto={t('ia.errores.borrado')} /> : null}
      <Boton
        destructivo
        etiqueta={t('ia.borrarTodo')}
        onPress={alConfirmar}
        cargando={borrando}
        deshabilitado={deshabilitada}
      />
    </HojaInferior>
  );
}

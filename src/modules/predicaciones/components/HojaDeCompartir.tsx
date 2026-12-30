// «Compartir el bosquejo»: entero, o la hoja para el grupo.
//
// Sale de la aplicación sin cifrar. Se dice antes de abrir el menú del teléfono, y se ve lo que
// va a salir.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Segmentos } from '@shared/components/Segmentos';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { compartirTexto } from '@shared/services/compartir/texto';

import type { Predicacion } from '../models/predicacion';
import { textoParaCompartir, type QueSeComparte } from '../use-cases/compartir';

const QUE: readonly QueSeComparte[] = ['entero', 'grupo'];
/** De un bosquejo largo, el principio: lo demás se ve al pedirlo. */
const RENGLONES = 7;

export interface PropsHojaDeCompartir {
  readonly predicacion: Predicacion;
  readonly alCerrar: () => void;
}

export function HojaDeCompartir({ predicacion, alCerrar }: PropsHojaDeCompartir) {
  const { t, i18n } = useTranslation();
  const { error, enMarcha, intentar } = useIntento();
  const [que, setQue] = useState<QueSeComparte>('entero');
  const [todo, setTodo] = useState(false);
  const texto = useMemo(
    () => textoParaCompartir(t, i18n.language, predicacion, que),
    [t, i18n.language, predicacion, que],
  );
  const esLargo = texto.split('\n').length > RENGLONES || texto.length > RENGLONES * 45;
  return (
    <HojaInferior titulo={t('predicaciones.compartir.titulo')} alCerrar={alCerrar}>
      <Segmentos
        nombre={t('predicaciones.compartir.que')}
        opciones={QUE.map((valor) => ({ valor, etiqueta: t(`predicaciones.compartir.${valor}`) }))}
        valor={que}
        alElegir={setQue}
      />
      <Superficie tinte="neutro" relleno="md">
        <Texto nivel="nota" {...(todo ? {} : { numberOfLines: RENGLONES })}>
          {texto}
        </Texto>
        {!esLargo ? null : (
          <Boton
            variante="texto"
            compacto
            etiqueta={t(
              todo ? 'predicaciones.compartir.verMenos' : 'predicaciones.compartir.verTodo',
            )}
            onPress={() => setTodo(!todo)}
          />
        )}
      </Superficie>
      <Aviso icono="sinCifrar" texto={t(`predicaciones.compartir.aviso.${que}`)} />
      {error === null ? null : <Aviso clase="error" texto={t(error)} />}
      <Boton
        icono="compartir"
        etiqueta={t('predicaciones.compartir.accion')}
        cargando={enMarcha}
        onPress={() => {
          void intentar(() => compartirTexto(texto), 'predicaciones.compartir.fallo').then(
            (bien) => {
              if (bien) alCerrar();
            },
          );
        }}
      />
    </HojaInferior>
  );
}

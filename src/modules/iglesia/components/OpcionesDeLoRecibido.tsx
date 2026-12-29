// Qué se puede hacer con una petición de otra persona: quitarla, dejar de recibir
// de ella o avisar de un abuso.
//
// Va detrás de su «…»: lo normal es leerla y orar, no defenderse de quien la envía.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Fila } from '@shared/components/Fila';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Texto } from '@shared/components/Texto';

import type { AccionSobreLoRecibido, Recibida } from '../models/compartir';

export interface PropsOpcionesDeLoRecibido {
  readonly peticion: Recibida;
  readonly trabajando: boolean;
  readonly alHacer: (accion: AccionSobreLoRecibido) => void;
  readonly alAvisar: () => void;
  readonly alCerrar: () => void;
}

export function OpcionesDeLoRecibido({
  peticion,
  trabajando,
  alHacer,
  alAvisar,
  alCerrar,
}: PropsOpcionesDeLoRecibido) {
  const { t } = useTranslation();
  const [paso, setPaso] = useState<'quitar' | 'dejar' | null>(null);

  if (paso !== null) {
    return (
      <HojaInferior
        titulo={t(`compartir.recibidas.${paso}`)}
        // Cerrar la pregunta es volver a las opciones, no salir de ellas.
        alCerrar={() => setPaso(null)}
      >
        <Texto>{t(`compartir.recibidas.${paso}Pregunta`)}</Texto>
        <Boton
          destructivo
          etiqueta={t(`compartir.recibidas.${paso}Si`)}
          onPress={() => {
            alHacer({ hacer: paso === 'quitar' ? 'quitar' : 'dejarDeRecibir', peticion });
            alCerrar();
          }}
          deshabilitado={trabajando}
        />
      </HojaInferior>
    );
  }

  return (
    <HojaInferior titulo={peticion.titulo} alCerrar={alCerrar}>
      <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
        {t(`compartir.recibidas.por.${peticion.via}`)}
      </Texto>
      <View>
        <Fila
          icono="papelera"
          tinte="neutro"
          titulo={t('compartir.recibidas.quitar')}
          alPulsar={() => setPaso('quitar')}
        />
        <Fila
          icono="ocultar"
          tinte="neutro"
          titulo={t('compartir.recibidas.dejar')}
          alPulsar={() => setPaso('dejar')}
        />
        <Fila
          icono="aviso"
          tinte="error"
          tono="error"
          titulo={t('compartir.recibidas.avisar')}
          alPulsar={alAvisar}
        />
      </View>
    </HojaInferior>
  );
}

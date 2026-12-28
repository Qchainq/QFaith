// Qué se puede hacer con una petición de otra persona: quitarla, dejar de recibir
// de ella o avisar de un abuso.
//
// Va cerrado: lo normal es leerla y orar, no defenderse de quien la envía.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { Interruptor } from '@shared/components/Interruptor';
import { Opciones } from '@shared/components/Opciones';
import { Texto } from '@shared/components/Texto';
import { MOTIVOS, type Motivo } from '@shared/services/supabase/repositorioComparticion';
import { useTema } from '@shared/theme/ProveedorTema';

import type { AccionSobreLoRecibido, Recibida } from '../models/compartir';

export interface PropsOpcionesDeLoRecibido {
  readonly peticion: Recibida;
  readonly trabajando: boolean;
  readonly alHacer: (accion: AccionSobreLoRecibido) => void;
}

export function OpcionesDeLoRecibido({ peticion, trabajando, alHacer }: PropsOpcionesDeLoRecibido) {
  const { t } = useTranslation();
  const tema = useTema();
  const [paso, setPaso] = useState<'cerrado' | 'opciones' | 'avisar'>('cerrado');

  if (paso === 'cerrado') {
    return (
      <Boton
        variante="texto"
        etiqueta={t('compartir.recibidas.opciones')}
        accessibilityHint={peticion.titulo}
        onPress={() => setPaso('opciones')}
      />
    );
  }

  return (
    <View style={{ gap: tema.espaciado.sm }}>
      {paso === 'avisar' ? (
        <AvisarDeAbuso peticion={peticion} trabajando={trabajando} alHacer={alHacer} />
      ) : (
        <>
          <BotonConPregunta
            etiqueta={t('compartir.recibidas.quitar')}
            pregunta={t('compartir.recibidas.quitarPregunta')}
            confirmar={t('compartir.recibidas.quitarSi')}
            alConfirmar={() => alHacer({ hacer: 'quitar', peticion })}
            deshabilitado={trabajando}
          />
          <BotonConPregunta
            etiqueta={t('compartir.recibidas.dejar')}
            pregunta={t('compartir.recibidas.dejarPregunta')}
            confirmar={t('compartir.recibidas.dejarSi')}
            alConfirmar={() => alHacer({ hacer: 'dejarDeRecibir', peticion })}
            deshabilitado={trabajando}
          />
          <Boton
            variante="texto"
            destructivo
            etiqueta={t('compartir.recibidas.avisar')}
            onPress={() => setPaso('avisar')}
            deshabilitado={trabajando}
          />
        </>
      )}
      <Boton variante="texto" etiqueta={t('comun.cerrar')} onPress={() => setPaso('cerrado')} />
    </View>
  );
}

function AvisarDeAbuso({ peticion, trabajando, alHacer }: PropsOpcionesDeLoRecibido) {
  const { t } = useTranslation();
  const [motivo, setMotivo] = useState<Motivo | null>(null);
  const [dejarDeRecibir, setDejarDeRecibir] = useState(true);

  return (
    <>
      <Texto nivel="etiqueta">{t('compartir.recibidas.avisar')}</Texto>
      {/* Lo primero: quien avisa por miedo a que pase algo tiene que saber que nadie
          va a acudir por esto. */}
      <Aviso texto={t('compartir.recibidas.avisarUrgencia')} />
      <Opciones<Motivo | null>
        titulo={t('compartir.recibidas.motivo')}
        opciones={MOTIVOS.map((valor) => ({
          valor,
          etiqueta: t(`compartir.recibidas.motivos.${valor}`),
        }))}
        valor={motivo}
        alElegir={setMotivo}
        deshabilitado={trabajando}
      />
      <Interruptor
        etiqueta={t('compartir.recibidas.avisarDejar')}
        detalle={t('compartir.recibidas.avisarDejarNota')}
        valor={dejarDeRecibir}
        alCambiar={setDejarDeRecibir}
      />
      <Texto nivel="nota" tono="secundario">
        {t('compartir.recibidas.avisarNota')}
      </Texto>
      <Boton
        variante="secundario"
        etiqueta={t('compartir.recibidas.avisarSi')}
        onPress={() => {
          if (motivo !== null) alHacer({ hacer: 'avisar', peticion, motivo, dejarDeRecibir });
        }}
        deshabilitado={trabajando || motivo === null}
      />
    </>
  );
}

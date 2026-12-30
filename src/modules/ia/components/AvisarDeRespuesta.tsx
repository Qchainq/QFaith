// Avisar de una respuesta del Acompañante, sin dejar de ver la conversación.
//
// Las tiendas piden que se pueda hacer desde aquí. Lo que no se pide, y se dice, es lo que
// ponía: la conversación va cifrada y avisar no puede ser la manera de que alguien la lea.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';

import { enlaceDeCorreo } from '@modules/ayuda/use-cases/enlaceDeCorreo';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { HojaInferior } from '@shared/components/HojaInferior';
import { Opciones } from '@shared/components/Opciones';
import { Texto } from '@shared/components/Texto';
import { configuracion } from '@shared/constants/configuracion';
import { mensajeDeFallo, useIntento } from '@shared/errores/fallos';

import { useAvisarDeUnaRespuesta } from '../hooks/useAvisarDeUnaRespuesta';
import { MOTIVOS, type Motivo } from '../models/avisoDeRespuesta';
import type { RepositorioAvisos } from '../repositories/repositorioAvisos';

export interface PropsAvisarDeRespuesta {
  /** El del aviso. Uno por cada vez que se abre: así reintentar no avisa dos veces. */
  readonly id: string;
  readonly alCerrar: () => void;
  /** Inyectables para las pruebas. */
  readonly repositorio?: RepositorioAvisos | undefined;
  readonly correo?: string | null;
}

export function AvisarDeRespuesta({
  id,
  alCerrar,
  repositorio,
  correo = configuracion.ayuda.correo,
}: PropsAvisarDeRespuesta) {
  const { t } = useTranslation();
  const [motivo, setMotivo] = useState<Motivo | null>(null);
  const avisar = useAvisarDeUnaRespuesta(repositorio);

  // Quien avisa de algo peligroso tiene que saber que nadie va a acudir por esto.
  const urgencia =
    motivo === 'harmful' ? <Aviso texto={t('compartir.recibidas.avisarUrgencia')} /> : null;

  return (
    <HojaInferior
      // Enviado, se empieza a leer desde arriba: con la letra grande se había bajado al botón.
      key={avisar.isSuccess ? 'enviado' : 'por enviar'}
      titulo={t('ia.avisar.titulo')}
      alCerrar={alCerrar}
    >
      {avisar.isSuccess ? (
        <>
          <Aviso clase="hecho" texto={t('ia.avisar.gracias')} />
          {urgencia}
          {correo === null ? null : <ContarMas correo={correo} />}
        </>
      ) : (
        <>
          <Opciones<Motivo | null>
            titulo={t('ia.avisar.motivo')}
            opciones={MOTIVOS.map((valor) => ({
              valor,
              etiqueta: t(`ia.avisar.motivos.${valor}`),
            }))}
            valor={motivo}
            alElegir={setMotivo}
            deshabilitado={avisar.isPending}
          />
          {urgencia}
          <Texto nivel="nota" tono="secundario">
            {t(correo === null ? 'ia.avisar.nota' : 'ia.avisar.notaConCorreo')}
          </Texto>
          {avisar.isError ? (
            <Aviso
              clase="error"
              texto={t(
                mensajeDeFallo(avisar.error, 'errores.generico', 'ia.avisar.errores.sinConexion'),
              )}
            />
          ) : null}
          <Boton
            etiqueta={t('ia.avisar.enviar')}
            deshabilitado={motivo === null}
            cargando={avisar.isPending}
            onPress={() => {
              if (motivo !== null) avisar.mutate({ id, motivo });
            }}
          />
        </>
      )}
    </HojaInferior>
  );
}

/** Con sus palabras y desde su correo: lo que quiera que se lea lo pone la persona. */
function ContarMas({ correo }: { readonly correo: string }) {
  const { t } = useTranslation();
  const { error, intentar } = useIntento();
  return (
    <>
      <Texto nivel="nota" tono="secundario">
        {t('ia.avisar.contarMas')}
      </Texto>
      <Boton
        variante="secundario"
        icono="correo"
        etiqueta={t('ia.avisar.escribir')}
        onPress={() =>
          void intentar(
            () =>
              Linking.openURL(
                enlaceDeCorreo({ para: correo, asunto: t('ia.avisar.asunto'), cuerpo: '' }),
              ),
            'ayuda.contacto.sinCorreo',
          )
        }
      />
      {error === null ? null : <Aviso clase="error" texto={t(error, { correo })} />}
    </>
  );
}

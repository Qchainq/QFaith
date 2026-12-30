// Tercera parada: la idea en una frase, y para qué se va a decir.
import { useTranslation } from 'react-i18next';

import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { Proposito } from '@shared/services/contenido/predicacion';

import type { PropsDeParada } from '../components/deParada';
import { MarcoDeParada } from '../components/MarcoDeParada';
import { useParteDelTaller } from '../hooks/useParteDelTaller';
import { PREGUNTAS_DE_LA_IDEA, responder, respuestaA } from '../use-cases/estudio';

const PARA_QUE = ['sepa', 'sienta', 'haga'] as const satisfies readonly (keyof Proposito)[];

export function PantallaIdea({ predicacion, alTocar, alIr, alVolver }: PropsDeParada) {
  const { t } = useTranslation();
  const parte = useParteDelTaller(predicacion, 'idea');
  const {
    valores: { idea, proposito, estudio },
    cambiar,
    asentar,
  } = parte;
  const alDejarlo = (): void => void asentar();
  const comun = { onBlur: alDejarlo, multiline: true, autoCapitalize: 'sentences' } as const;

  return (
    <MarcoDeParada
      parada="idea"
      predicacion={predicacion}
      guardado={parte}
      alTocar={alTocar}
      alIr={alIr}
      alVolver={alVolver}
    >
      {(seguir) => (
        <Desplazable separacion="lg">
          <Seccion
            titulo={t('predicaciones.laIdea.encontrarla')}
            descripcion={t('predicaciones.laIdea.encontrarlaAyuda')}
          >
            {PREGUNTAS_DE_LA_IDEA.map((pregunta) => (
              <CampoTexto
                key={pregunta}
                {...comun}
                etiqueta={t(`predicaciones.estudio.preguntas.${pregunta}`)}
                value={respuestaA(estudio, pregunta)}
                onChangeText={(texto) =>
                  cambiar(({ estudio: suyo }) => ({ estudio: responder(suyo, pregunta, texto) }))
                }
                lineas={2}
              />
            ))}
          </Seccion>
          <Seccion
            titulo={t('predicaciones.laIdea.titulo')}
            descripcion={t('predicaciones.laIdea.ayuda')}
          >
            <Superficie tinte="acento">
              <CampoTexto
                {...comun}
                enLaHoja="texto"
                etiqueta={t('predicaciones.laIdea.titulo')}
                placeholder={t('predicaciones.laIdea.escribe')}
                value={idea}
                onChangeText={(escrita) => cambiar({ idea: escrita })}
                lineas={2}
              />
            </Superficie>
          </Seccion>
          <Seccion titulo={t('predicaciones.laIdea.paraQue')}>
            <Texto tono="secundario">{t('predicaciones.laIdea.queQuienEscuche')}</Texto>
            {PARA_QUE.map((cual) => (
              <CampoTexto
                key={cual}
                {...comun}
                etiqueta={t(`predicaciones.laIdea.${cual}`)}
                value={proposito[cual]}
                onChangeText={(texto) =>
                  cambiar(({ proposito: suyo }) => ({ proposito: { ...suyo, [cual]: texto } }))
                }
                lineas={1}
              />
            ))}
          </Seccion>
          {seguir}
        </Desplazable>
      )}
    </MarcoDeParada>
  );
}

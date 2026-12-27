// Un día de un plan. Pantalla pura.
//
// El día se lee, se piensa y, si a la persona le apetece, se escribe. Las tres
// cosas en ese orden y ninguna obligatoria: **la reflexión es opcional y se
// dice**, porque una caja de texto sin más invita a pensar que hay que
// rellenarla.
//
// El botón dice «marcar como leído», no «completar»: leer no es cumplir.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { CampoTexto } from '@shared/components/CampoTexto';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PunteoDorado } from '@shared/components/PunteoDorado';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';

import type { DiaCompletado, DiaPlan } from '../models/plan';

export interface PropsPantallaDiaPlan {
  readonly dia: DiaPlan | null;
  readonly leido: DiaCompletado | null;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly cargando?: boolean;
  readonly guardando?: boolean;
  readonly alMarcarLeido: (reflexion: string) => void;
  readonly alVolver: () => void;
}

export function PantallaDiaPlan({
  dia,
  leido,
  cargando = false,
  fallo = null,
  guardando = false,
  alMarcarLeido,
  alVolver,
}: PropsPantallaDiaPlan) {
  const { t } = useTranslation();

  if (cargando) {
    return (
      <PantallaBase
        titulo={t('planes.titulo')}
        mensajeCargando={t('comun.cargando')}
        alVolver={alVolver}
      />
    );
  }

  // El plan cambió y ese día ya no está. Decir «Cargando…» sería para siempre.
  if (dia === null) {
    return (
      <PantallaBase titulo={t('planes.titulo')} alVolver={alVolver}>
        <ErrorDePantalla mensaje={t('planes.sinDia')} />
      </PantallaBase>
    );
  }

  return (
    <DiaAbierto
      // Cada día es otro formulario: compartido, la reflexión de uno se quedaba
      // escrita en el siguiente.
      key={dia.numero}
      dia={dia}
      leido={leido}
      fallo={fallo}
      guardando={guardando}
      alMarcarLeido={alMarcarLeido}
      alVolver={alVolver}
    />
  );
}

interface PropsDiaAbierto {
  readonly dia: DiaPlan;
  readonly fallo: string | null;
  readonly leido: DiaCompletado | null;
  readonly guardando: boolean;
  readonly alMarcarLeido: (reflexion: string) => void;
  readonly alVolver: () => void;
}

/**
 * Aparte para que el campo nazca cuando ya se sabe qué se escribió: antes nacía
 * vacío, y volver a guardar borraba la reflexión.
 */
function DiaAbierto({ dia, fallo, leido, guardando, alMarcarLeido, alVolver }: PropsDiaAbierto) {
  const { t } = useTranslation();
  const guardada = leido?.reflexion ?? '';
  const [reflexion, setReflexion] = useState(guardada);

  const yaLeido = leido !== null && leido.completadoEn !== null;

  return (
    <PantallaBase
      titulo={dia.titulo.length > 0 ? dia.titulo : t('planes.titulo')}
      alVolver={alVolver}
      sinGuardar={reflexion !== guardada}
      fallo={fallo}
    >
      <Desplazable separacion="lg">
        {dia.referencias.length > 0 && (
          <Superficie separacion="xs">
            <Texto nivel="etiqueta" tono="secundario">
              {t('planes.pasajes')}
            </Texto>
            {dia.referencias.map((referencia) => (
              <Texto
                key={`${referencia.libro}-${referencia.capitulo}`}
                nivel="subtitulo"
                espiritual
              >
                {referencia.versiculoInicial === undefined
                  ? `${referencia.libro} ${referencia.capitulo}`
                  : `${referencia.libro} ${referencia.capitulo}:${referencia.versiculoInicial}` +
                    (referencia.versiculoFinal === undefined
                      ? ''
                      : `-${referencia.versiculoFinal}`)}
              </Texto>
            ))}
          </Superficie>
        )}

        {dia.contenido.length > 0 && <Texto>{dia.contenido}</Texto>}

        {dia.preguntas.length > 0 && (
          <Seccion titulo={t('planes.preguntas')}>
            {dia.preguntas.map((pregunta) => (
              <PunteoDorado key={pregunta}>
                <Texto tono="secundario">{pregunta}</Texto>
              </PunteoDorado>
            ))}
          </Seccion>
        )}

        {/* La etiqueta dice «opcional». Sin eso, la caja sola se lee como
            deber. */}
        <CampoTexto
          etiqueta={t('planes.reflexion')}
          value={reflexion}
          onChangeText={setReflexion}
          multiline
          numberOfLines={5}
        />

        <Boton
          etiqueta={
            guardando
              ? t('planes.marcando')
              : yaLeido
                ? t('planes.guardarReflexion')
                : t('planes.marcarLeido')
          }
          onPress={() => alMarcarLeido(reflexion)}
          deshabilitado={guardando}
        />
      </Desplazable>
    </PantallaBase>
  );
}

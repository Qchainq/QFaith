// El objetivo de una semana, escrito por quien organiza. Pantalla pura.
//
// Lo lee todo el grupo y no va cifrado, como el nombre de la lectura: se dice antes de escribirlo.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { LARGO_DEL_OBJETIVO } from '@shared/services/supabase/repositorioLecturaEnGrupo';

import type { SemanaDelGrupo } from '../use-cases/guiaDelGrupo';

const IDEAS = ['orar', 'llamar', 'casa', 'servir', 'memoria', 'contar'] as const;

export interface PropsPantallaPonerObjetivo {
  readonly semana: SemanaDelGrupo;
  /** Con `null` se quita el que hay puesto. */
  readonly alGuardar: (texto: string | null) => Promise<void>;
  /** Cada vez que cambia si hay algo sin guardar. */
  readonly alTocar?: (sinGuardar: boolean) => void;
  readonly alVolver: () => void;
}

export function PantallaPonerObjetivo({
  semana: { cual, titulo, objetivo, delPlan },
  alGuardar,
  alTocar,
  alVolver,
}: PropsPantallaPonerObjetivo) {
  const { t } = useTranslation();
  const puesto = objetivo === null || objetivo.id === null ? '' : objetivo.texto;
  const [valores, setValores] = useState({ texto: puesto });
  const { error, enMarcha, intentar } = useIntento(valores);
  const limpio = valores.texto.trim();
  const sinGuardar = limpio !== puesto;
  useEffect(() => alTocar?.(sinGuardar), [alTocar, sinGuardar]);
  const quitar = delPlan === null ? 'quitar' : 'volver';
  return (
    <PantallaBase
      forma="formulario"
      titulo={t('planes.grupo.objetivo.soloSemana', { cual })}
      alVolver={alVolver}
      volverInactivo={enMarcha}
      sinGuardar={sinGuardar}
      fallo={error}
      guardar={{
        etiqueta: t('comun.guardar'),
        cargando: enMarcha,
        deshabilitado: limpio === '' || !sinGuardar,
        alPulsar: () => void intentar(() => alGuardar(limpio), 'errores.guardar'),
      }}
    >
      <Desplazable separacion="lg">
        {/* Entre los dos botones de arriba no cabe. */}
        {titulo === null ? null : (
          <Texto nivel="subtitulo" serif accessibilityRole="header">
            {titulo}
          </Texto>
        )}
        <CampoTexto
          etiqueta={t('planes.grupo.ponerObjetivo.campo')}
          ayuda={t('planes.grupo.ponerObjetivo.ayuda')}
          value={valores.texto}
          onChangeText={(texto) => setValores({ texto })}
          maxLength={LARGO_DEL_OBJETIVO}
          autoCapitalize="sentences"
          multiline
        />
        {delPlan === null ? null : (
          <Texto nivel="nota" tono="secundario">
            {t('planes.grupo.ponerObjetivo.delPlan', { objetivo: delPlan })}
          </Texto>
        )}
        <Seccion titulo={t('planes.grupo.ponerObjetivo.ideas')}>
          <GrupoFilas>
            {IDEAS.map((cualIdea) => {
              const idea = t(`planes.grupo.ponerObjetivo.idea.${cualIdea}`);
              return (
                <Fila
                  key={cualIdea}
                  icono="luz"
                  tinte="dorado"
                  titulo={idea}
                  elegida={limpio === idea}
                  alPulsar={() => setValores({ texto: idea })}
                />
              );
            })}
          </GrupoFilas>
        </Seccion>
        {puesto === '' ? null : (
          <BotonConPregunta
            etiqueta={t(`planes.grupo.ponerObjetivo.${quitar}`)}
            pregunta={t(`planes.grupo.ponerObjetivo.${quitar}Pregunta`)}
            confirmar={t(`planes.grupo.ponerObjetivo.${quitar}`)}
            deshabilitado={enMarcha}
            alConfirmar={() => void intentar(() => alGuardar(null), 'errores.guardar')}
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}

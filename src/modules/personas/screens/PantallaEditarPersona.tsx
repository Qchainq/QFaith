// Añadir a alguien, o corregir lo que se sabe de ella.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import type { AvisosDelFormulario } from '@modules/notificaciones/components/SeccionRecordatorio';
import { SituacionDelAviso } from '@modules/notificaciones/components/SituacionDelAviso';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';

import { CampoDeCadaCuanto } from '../components/CampoDeCadaCuanto';
import { CampoDeCumple } from '../components/CampoDeCumple';
import {
  cumpleDe,
  formularioDe,
  LARGO_DE_LAS_NOTAS,
  LARGO_DEL_NOMBRE,
  type BorradorPersona,
  type FormularioPersona,
  type Persona,
} from '../models/persona';
import { proximoAvisoDeCumple } from '../use-cases/avisoDeCumple';
import { borradorDe } from '../use-cases/prepararPersona';
import { seguido } from '../use-cases/quienEs';

export interface PropsPantallaEditarPersona {
  /** Sin ella, es alguien nuevo. */
  readonly persona?: Persona;
  /** Cómo se llaman las demás, para decir si ya hay alguien así. */
  readonly nombresDeOtras: readonly string[];
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioPersona>;
  /** Para decir antes de guardar si el aviso va a sonar. */
  readonly avisos: AvisosDelFormulario;
  readonly alGuardar: (borrador: BorradorPersona) => Promise<void>;
  readonly alCancelar: () => void;
}

export function PantallaEditarPersona({
  persona,
  nombresDeOtras,
  aMedias,
  avisos,
  alGuardar,
  alCancelar,
}: PropsPantallaEditarPersona) {
  const { t } = useTranslation();
  const formulario = useFormulario<FormularioPersona>({
    partida: formularioDe(persona),
    esNuevo: persona === undefined,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { nombre, mes, dia, avisoDeCumple, cadaCuanto, notas } = valores;
  const { error, enMarcha, intentar } = useIntento(valores);
  const [abierto, setAbierto] = useState<'cumple' | 'cadaCuanto' | null>(null);
  const alternar = (cual: 'cumple' | 'cadaCuanto') => ({
    abierto: abierto === cual,
    alAlternar: () => setAbierto(abierto === cual ? null : cual),
  });

  const suId = persona?.id ?? '';
  const cumple = cumpleDe({ mes, dia });
  const pedido = proximoAvisoDeCumple({ id: suId, cumple, avisoDeCumple }, new Date());
  const situacion = pedido === undefined ? null : avisos.situacionDe(pedido);
  const como = seguido(nombre);
  const yaHay = como !== '' && nombresDeOtras.some((otro) => seguido(otro) === como);
  const seCorrige = persona !== undefined && como !== '' && como !== seguido(persona.nombre);

  const guardar = () =>
    intentar(async () => {
      await alGuardar({ ...(persona === undefined ? {} : { id: suId }), ...borradorDe(valores) });
      await descartar();
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={t(persona === undefined ? 'personas.nueva' : 'personas.editar')}
      forma="formulario"
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: t(enMarcha ? 'comun.guardando' : 'comun.guardar'),
        alPulsar: () => void guardar(),
        cargando: enMarcha,
      }}
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        <CampoTexto
          etiqueta={t('personas.escribir.nombre')}
          value={nombre}
          // Una coma separa a dos personas donde se escribe con quién.
          onChangeText={(escrito) => cambiar({ nombre: escrito.replace(/,/g, '') })}
          maxLength={LARGO_DEL_NOMBRE}
          autoCapitalize="words"
          autoCorrect={false}
          {...(seCorrige ? { ayuda: t('personas.escribir.elDeAntes') } : {})}
        />
        {yaHay ? (
          <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
            {t('personas.escribir.yaHay')}
          </Texto>
        ) : null}

        <Tramo>
          <GrupoFilas>
            <CampoDeCumple mes={mes} dia={dia} alCambiar={cambiar} {...alternar('cumple')} />
            {cumple === null ? null : (
              <Interruptor
                icono="notificaciones"
                tinte="arcilla"
                etiqueta={t('personas.escribir.avisar')}
                explicacion={t('personas.escribir.avisoPrivado')}
                valor={avisoDeCumple}
                alCambiar={(avisar) => cambiar({ avisoDeCumple: avisar })}
              />
            )}
          </GrupoFilas>
        </Tramo>
        {situacion === null && avisos.error === null ? null : (
          <Superficie relleno="md">
            <SituacionDelAviso situacion={situacion} avisos={avisos} />
          </Superficie>
        )}
        <Tramo>
          <GrupoFilas>
            <CampoDeCadaCuanto
              valor={cadaCuanto}
              alCambiar={(cada) => cambiar({ cadaCuanto: cada })}
              {...alternar('cadaCuanto')}
            />
          </GrupoFilas>
        </Tramo>

        <CampoTexto
          etiqueta={t('personas.ficha.notas')}
          opcional
          value={notas}
          onChangeText={(escrito) => cambiar({ notas: escrito })}
          maxLength={LARGO_DE_LAS_NOTAS}
          multiline
          lineas={4}
          autoCapitalize="sentences"
        />
        <NotaPrivada texto={t('personas.escribir.privacidad')} />
      </Desplazable>
    </PantallaBase>
  );
}

// Un grupo: cómo se llama, de qué tipo es y cuándo se reúne. Pantalla pura.
//
// Con el nombre basta para crearlo. Lo demás se pone ahora o cuando se sepa.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard } from 'react-native';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { CampoHora } from '@shared/components/CampoHora';
import { CampoQueAbre } from '@shared/components/CampoQueAbre';
import { CampoTexto } from '@shared/components/CampoTexto';
import { DiasDeLaSemana } from '@shared/components/DiasDeLaSemana';
import { Desplazable } from '@shared/components/Desplazable';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';
import { CLASES_DE_GRUPO, LARGOS } from '@shared/services/supabase/repositorioOrganizarIglesia';

import { ElegirPersona, type PropsElegirPersona } from '../components/ElegirPersona';
import type { FormularioGrupo } from '../models/organizar';
import { juntarConLoDeAhora } from '../use-cases/juntarConLoDeAhora';

export interface PropsPantallaEscribirGrupo {
  readonly partida: FormularioGrupo;
  readonly esNuevo: boolean;
  readonly aMedias?: AMedias<FormularioGrupo>;
  /** De entre quiénes se elige a quien lo lleva. En uno que ya existe se cambia desde fuera. */
  readonly deLaIglesia: Pick<PropsElegirPersona, 'personas' | 'sinCargar'>;
  /** Cómo está ahora, si ya existe: alguien más ha podido cambiarlo. */
  readonly leerLoDeAhora?: (() => Promise<FormularioGrupo | null>) | undefined;
  readonly alGuardar: (escrito: FormularioGrupo) => Promise<void>;
  readonly alCancelar: () => void;
}

export function PantallaEscribirGrupo({
  partida,
  esNuevo,
  aMedias,
  deLaIglesia,
  leerLoDeAhora,
  alGuardar,
  alCancelar,
}: PropsPantallaEscribirGrupo) {
  const { t } = useTranslation();
  const formulario = useFormulario<FormularioGrupo>({
    partida,
    esNuevo,
    aMedias,
    loQueCuenta: ({ id: _, ...escrito }) => escrito,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { error, enMarcha, intentar } = useIntento(valores);
  const [eligiendo, setEligiendo] = useState(false);
  const quien = deLaIglesia.personas?.find(({ usuarioId }) => usuarioId === valores.quienLoLleva);

  const guardar = () =>
    intentar(async () => {
      await alGuardar(await juntarConLoDeAhora(formulario, leerLoDeAhora));
      await descartar();
    }, 'errores.guardar');

  return (
    <PantallaBase
      forma="formulario"
      titulo={t(esNuevo ? 'iglesia.grupo.nuevo' : 'iglesia.grupo.editar')}
      alVolver={alCancelar}
      volverInactivo={enMarcha}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: t(enMarcha ? 'comun.guardando' : 'comun.guardar'),
        cargando: enMarcha,
        deshabilitado: valores.nombre.trim() === '',
        alPulsar: () => {
          Keyboard.dismiss();
          void guardar();
        },
      }}
      encima={
        eligiendo
          ? {
              titulo: t('iglesia.grupo.quienLoLleva'),
              alCerrar: () => setEligiendo(false),
              contenido: (
                <ElegirPersona
                  {...deLaIglesia}
                  alElegir={(persona) => {
                    cambiar({ quienLoLleva: persona?.usuarioId ?? null });
                    setEligiendo(false);
                  }}
                />
              ),
            }
          : null
      }
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        <CampoTexto
          etiqueta={t('iglesia.grupo.nombre')}
          placeholder={t('iglesia.grupo.nombreEjemplo')}
          value={valores.nombre}
          onChangeText={(nombre) => cambiar({ nombre })}
          maxLength={LARGOS.nombreDeGrupo}
        />
        <Opciones
          titulo={t('iglesia.grupo.tipo')}
          opciones={CLASES_DE_GRUPO.map((valor) => ({
            valor,
            etiqueta: t(`iglesia.grupos.tipos.${valor}`),
          }))}
          valor={valores.clase}
          alElegir={(clase) => cambiar({ clase })}
        />
        {esNuevo ? (
          <CampoQueAbre
            etiqueta={t('iglesia.grupo.quienLoLleva')}
            opcional
            valor={valores.quienLoLleva === null ? null : (quien?.nombre ?? t('iglesia.sinNombre'))}
            vacio={t('iglesia.grupo.nadieTodavia')}
            alPulsar={() => setEligiendo(true)}
          />
        ) : null}
        <DiasDeLaSemana
          titulo={t('iglesia.grupo.dias')}
          opcional
          elegidos={valores.dias}
          alElegir={(dias) => cambiar({ dias })}
        />
        <CampoHora
          etiqueta={t('iglesia.grupo.hora')}
          opcional
          conAyuda
          valor={valores.hora}
          alCambiar={(hora) => cambiar({ hora })}
        />
        <CampoTexto
          etiqueta={t('iglesia.grupo.lugar')}
          opcional
          value={valores.lugar}
          onChangeText={(lugar) => cambiar({ lugar })}
          maxLength={LARGOS.lugarDeReunion}
        />
        <CampoTexto
          etiqueta={t('iglesia.grupo.descripcion')}
          opcional
          placeholder={t('iglesia.grupo.descripcionEjemplo')}
          value={valores.descripcion}
          onChangeText={(descripcion) => cambiar({ descripcion })}
          multiline
          lineas={3}
          maxLength={LARGOS.descripcionDeGrupo}
        />
        <NotaPrivada icono="ver" texto={t('iglesia.organizar.loVenTodos')} />
      </Desplazable>
    </PantallaBase>
  );
}

// Preparar la reunión: cuándo es y de qué hablar, con lo leído esa semana y tres preguntas ya
// puestas. Pantalla pura.
//
// Queda en la agenda de quien la prepara, cifrada como lo demás. A nadie le llega un aviso.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Boton } from '@shared/components/Boton';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoHora } from '@shared/components/CampoHora';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { ListaPorMarcar, sinVacios } from '@shared/components/ListaPorMarcar';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { useIntento } from '@shared/errores/fallos';
import { diaDeLaSemanaEnFrase } from '@shared/i18n/fechas';
import { leerHora } from '@shared/services/notificaciones/programacion';
import { useTema } from '@shared/theme/ProveedorTema';

import type { FormularioReunion } from '../models/formulariosDelGrupo';
import type { CalendarioDelGrupo } from '../models/grupo';
import {
  puntosDeLaReunion,
  type LoQueSeBuscaba,
  type ReunionDelGrupo,
} from '../use-cases/reunionDelGrupo';

export interface PropsPantallaReunionDelGrupo {
  readonly calendario: CalendarioDelGrupo;
  /** Lo que buscaba el grupo la semana de ese día, y de qué iba si es un plan guiado. */
  readonly loQueSeBuscaba?: (dia: string) => LoQueSeBuscaba;
  /** Con quién es: el grupo, la iglesia o el nombre de la lectura. */
  readonly nombre: string;
  /** No es de una iglesia: no hay reunión, sino un rato para hablarlo. */
  readonly entreNosotros?: boolean;
  readonly hoy: string;
  /** La próxima vez que se reúnen, si se sabe. Si no, hoy y sin hora. */
  readonly proxima?: { readonly dia: string; readonly hora: string } | null;
  /** El que tendrá la cita. No cambia mientras la pantalla siga abierta. */
  readonly id: string;
  readonly aMedias?: AMedias<FormularioReunion>;
  readonly alApuntar: (reunion: ReunionDelGrupo) => Promise<void>;
  /** Sin ella, se dice que está y ya. */
  readonly alAbrirEnLaAgenda?: ((apunteId: string, dia: string) => void) | undefined;
  readonly alVolver: () => void;
}

export function PantallaReunionDelGrupo({
  calendario,
  loQueSeBuscaba = () => ({}),
  nombre,
  entreNosotros = false,
  hoy,
  proxima = null,
  id,
  aMedias,
  alApuntar,
  alAbrirEnLaAgenda,
  alVolver,
}: PropsPantallaReunionDelGrupo) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const context = entreNosotros ? 'juntos' : '';
  const formulario = useFormulario<FormularioReunion>({
    partida: {
      titulo: t('planes.grupo.reunion.nombrePuesto', { nombre, context }),
      dia: proxima?.dia ?? hoy,
      hora: proxima?.hora ?? '',
      puntos: null,
    },
    esNuevo: true,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar, asentar } = formulario;
  const { titulo, dia, hora } = valores;
  const puntos =
    valores.puntos ??
    puntosDeLaReunion(t, calendario, dia, loQueSeBuscaba(dia)).map((texto, i) => ({
      id: `${id}-${i + 1}`,
      texto,
      hecho: false,
    }));
  const [apuntada, setApuntada] = useState(false);
  const { error, enMarcha, intentar } = useIntento(valores);
  const horaBuena = hora.trim() === '' ? null : leerHora(hora);
  const noVale = titulo.trim() === '' || (hora.trim() !== '' && horaBuena === null);

  // Ya no es de aquí: lo que se quiera cambiar, en la Agenda. Con los campos delante parecería
  // que se puede seguir.
  if (apuntada) {
    return (
      <PantallaBase
        forma="clara"
        titulo={t('planes.grupo.reunion.titulo', { context })}
        sinPestanas
        seCierra
        alVolver={alVolver}
        pie={
          <Boton
            etiqueta={
              alAbrirEnLaAgenda === undefined ? t('comun.cerrar') : t('planes.grupo.reunion.abrir')
            }
            onPress={() =>
              alAbrirEnLaAgenda === undefined ? alVolver() : alAbrirEnLaAgenda(id, dia)
            }
          />
        }
      >
        {/* Otra, y no la de los campos: se quedaría a la altura a la que se había bajado. */}
        <Desplazable key="apuntada">
          <EstadoVacio
            icono="calendario"
            tinte="oliva"
            mensaje={t('planes.grupo.reunion.hecha', {
              dia: diaDeLaSemanaEnFrase(dia, i18n.language),
            })}
          />
        </Desplazable>
      </PantallaBase>
    );
  }

  return (
    <PantallaBase
      forma="clara"
      titulo={t('planes.grupo.reunion.titulo', { context })}
      descripcion={t('planes.grupo.reunion.nota')}
      conCandado
      sinPestanas
      seCierra
      alVolver={alVolver}
      volverInactivo={enMarcha}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      pie={
        <Boton
          etiqueta={t('planes.grupo.reunion.apuntar')}
          deshabilitado={noVale}
          cargando={enMarcha}
          onPress={() =>
            void intentar(async () => {
              await alApuntar({
                id,
                titulo,
                dia,
                hora: horaBuena,
                // Aún no se ha hablado de nada: los que se dejaron marcados a medio preparar, tampoco.
                puntos: sinVacios(puntos).map((punto) => ({ ...punto, hecho: false })),
              });
              await asentar(valores);
              setApuntada(true);
            }, 'errores.guardar')
          }
        />
      }
    >
      <Desplazable separacion="xl">
        <AvisoDeBorrador formulario={formulario} />
        <Tramo style={{ gap: espaciado.md }}>
          <CampoFecha
            etiqueta={t('planes.grupo.reunion.dia')}
            valor={dia}
            alCambiar={(nuevo) => cambiar({ dia: nuevo })}
            cuando="porVenir"
            obligatoria
          />
          <CampoHora
            etiqueta={t('planes.grupo.reunion.hora')}
            valor={hora}
            alCambiar={(nueva) => cambiar({ hora: nueva })}
            opcional
          />
          <CampoTexto
            etiqueta={t('planes.grupo.reunion.campo')}
            value={titulo}
            onChangeText={(nuevo) => cambiar({ titulo: nuevo })}
            autoCapitalize="sentences"
          />
        </Tramo>
        <Seccion
          titulo={t('planes.grupo.reunion.puntos')}
          descripcion={t('planes.grupo.reunion.puntosNota')}
        >
          <Superficie relleno="md">
            <ListaPorMarcar
              pasos={puntos}
              sinMarcar
              alCambiar={(nuevos) => cambiar({ puntos: nuevos })}
              campo={t('agenda.encuentro.punto')}
              anadir={t('agenda.encuentro.anadirPunto')}
              quitar={(texto) => t('agenda.encuentro.quitarPunto', { texto })}
              noCabe={t('agenda.encuentro.noCabe')}
            />
          </Superficie>
        </Seccion>
      </Desplazable>
    </PantallaBase>
  );
}

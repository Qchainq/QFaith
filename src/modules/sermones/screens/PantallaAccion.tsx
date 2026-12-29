// Proponerse algo a partir de un sermón, o corregir lo que uno se propuso.
//
// Sin lenguaje de deuda: se llama «lo que te propusiste», no «pendientes», y
// una acción se puede desmarcar. Convertir un propósito en una lista que
// reprocha es exactamente lo que el invariante 12 prohíbe.
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { SeccionAviso } from '@modules/notificaciones/components/SeccionAviso';
import type { AvisosDelFormulario } from '@modules/notificaciones/components/SeccionRecordatorio';
import { avisoParaGuardar } from '@modules/notificaciones/models/aviso';
import { pedidoDeAccion } from '@modules/notificaciones/use-cases/recordatoriosConAviso';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoDeDia } from '@shared/components/CampoDeDia';
import { Desplazable } from '@shared/components/Desplazable';
import { CampoTexto } from '@shared/components/CampoTexto';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';
import { diaDe, diaDeLaSemanaEnFrase } from '@shared/i18n/fechas';

import {
  conFechaLimite,
  formularioDeAccion,
  type AccionSermon,
  type BorradorAccion,
  type FormularioAccion,
} from '../models/sermon';

export interface PropsPantallaAccion {
  /** Sin ella, es nueva. */
  readonly accion?: AccionSermon;
  /** La nota de la que sale, si sale de una y todavía está. */
  readonly nota?: { readonly titulo: string; readonly creadaEn: string } | null;
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioAccion>;
  readonly avisos: AvisosDelFormulario;
  readonly guardando?: boolean;
  readonly alGuardar: (borrador: BorradorAccion) => Promise<void>;
  readonly alCancelar: () => void;
  readonly alEliminar?: (id: string) => Promise<void>;
}

export function PantallaAccion({
  accion,
  aMedias,
  nota = null,
  avisos,
  guardando = false,
  alGuardar,
  alCancelar,
  alEliminar,
}: PropsPantallaAccion) {
  const { t, i18n } = useTranslation();

  const formulario = useFormulario<FormularioAccion>({
    partida: formularioDeAccion(accion),
    esNuevo: accion === undefined,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { texto, fecha, aviso } = valores;
  const { error, intentar } = useIntento();
  // De lo que ya está hecho no se avisa.
  const conAviso = accion === undefined || accion.completadaEn === null;

  const guardar = () =>
    intentar(async () => {
      await alGuardar({
        ...(accion === undefined ? {} : { id: accion.id }),
        texto,
        fechaLimite: fecha.length === 0 ? null : fecha,
        ...(conAviso ? { aviso: avisoParaGuardar(aviso) } : {}),
      });
      await descartar();
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={t(accion === undefined ? 'sermones.acciones.nueva' : 'sermones.acciones.una')}
      forma="formulario"
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: t('sermones.guardar'),
        alPulsar: () => void guardar(),
        cargando: guardando,
      }}
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        <CampoTexto
          etiqueta={t('sermones.acciones.campoTexto')}
          value={texto}
          onChangeText={(escrito) => cambiar({ texto: escrito })}
          autoCapitalize="sentences"
        />
        <CampoDeDia
          etiqueta={t('sermones.acciones.campoFecha')}
          opcional
          valor={fecha}
          alCambiar={(elegida) => cambiar(conFechaLimite(valores, elegida))}
        />
        {conAviso ? (
          <SeccionAviso
            escrito={aviso}
            pedidoDe={(leido) => pedidoDeAccion(accion?.id ?? '', leido)}
            avisos={avisos}
            alCambiar={(escrito) => cambiar({ aviso: escrito })}
          />
        ) : null}
        {nota === null ? null : (
          <Aviso
            icono="sermones"
            tinte="acento"
            titulo={t('sermones.acciones.deTuNota')}
            texto={t('sermones.acciones.cualNota', {
              titulo: nota.titulo,
              fecha: diaDeLaSemanaEnFrase(diaDe(nota.creadaEn), i18n.language),
            })}
          />
        )}
        {accion === undefined || alEliminar === undefined ? null : (
          <Boton
            variante="texto"
            destructivo
            etiqueta={t('sermones.eliminar')}
            onPress={() =>
              void intentar(async () => {
                await alEliminar(accion.id);
                await descartar();
              }, 'errores.eliminar')
            }
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}

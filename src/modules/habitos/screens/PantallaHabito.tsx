// Crear o editar un hábito.
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { AccionesFormulario } from '@shared/components/AccionesFormulario';
import { Desplazable } from '@shared/components/Desplazable';
import { Opciones } from '@shared/components/Opciones';
import { CampoTexto } from '@shared/components/CampoTexto';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';
import { repeticionDeHabito } from '@modules/notificaciones/use-cases/recordatoriosDeHabitos';
import { leerHora } from '@shared/services/notificaciones/programacion';

import {
  CATEGORIAS_HABITO,
  fechaDeHoy,
  FRECUENCIAS,
  type BorradorHabito,
  type CategoriaHabito,
  type FormularioHabito,
  type Habito,
} from '../models/habito';
import { SeccionRecordatorio, type AvisosDelFormulario } from './SeccionRecordatorio';

/** Se propone al encender el recordatorio, para no empezar con un campo vacío. */
const HORA_PROPUESTA = '08:00';

export interface PropsPantallaHabito {
  readonly habito?: Habito;
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioHabito>;
  readonly guardando?: boolean;
  readonly avisos: AvisosDelFormulario;
  readonly alGuardar: (borrador: BorradorHabito) => Promise<void>;
  readonly alCancelar: () => void;
  readonly alEliminar?: (id: string) => Promise<void>;
}

export function PantallaHabito({
  habito,
  aMedias,
  guardando = false,
  avisos,
  alGuardar,
  alCancelar,
  alEliminar,
}: PropsPantallaHabito) {
  const { t } = useTranslation();

  const formulario = useFormulario<FormularioHabito>({
    partida: {
      titulo: habito?.titulo ?? '',
      descripcion: habito?.descripcion ?? '',
      categoria: habito?.categoria ?? null,
      frecuencia: habito?.frecuencia ?? 'daily',
      recordar: habito?.recordatorioActivo ?? false,
      hora: habito?.horaRecordatorio ?? HORA_PROPUESTA,
    },
    esNuevo: habito === undefined,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { titulo, descripcion, categoria, frecuencia, recordar, hora } = valores;
  const { error, intentar } = useIntento();

  // Lo mismo que se guardará, para decir antes de guardar cuándo va a sonar.
  const programado = {
    id: habito?.id ?? '',
    activo: habito?.activo ?? true,
    recordatorioActivo: recordar,
    horaRecordatorio: leerHora(hora),
    frecuencia,
    configuracion: habito?.configuracion ?? { dias: [] },
    fechaInicio: habito?.fechaInicio ?? fechaDeHoy(),
  };

  const guardar = () =>
    intentar(async () => {
      await alGuardar({
        ...(habito === undefined ? {} : { id: habito.id }),
        titulo,
        descripcion,
        categoria,
        frecuencia,
        recordatorioActivo: recordar,
        // Apagado, una hora a medio escribir no puede impedir guardar.
        horaRecordatorio: recordar ? leerHora(hora) : (habito?.horaRecordatorio ?? null),
      });
      await descartar();
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={habito === undefined ? t('habitos.nuevo') : t('habitos.editar')}
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        <CampoTexto
          etiqueta={t('habitos.campoTitulo')}
          value={titulo}
          onChangeText={(escrito) => cambiar({ titulo: escrito })}
          autoCapitalize="sentences"
        />
        <CampoTexto
          etiqueta={t('habitos.campoDescripcion')}
          value={descripcion}
          onChangeText={(escrito) => cambiar({ descripcion: escrito })}
          multiline
          numberOfLines={3}
          autoCapitalize="sentences"
        />
        <Opciones
          titulo={t('habitos.campoFrecuencia')}
          opciones={FRECUENCIAS.map((valor) => ({
            valor,
            etiqueta: t(`habitos.frecuencias.${valor}`),
          }))}
          valor={frecuencia}
          alElegir={(elegida) => cambiar({ frecuencia: elegida })}
        />
        <Opciones<CategoriaHabito | null>
          titulo={t('habitos.campoCategoria')}
          opciones={[
            { valor: null, etiqueta: t('habitos.sinCategoria') },
            ...CATEGORIAS_HABITO.map((valor) => ({
              valor,
              etiqueta: t(`habitos.categorias.${valor}`),
            })),
          ]}
          valor={categoria}
          alElegir={(elegida) => cambiar({ categoria: elegida })}
        />

        <SeccionRecordatorio
          activo={recordar}
          hora={hora}
          horaLeida={programado.horaRecordatorio}
          repeticion={repeticionDeHabito(programado)}
          avisos={avisos}
          situacion={avisos.situacionDe(programado)}
          alCambiarActivo={(activo) => cambiar({ recordar: activo })}
          alCambiarHora={(escrita) => cambiar({ hora: escrita })}
        />

        <AccionesFormulario
          error={error}
          guardar={{
            etiqueta: t('habitos.guardar'),
            alPulsar: () => void guardar(),
            cargando: guardando,
          }}
          cancelar={{ etiqueta: t('comun.cancelar'), alPulsar: alCancelar }}
          eliminar={
            habito === undefined || alEliminar === undefined
              ? undefined
              : {
                  etiqueta: t('habitos.eliminar'),
                  alPulsar: () =>
                    void intentar(async () => {
                      await alEliminar(habito.id);
                      await descartar();
                    }, 'errores.eliminar'),
                }
          }
        />
      </Desplazable>
    </PantallaBase>
  );
}

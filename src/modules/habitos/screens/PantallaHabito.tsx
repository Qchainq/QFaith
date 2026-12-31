// Crear o editar un hábito.
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import {
  SeccionRecordatorio,
  type AvisosDelFormulario,
} from '@modules/notificaciones/components/SeccionRecordatorio';
import { HORA_PROPUESTA } from '@modules/notificaciones/models/aviso';
import {
  recordatorioDeHabito,
  repeticionDeHabito,
} from '@modules/notificaciones/use-cases/recordatoriosDeHabitos';
import { Boton } from '@shared/components/Boton';
import { DiasDeLaSemana } from '@shared/components/DiasDeLaSemana';
import { Desplazable } from '@shared/components/Desplazable';
import { Opciones } from '@shared/components/Opciones';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoTexto } from '@shared/components/CampoTexto';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';
import { leerHora } from '@shared/services/notificaciones/programacion';

import { IdeasDeHabito } from '../components/IdeasDeHabito';
import {
  CATEGORIAS_HABITO,
  fechaDeHoy,
  FRECUENCIAS,
  seEligenDias,
  type BorradorHabito,
  type CategoriaHabito,
  type FormularioHabito,
  type Habito,
} from '../models/habito';
import type { Idea } from '../models/ideas';

export interface PropsPantallaHabito {
  readonly habito?: Habito;
  /** Con la que se empieza, si se ha tocado una. */
  readonly idea?: Idea | undefined;
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioHabito>;
  readonly avisos: AvisosDelFormulario;
  readonly alGuardar: (borrador: BorradorHabito) => Promise<void>;
  readonly alCancelar: () => void;
  readonly alEliminar?: (id: string) => Promise<void>;
}

export function PantallaHabito({
  habito,
  idea,
  aMedias,
  avisos,
  alGuardar,
  alCancelar,
  alEliminar,
}: PropsPantallaHabito) {
  const { t } = useTranslation();
  const deIdea = (una: Idea) => ({
    titulo: t(`habitos.ideas.${una.clave}`),
    categoria: una.categoria,
    frecuencia: una.frecuencia,
  });

  const formulario = useFormulario<FormularioHabito>({
    partida: {
      titulo: habito?.titulo ?? '',
      descripcion: habito?.descripcion ?? '',
      categoria: habito?.categoria ?? null,
      frecuencia: habito?.frecuencia ?? 'daily',
      dias: habito?.configuracion.dias ?? [],
      hasta: habito?.fechaFin ?? '',
      recordar: habito?.recordatorioActivo ?? false,
      hora: habito?.horaRecordatorio ?? HORA_PROPUESTA,
    },
    ...(idea === undefined ? {} : { alEntrar: deIdea(idea) }),
    esNuevo: habito === undefined,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { titulo, descripcion, categoria, frecuencia, dias, hasta, recordar, hora } = valores;
  const { error, enMarcha, intentar } = useIntento(valores);

  // Lo mismo que se guardará, para decir antes de guardar cuándo va a sonar.
  const programado = {
    id: habito?.id ?? '',
    activo: habito?.activo ?? true,
    recordatorioActivo: recordar,
    horaRecordatorio: leerHora(hora),
    frecuencia,
    configuracion: { dias: seEligenDias(frecuencia) ? dias : [] },
    fechaInicio: habito?.fechaInicio ?? fechaDeHoy(),
    fechaFin: hasta === '' ? null : hasta,
    ...(habito === undefined ? {} : { creadoEn: habito.creadoEn }),
  };

  const repeticion = repeticionDeHabito(programado);

  const guardar = () =>
    intentar(async () => {
      await alGuardar({
        ...(habito === undefined ? {} : { id: habito.id }),
        titulo,
        descripcion,
        categoria,
        frecuencia,
        configuracion: programado.configuracion,
        fechaFin: programado.fechaFin,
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
      forma="formulario"
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: t('habitos.guardar'),
        alPulsar: () => void guardar(),
        cargando: enMarcha,
      }}
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        <CampoTexto
          etiqueta={t('habitos.campoTitulo')}
          value={titulo}
          onChangeText={(escrito) => cambiar({ titulo: escrito })}
          autoCapitalize="sentences"
        />
        {habito === undefined && titulo.trim() === '' ? (
          <IdeasDeHabito alElegir={(una) => cambiar(deIdea(una))} />
        ) : null}
        <CampoTexto
          etiqueta={t('habitos.campoDescripcion')}
          opcional
          value={descripcion}
          onChangeText={(escrito) => cambiar({ descripcion: escrito })}
          multiline
          lineas={1}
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
        {seEligenDias(frecuencia) ? (
          <DiasDeLaSemana
            titulo={t('habitos.campoDias')}
            nota={dias.length > 0 || frecuencia === 'weekly' ? undefined : t('habitos.sinDias')}
            // Cada semana, sin decir cuándo, es el día en que se empezó.
            elegidos={repeticion.tipo === 'semanal' ? repeticion.dias : []}
            alElegir={(elegidos) => cambiar({ dias: elegidos })}
          />
        ) : null}
        <Opciones<CategoriaHabito | null>
          titulo={t('habitos.campoCategoria')}
          opcional
          opciones={CATEGORIAS_HABITO.map((valor) => ({
            valor,
            etiqueta: t(`habitos.categorias.${valor}`),
          }))}
          valor={categoria}
          // Tocar la que está puesta la quita.
          alElegir={(elegida) => cambiar({ categoria: elegida === categoria ? null : elegida })}
        />
        <CampoFecha
          etiqueta={t('habitos.campoHasta')}
          opcional
          cuando="porVenir"
          valor={hasta}
          alCambiar={(dia) => cambiar({ hasta: dia })}
        />

        <SeccionRecordatorio
          activo={recordar}
          hora={hora}
          cuando={
            programado.horaRecordatorio === null
              ? null
              : { hora: programado.horaRecordatorio, repeticion }
          }
          avisos={avisos}
          situacion={recordar ? avisos.situacionDe(recordatorioDeHabito(programado)) : null}
          alCambiarActivo={(activo) => cambiar({ recordar: activo })}
          alCambiarHora={(escrita) => cambiar({ hora: escrita })}
        />

        {habito === undefined || alEliminar === undefined ? null : (
          <Boton
            variante="texto"
            destructivo
            etiqueta={t('habitos.eliminar')}
            onPress={() =>
              void intentar(async () => {
                await alEliminar(habito.id);
                await descartar();
              }, 'errores.eliminar')
            }
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}

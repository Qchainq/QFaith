// Crear o editar un hábito.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AccionesFormulario } from '@shared/components/AccionesFormulario';
import { Desplazable } from '@shared/components/Desplazable';
import { Opciones } from '@shared/components/Opciones';
import { CampoTexto } from '@shared/components/CampoTexto';
import { PantallaBase } from '@shared/components/PantallaBase';
import { esErrorApp } from '@shared/errores/erroresApp';
import { repeticionDeHabito } from '@modules/notificaciones/use-cases/recordatoriosDeHabitos';
import { leerHora } from '@shared/services/notificaciones/programacion';
import { useHayCambios } from '@shared/navigation/salida';

import {
  CATEGORIAS_HABITO,
  fechaDeHoy,
  FRECUENCIAS,
  type BorradorHabito,
  type CategoriaHabito,
  type Frecuencia,
  type Habito,
} from '../models/habito';
import { SeccionRecordatorio, type AvisosDelFormulario } from './SeccionRecordatorio';

/** Se propone al encender el recordatorio, para no empezar con un campo vacío. */
const HORA_PROPUESTA = '08:00';

export interface PropsPantallaHabito {
  readonly habito?: Habito;
  readonly guardando?: boolean;
  readonly avisos: AvisosDelFormulario;
  readonly alGuardar: (borrador: BorradorHabito) => Promise<void>;
  readonly alCancelar: () => void;
  readonly alEliminar?: (id: string) => Promise<void>;
}

export function PantallaHabito({
  habito,
  guardando = false,
  avisos,
  alGuardar,
  alCancelar,
  alEliminar,
}: PropsPantallaHabito) {
  const { t } = useTranslation();

  const [titulo, setTitulo] = useState(habito?.titulo ?? '');
  const [descripcion, setDescripcion] = useState(habito?.descripcion ?? '');
  const [categoria, setCategoria] = useState<CategoriaHabito | null>(habito?.categoria ?? null);
  const [frecuencia, setFrecuencia] = useState<Frecuencia>(habito?.frecuencia ?? 'daily');
  const [recordar, setRecordar] = useState(habito?.recordatorioActivo ?? false);
  const [hora, setHora] = useState(habito?.horaRecordatorio ?? HORA_PROPUESTA);
  const [error, setError] = useState<string | null>(null);
  const sinGuardar = useHayCambios({ titulo, descripcion, categoria, frecuencia, recordar, hora });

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

  async function guardar(): Promise<void> {
    setError(null);
    try {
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
    } catch (causa) {
      setError(esErrorApp(causa) ? causa.claveMensaje : 'errores.generico');
    }
  }

  return (
    <PantallaBase
      titulo={habito === undefined ? t('habitos.nuevo') : t('habitos.editar')}
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
    >
      <Desplazable separacion="ml">
        <CampoTexto
          etiqueta={t('habitos.campoTitulo')}
          value={titulo}
          onChangeText={setTitulo}
          autoCapitalize="sentences"
        />
        <CampoTexto
          etiqueta={t('habitos.campoDescripcion')}
          value={descripcion}
          onChangeText={setDescripcion}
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
          alElegir={setFrecuencia}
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
          alElegir={setCategoria}
        />

        <SeccionRecordatorio
          activo={recordar}
          hora={hora}
          horaLeida={programado.horaRecordatorio}
          repeticion={repeticionDeHabito(programado)}
          avisos={avisos}
          situacion={avisos.situacionDe(programado)}
          alCambiarActivo={setRecordar}
          alCambiarHora={setHora}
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
              : { etiqueta: t('habitos.eliminar'), alPulsar: () => void alEliminar(habito.id) }
          }
        />
      </Desplazable>
    </PantallaBase>
  );
}

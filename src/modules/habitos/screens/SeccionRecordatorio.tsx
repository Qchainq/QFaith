// El recordatorio de un hábito. Pieza pura del formulario.
//
// Dice cuándo sonará **y también cuándo no**, antes de guardar. Y explica para
// qué es el permiso antes de que el teléfono lo pida (Documento 13).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { SituacionDeAviso } from '@modules/notificaciones/hooks/useRecordatorios';
import type { HabitoConAviso } from '@modules/notificaciones/use-cases/recordatoriosDeHabitos';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Interruptor } from '@shared/components/Interruptor';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { Repeticion } from '@shared/services/notificaciones/programacion';
import { useTema } from '@shared/theme/ProveedorTema';

/** Lo que el formulario necesita saber de los avisos, que no es suyo. */
export interface AvisosDelFormulario {
  readonly situacionDe: (habito: HabitoConAviso) => SituacionDeAviso | null;
  /** El silencio y el máximo que ha elegido la persona, para poder decírselos. */
  readonly silencio: { readonly desde: string; readonly hasta: string };
  readonly maximo: number;
  /** Clave de i18n, si encender los avisos ha fallado. */
  readonly error: string | null;
  readonly alEncender: () => void;
  readonly alAbrirAjustes: () => void;
}

export interface PropsSeccionRecordatorio {
  readonly activo: boolean;
  /** Lo que se ve en el campo, tal como se va escribiendo. */
  readonly hora: string;
  /** Lo que se entiende de ello, o `null` si todavía no es una hora. */
  readonly horaLeida: string | null;
  readonly repeticion: Repeticion;
  readonly situacion: SituacionDeAviso | null;
  readonly avisos: AvisosDelFormulario;
  readonly alCambiarActivo: (activo: boolean) => void;
  readonly alCambiarHora: (hora: string) => void;
}

export function SeccionRecordatorio({
  activo,
  hora,
  horaLeida,
  repeticion,
  situacion,
  avisos,
  alCambiarActivo,
  alCambiarHora,
}: PropsSeccionRecordatorio) {
  const { t } = useTranslation();
  const tema = useTema();

  const cuando = (): string => {
    if (repeticion.tipo === 'mensual') {
      return t('habitos.recordatorio.mensual', { dia: repeticion.dia, hora: horaLeida });
    }
    if (repeticion.tipo === 'diaria') return t('habitos.recordatorio.diaria', { hora: horaLeida });
    return repeticion.dias.length === 1
      ? t(`habitos.recordatorio.semanal.${repeticion.dias[0]}`, { hora: horaLeida })
      : t('habitos.recordatorio.variosDias', { hora: horaLeida });
  };

  const suena = horaLeida !== null && (situacion === null || situacion === 'porPedir');

  return (
    <Superficie relleno="md">
      <Interruptor
        icono="notificaciones"
        etiqueta={t('habitos.recordatorio.titulo')}
        valor={activo}
        alCambiar={alCambiarActivo}
      />

      {activo ? (
        <View style={{ marginTop: tema.espaciado.sm, gap: tema.espaciado.sm }}>
          <CampoTexto
            etiqueta={t('habitos.recordatorio.hora')}
            ayuda={t('habitos.recordatorio.horaAyuda')}
            value={hora}
            onChangeText={alCambiarHora}
            keyboardType="numbers-and-punctuation"
            maxLength={5}
          />

          {suena ? (
            <Texto nivel="nota" tono="secundario">
              {cuando()}
            </Texto>
          ) : null}

          {situacion === null ? null : (
            <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
              {situacion === 'limite'
                ? t('habitos.recordatorio.situacion.limite', { count: avisos.maximo })
                : t(`habitos.recordatorio.situacion.${situacion}`, { ...avisos.silencio })}
            </Texto>
          )}

          {situacion === 'apagados' ? (
            <Boton
              variante="secundario"
              etiqueta={t('habitos.recordatorio.encender')}
              onPress={avisos.alEncender}
            />
          ) : null}
          {avisos.error === null ? null : (
            <Texto nivel="nota" tono="error" accessibilityLiveRegion="polite">
              {t(avisos.error)}
            </Texto>
          )}
          {situacion === 'denegado' ? (
            <Boton
              variante="secundario"
              etiqueta={t('habitos.recordatorio.abrirAjustes')}
              onPress={avisos.alAbrirAjustes}
            />
          ) : null}

          <Texto nivel="nota" tono="tenue">
            {t('habitos.recordatorio.privacidad')}
          </Texto>
        </View>
      ) : null}
    </Superficie>
  );
}

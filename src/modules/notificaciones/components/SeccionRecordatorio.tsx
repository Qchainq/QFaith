// El recordatorio de algo, dentro de su formulario. Pieza pura.
//
// Dice cuándo sonará **y también cuándo no**, antes de guardar. Y explica para
// qué es el permiso antes de que el teléfono lo pida (Documento 13).
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { CampoTexto } from '@shared/components/CampoTexto';
import { Tramo } from '@shared/components/Desplazable';
import { Interruptor } from '@shared/components/Interruptor';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import type { Repeticion } from '@shared/services/notificaciones/programacion';
import type { RecordatorioPedido } from '@shared/services/notificaciones/servicioNotificaciones';
import { useTema } from '@shared/theme/ProveedorTema';

import type { SituacionDeAviso } from '../hooks/useRecordatorios';
import { SituacionDelAviso } from './SituacionDelAviso';

/** Lo que el formulario necesita saber de los avisos, que no es suyo. */
export interface AvisosDelFormulario {
  /** Sin pedido, si se podría avisar de algo: todavía no se entiende cuándo. */
  readonly situacionDe: (pedido: RecordatorioPedido | undefined) => SituacionDeAviso | null;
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
  /** Lo que se entiende de lo escrito, o `null` si todavía no se sabe cuándo es. */
  readonly cuando: { readonly hora: string; readonly repeticion: Repeticion } | null;
  readonly situacion: SituacionDeAviso | null;
  readonly avisos: AvisosDelFormulario;
  readonly alCambiarActivo: (activo: boolean) => void;
  readonly alCambiarHora: (hora: string) => void;
  /** Qué días, si hay que elegirlos aquí. */
  readonly children?: ReactNode;
}

export function SeccionRecordatorio({
  activo,
  hora,
  cuando,
  situacion,
  avisos,
  alCambiarActivo,
  alCambiarHora,
  children,
}: PropsSeccionRecordatorio) {
  const { t } = useTranslation();
  const tema = useTema();
  const legible = useFechaLegible();

  const escribirHora = useHoraLegible();

  const cuandoSuena = ({ hora: enElDia, repeticion }: NonNullable<typeof cuando>): string => {
    const aLas = escribirHora(enElDia);
    switch (repeticion.tipo) {
      case 'diaria':
        return t('recordatorio.diaria', { hora: aLas });
      case 'mensual':
        return t('recordatorio.mensual', { dia: repeticion.dia, hora: aLas });
      case 'unica':
        return t('recordatorio.unica', { fecha: legible(repeticion.fecha), hora: aLas });
      case 'semanal':
        return repeticion.dias.length === 1
          ? t(`recordatorio.semanal.${repeticion.dias[0]}`, { hora: aLas })
          : t('recordatorio.variosDias', { hora: aLas });
    }
  };

  const suena = situacion === null || situacion === 'porPedir';

  return (
    <Tramo>
      <Superficie relleno="md">
        <Interruptor
          icono="notificaciones"
          etiqueta={t('recordatorio.titulo')}
          {...(activo && suena && cuando !== null ? { detalle: cuandoSuena(cuando) } : {})}
          valor={activo}
          alCambiar={alCambiarActivo}
        />

        {activo ? (
          <Tramo style={{ marginTop: tema.espaciado.sm, gap: tema.espaciado.md }}>
            {children}
            <CampoTexto
              etiqueta={t('recordatorio.hora')}
              ayuda={t('recordatorio.horaAyuda')}
              value={hora}
              onChangeText={alCambiarHora}
              keyboardType="numbers-and-punctuation"
              maxLength={5}
            />

            <SituacionDelAviso situacion={situacion} avisos={avisos} />

            <Texto nivel="nota" tono="tenue">
              {t('recordatorio.privacidad')}
            </Texto>
          </Tramo>
        ) : null}
      </Superficie>
    </Tramo>
  );
}

// El recordatorio de algo, dentro de su formulario. Pieza pura.
//
// Dice cuándo sonará **y también cuándo no**, antes de guardar. Y explica para
// qué es el permiso antes de que el teléfono lo pida (Documento 13).
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { CampoHora } from '@shared/components/CampoHora';
import { Tramo } from '@shared/components/Desplazable';
import { Interruptor } from '@shared/components/Interruptor';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import type { Detalle } from '@shared/services/notificaciones/contenidoVisible';
import type { CategoriaQueAvisa } from '@shared/services/notificaciones/politica';
import type { RecordatorioPedido } from '@shared/services/notificaciones/servicioNotificaciones';
import { useTema } from '@shared/theme/ProveedorTema';

import { useCuandoSuena, type Cuando } from '../hooks/useCuandoSuena';
import type { SituacionDeAviso } from '../hooks/useRecordatorios';
import { SituacionDelAviso } from './SituacionDelAviso';

/** Lo que el formulario necesita saber de los avisos, que no es suyo. */
export interface AvisosDelFormulario {
  /** Sin pedido, si se podría avisar de algo: todavía no se entiende cuándo. */
  readonly situacionDe: (pedido: RecordatorioPedido | undefined) => SituacionDeAviso | null;
  /** El silencio y el máximo que ha elegido la persona, para poder decírselos. */
  readonly silencio: { readonly desde: string; readonly hasta: string };
  readonly maximo: number;
  /** Cuánto ha elegido la persona que diga el aviso con el teléfono bloqueado. */
  readonly detalle: Detalle;
  /** Clave de i18n, si encender los avisos ha fallado. */
  readonly error: string | null;
  /** Los de un tipo, o todos si no se dice ninguno. */
  readonly alEncender: (tipo?: CategoriaQueAvisa) => void;
  readonly alAbrirAjustes: () => void;
  /** A donde se cambian el silencio y el máximo. El formulario se queda abierto debajo. */
  readonly alIrAAvisos?: (() => void) | undefined;
  /** El hábito de leer que ya avisa, si lo hay. */
  readonly habitoDeLeer?: HabitoQueAvisa | null;
}

export interface HabitoQueAvisa {
  readonly titulo: string;
  /** `HH:MM`. */
  readonly hora: string;
}

export interface PropsSeccionRecordatorio {
  readonly activo: boolean;
  /** Lo que se ve en el campo, tal como se va escribiendo. */
  readonly hora: string;
  /** Lo que se entiende de lo escrito, o `null` si todavía no se sabe cuándo es. */
  readonly cuando: Cuando | null;
  readonly situacion: SituacionDeAviso | null;
  readonly avisos: AvisosDelFormulario;
  readonly alCambiarActivo: (activo: boolean) => void;
  readonly alCambiarHora: (hora: string) => void;
  /** Es para leer la Biblia: si un hábito ya avisa de lo mismo, se dice. */
  readonly paraLeer?: boolean;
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
  paraLeer = false,
  children,
}: PropsSeccionRecordatorio) {
  const { t } = useTranslation();
  const tema = useTema();
  const cuandoSuena = useCuandoSuena();
  const escribirHora = useHoraLegible();
  // Suele ser lo último del formulario: la hora saldría por debajo de lo que se ve.
  const [recienEncendido, setRecienEncendido] = useState(false);
  const yaAvisa = paraLeer ? (avisos.habitoDeLeer ?? null) : null;

  const suena = situacion === null || situacion === 'porPedir';

  return (
    <Tramo>
      <Superficie relleno="md">
        <Interruptor
          icono="notificaciones"
          etiqueta={t('recordatorio.titulo')}
          {...(activo && suena && cuando !== null ? { detalle: cuandoSuena(cuando) } : {})}
          valor={activo}
          alCambiar={(encendido) => {
            setRecienEncendido(encendido);
            alCambiarActivo(encendido);
          }}
        />

        {activo ? (
          <Tramo
            seTrae={recienEncendido}
            style={{ marginTop: tema.espaciado.sm, gap: tema.espaciado.md }}
          >
            {children}
            <CampoHora
              conAyuda
              etiqueta={t('recordatorio.hora')}
              valor={hora}
              alCambiar={alCambiarHora}
            />

            {yaAvisa !== null ? (
              <Texto nivel="nota" tono="secundario">
                {t('recordatorio.yaHayHabitoDeLeer', {
                  habito: yaAvisa.titulo,
                  hora: escribirHora(yaAvisa.hora),
                })}
              </Texto>
            ) : null}

            <SituacionDelAviso situacion={situacion} avisos={avisos} />

            <Texto nivel="nota" tono="tenue">
              {t(`recordatorio.privacidad.${avisos.detalle}`)}
            </Texto>
          </Tramo>
        ) : null}
      </Superficie>
    </Tramo>
  );
}

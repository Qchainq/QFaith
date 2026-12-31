// Cómo se llama, cuándo es, dónde y cuánto dura. Se guarda solo, como lo demás del taller.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { AvisosDelFormulario } from '@modules/notificaciones/components/SeccionRecordatorio';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Segmentos } from '@shared/components/Segmentos';
import { CLASES_DE_PREDICACION } from '@shared/services/contenido/lider';
import { LARGO_DE_LA_SERIE } from '@shared/services/contenido/predicacion';
import { leerHora } from '@shared/services/notificaciones/programacion';
import type { RecordatorioPedido } from '@shared/services/notificaciones/servicioNotificaciones';
import { useTema } from '@shared/theme/ProveedorTema';

import { CuandoYDonde, type LoDeCuandoYDonde } from '../components/CuandoYDonde';
import { MarcoQueSeGuarda, type Guardandose } from '../components/MarcoQueSeGuarda';
import { useParteDelTaller } from '../hooks/useParteDelTaller';
import type { Predicacion } from '../models/predicacion';
import { avisoDeLoEscrito, horaAMedias } from '../use-cases/cuandoEscrito';

export interface PropsPantallaDatos {
  readonly predicacion: Predicacion;
  /** Las que ya hay, para no volver a escribirlas. */
  readonly series: readonly string[];
  readonly avisos: AvisosDelFormulario;
  readonly alTocar: (sinGuardar: boolean) => void;
  /**
   * Lleva el aviso que se ha dejado puesto, por si hay que pedir permiso para darlo, y el día
   * que se le ha dado aquí a la que no tenía ninguno.
   */
  readonly alVolver: (pedido: RecordatorioPedido | undefined, conDia: string | undefined) => void;
}

export function PantallaDatos({
  predicacion,
  series,
  avisos,
  alTocar,
  alVolver,
}: PropsPantallaDatos) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const parte = useParteDelTaller(predicacion, 'datos');
  const { valores, cambiar, asentar } = parte;
  /**
   * La hora tal como se teclea: «1» ya es una hora, y ponerla escrita entera no dejaría
   * llegar a «11». Lo que todavía no lo sea no se puede guardar.
   */
  const [horaEscrita, setHoraEscrita] = useState<string | null>(null);
  const [malaHora, setMalaHora] = useState(false);
  const [noTenia] = useState(predicacion.fecha === null);
  /** El que ha puesto esta persona: el que llegue de otro teléfono no lo ha puesto ella aquí. */
  const [puesto, setPuesto] = useState('');

  const escritos: LoDeCuandoYDonde = {
    fecha: valores.fecha ?? '',
    hora: horaEscrita ?? valores.hora ?? '',
    aviso: valores.aviso,
    lugar: valores.lugar,
    minutos: valores.minutos,
  };
  const escribir = ({ fecha, hora, ...demas }: Partial<LoDeCuandoYDonde>): void => {
    setMalaHora(false);
    if (hora !== undefined) setHoraEscrita(hora);
    if (fecha !== undefined) setPuesto(fecha);
    cambiar({
      ...demas,
      ...(fecha === undefined ? {} : { fecha: fecha === '' ? null : fecha }),
      // Mientras no se entienda se queda la que había.
      ...(hora === undefined || (hora !== '' && leerHora(hora) === null)
        ? {}
        : { hora: leerHora(hora) }),
    });
  };

  const guardado: Guardandose = {
    ...parte,
    error: malaHora ? 'agenda.errores.hora' : parte.error,
    sinGuardar: malaHora || parte.sinGuardar,
    asentar: () => {
      if (horaAMedias(escritos)) {
        setMalaHora(true);
        return Promise.resolve(false);
      }
      return parte.asentar();
    },
    descartar: () => {
      setHoraEscrita(null);
      setMalaHora(false);
      parte.descartar();
    },
  };
  const otrasSeries = series.filter((una) => una !== valores.serie.trim());

  return (
    <MarcoQueSeGuarda
      titulo={t('predicaciones.datos.titulo')}
      deCual={predicacion.titulo}
      guardado={guardado}
      alTocar={alTocar}
      alVolver={() =>
        alVolver(
          avisoDeLoEscrito(escritos, new Date()),
          noTenia && puesto !== '' ? puesto : undefined,
        )
      }
    >
      {() => (
        <Desplazable separacion="ml">
          <CampoTexto
            etiqueta={t('predicaciones.formulario.titulo')}
            value={valores.titulo}
            onChangeText={(titulo) => cambiar({ titulo })}
            onBlur={() => void asentar()}
            autoCapitalize="sentences"
          />
          <Segmentos
            nombre={t('predicaciones.formulario.clase')}
            esAjuste
            opciones={CLASES_DE_PREDICACION.map((valor) => ({
              valor,
              etiqueta: t(`predicaciones.clases.${valor}`),
            }))}
            valor={valores.clase}
            alElegir={(clase) => cambiar({ clase })}
          />
          <CuandoYDonde
            valores={escritos}
            alCambiar={escribir}
            alTerminar={() => void asentar()}
            avisos={avisos}
          />
          <View style={{ gap: espaciado.sm }}>
            <CampoTexto
              etiqueta={t('predicaciones.serie.titulo')}
              opcional
              ayuda={t('predicaciones.serie.ayuda')}
              value={valores.serie}
              onChangeText={(serie) => cambiar({ serie })}
              onBlur={() => void asentar()}
              maxLength={LARGO_DE_LA_SERIE}
              autoCapitalize="sentences"
            />
            {otrasSeries.length === 0 ? null : (
              <Fichas>
                {otrasSeries.map((serie) => (
                  <Ficha
                    key={serie}
                    accion
                    enUnaLinea
                    etiqueta={serie}
                    nombre={t('predicaciones.serie.ponerla', { serie })}
                    alPulsar={() => cambiar({ serie })}
                  />
                ))}
              </Fichas>
            )}
          </View>
          <NotaPrivada texto={t('predicaciones.formulario.privacidad')} />
        </Desplazable>
      )}
    </MarcoQueSeGuarda>
  );
}

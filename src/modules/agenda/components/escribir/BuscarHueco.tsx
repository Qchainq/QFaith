// Dónde cabe lo que se está apuntando. No se busca hasta que se pide, y se pone de un toque.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Tramo } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { Icono } from '@shared/components/Icono';
import { Rotulo } from '@shared/components/Rotulo';
import { moverDia } from '@shared/i18n/calendario';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDonde } from '../../hooks/useOrganizar';
import type { ContenidoHorario } from '../../models/organizacion';
import type { Ahora, FormularioApunte } from '../../use-cases/formularioApunte';
import { huecosPara, minutosQueOcupa } from '../../use-cases/loQueEstorba';
import { DIAS_QUE_SE_MIRAN, type Hueco } from '../../use-cases/organizar/huecos';
import type { LoQueHay } from '../../use-cases/reunirDias';
import { useDeQueHoraAQueHora, useTituloDelDia } from '../aspecto';
import { useHuecoLegible } from '../organizar/aspecto';
import { CampoDeMinutos } from '../organizar/CampoDeMinutos';

const DE_UNA_CITA = [30, 60, 90, 120] as const;
const DE_UNA_TAREA = [15, 30, 60, 120] as const;

/** Lo que hace falta para mirar qué hay ya puesto. */
export interface LoQueYaHay {
  readonly hay: LoQueHay;
  readonly horario: ContenidoHorario;
  /** Ya ha dicho sus horas: si no, son unas que se suponen. */
  readonly conHorario: boolean;
  /** Lo que se está cambiando, que no choca consigo mismo. */
  readonly id?: string | undefined;
}

export interface PropsHuecos {
  readonly escrito: FormularioApunte;
  readonly yaHay: LoQueYaHay;
  readonly cuando: Ahora;
  readonly alElegir: (hueco: Hueco) => void;
}

/** Para quien todavía no sabe a qué hora. */
export function BuscarHueco(props: PropsHuecos) {
  const { t } = useTranslation();
  const [buscando, setBuscando] = useState(false);
  return buscando ? (
    <Tramo seTrae>
      <Huecos {...props} />
    </Tramo>
  ) : (
    <Boton
      variante="secundario"
      icono="buscar"
      etiqueta={t('agenda.choque.buscar')}
      onPress={() => setBuscando(true)}
    />
  );
}

export function Huecos({ escrito, yaHay, cuando, alElegir }: PropsHuecos) {
  const { t } = useTranslation();
  const { espaciado, colores } = useTema();
  const titulo = useTituloDelDia(cuando.hoy);
  const horas = useDeQueHoraAQueHora();
  const legible = useHuecoLegible(cuando.hoy);
  const { hay, horario, id } = yaHay;
  const { clase, fecha, hora } = escrito;
  const [minutos, setMinutos] = useState(() => minutosQueOcupa(escrito));
  const [desde, setDesde] = useState(fecha < cuando.hoy ? cuando.hoy : fecha);
  const donde = useDonde(hay, horario, cuando, {
    desde,
    hasta: moverDia(desde, DIAS_QUE_SE_MIRAN),
  });
  const huecos = useMemo(
    () =>
      huecosPara(
        clase === 'tarea' ? { ...escrito, lleva: minutos } : { ...escrito, dura: minutos },
        { donde, id },
        desde,
      ),
    [escrito, clase, minutos, donde, id, desde],
  );
  const ultimo = huecos.at(-1)?.dia;
  return (
    <View style={{ gap: espaciado.sm + espaciado.xs }}>
      {/* Con hora, lo que dura ya está dicho. */}
      {hora !== '' ? null : (
        <CampoDeMinutos
          titulo={t(clase === 'tarea' ? 'agenda.escribir.lleva' : 'agenda.escribir.dura')}
          medidas={clase === 'tarea' ? DE_UNA_TAREA : DE_UNA_CITA}
          valor={minutos}
          alElegir={(otros) => {
            if (otros !== null) setMinutos(otros);
          }}
        />
      )}
      {huecos.length === 0 ? (
        <CajaPunteada texto={t('agenda.choque.ninguno')} />
      ) : (
        <>
          <View>
            <Rotulo texto={t('agenda.choque.cabe')} />
            {huecos.map((hueco) => (
              <Fila
                key={hueco.dia}
                titulo={titulo(hueco.dia)}
                detalle={horas(hueco) ?? ''}
                fin={<Icono nombre="anadir" color={colores.acento} tamano={20} />}
                alPulsar={() => {
                  alElegir(hueco);
                  AccessibilityInfo.announceForAccessibility(
                    t('agenda.choque.puesto', { hueco: legible(hueco) }),
                  );
                }}
              />
            ))}
          </View>
          {ultimo === undefined ? null : (
            <Boton
              variante="texto"
              compacto
              etiqueta={t('agenda.choque.masAdelante')}
              onPress={() => setDesde(moverDia(ultimo, 1))}
            />
          )}
        </>
      )}
    </View>
  );
}

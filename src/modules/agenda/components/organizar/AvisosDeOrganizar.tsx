// Que el teléfono recuerde preparar la semana y el día siguiente. Los dos, apagados mientros no
// se pidan.
//
// Se guardan solos, sin «Guardar»: por eso el permiso no se pide al encenderlos, sino con un botón
// que va debajo de para qué es.
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PermitirAvisos } from '@modules/notificaciones/components/PermitirAvisos';
import type { AvisosDelFormulario } from '@modules/notificaciones/components/SeccionRecordatorio';
import { SituacionDelAviso } from '@modules/notificaciones/components/SituacionDelAviso';
import { useAvisosDelFormulario } from '@modules/notificaciones/hooks/useAvisosDelFormulario';
import { useCuandoSuena } from '@modules/notificaciones/hooks/useCuandoSuena';
import {
  usePedirPermisoNotificaciones,
  type SituacionDeAviso,
} from '@modules/notificaciones/hooks/useRecordatorios';
import {
  HORA_PROPUESTA_DE,
  proximoDeOrganizar,
  recordatorioDeOrganizar,
} from '@modules/notificaciones/use-cases/recordatoriosDeOrganizar';
import { CampoHora } from '@shared/components/CampoHora';
import { Tramo } from '@shared/components/Desplazable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { Interruptor } from '@shared/components/Interruptor';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { diaEnFrase } from '@shared/i18n/fechas';
import { leerHora } from '@shared/services/notificaciones/programacion';
import type { RecordatorioPedido } from '@shared/services/notificaciones/servicioNotificaciones';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

import { elDiaDe, useAhora } from '../../hooks/useAhora';
import { useOrganizado } from '../../hooks/useOrganizar';
import type { HerramientaQueAvisa } from '../../models/clave';
import type { ContenidoHorario } from '../../models/organizacion';

type Avisos = Pick<ContenidoHorario, 'avisoDeSemana' | 'avisoDeManana'>;

export interface PropsAvisosDeOrganizar {
  readonly horario: Avisos & Pick<ContenidoHorario, 'semanaEl'>;
  readonly alCambiar: (cambio: Partial<Avisos>) => void;
}

const LOS_DOS = {
  semana: { campo: 'avisoDeSemana', icono: 'calendario', tinte: 'azul' },
  manana: { campo: 'avisoDeManana', icono: 'amanecer', tinte: 'marino' },
} as const satisfies Record<
  HerramientaQueAvisa,
  { readonly campo: keyof Avisos; readonly icono: NombreIcono; readonly tinte: NombreTinte }
>;

/** Lo que les pasa a los dos: el silencio, en cambio, depende de la hora de cada uno. */
const esDeLosDos = (situacion: SituacionDeAviso | null): boolean =>
  situacion !== null && situacion !== 'silencio';

export function AvisosDeOrganizar({ horario, alCambiar }: PropsAvisosDeOrganizar) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const ahora = useAhora();
  const { semanas, dias } = useOrganizado();
  const { avisos } = useAvisosDelFormulario();
  const pedirPermiso = usePedirPermisoNotificaciones();

  const pedidoDe = (cual: HerramientaQueAvisa): RecordatorioPedido | undefined =>
    recordatorioDeOrganizar(cual, { horario, semanas, dias }, elDiaDe(ahora));
  const pedidos = [pedidoDe('semana'), pedidoDe('manana')].filter((uno) => uno !== undefined);
  const deLosDos = pedidos.map(avisos.situacionDe).find(esDeLosDos) ?? null;

  return (
    <Seccion
      titulo={t('agenda.organizar.avisos.titulo')}
      descripcion={t('agenda.organizar.avisos.descripcion')}
    >
      <GrupoFilas>
        {(['semana', 'manana'] as const).map((cual) => (
          <UnAviso
            key={cual}
            cual={cual}
            hora={horario[LOS_DOS[cual].campo]}
            pedido={pedidoDe(cual)}
            avisos={avisos}
            ahora={ahora}
            alCambiar={(hora) => alCambiar({ [LOS_DOS[cual].campo]: hora })}
          />
        ))}
      </GrupoFilas>
      {pedidos.length === 0 ? null : deLosDos === 'porPedir' ? (
        <PermitirAvisos alPermitir={() => pedirPermiso.mutate()} />
      ) : deLosDos === null ? null : (
        <Superficie relleno="md">
          <View style={{ gap: espaciado.md }}>
            <SituacionDelAviso situacion={deLosDos} avisos={avisos} />
          </View>
        </Superficie>
      )}
      {pedidos.length === 0 ? null : (
        <Texto nivel="nota" tono="tenue">
          {t(`recordatorio.privacidad.${avisos.detalle}`)}
        </Texto>
      )}
    </Seccion>
  );
}

/** Lo que se espera a que se acabe de escribir: «1» ya es una hora, y no es la que se quiere. */
const AL_DEJAR_DE_ESCRIBIR = 800;

/** Lo que se va escribiendo, y se guarda al parar o al irse. */
function useHoraEscrita(
  hora: string | null,
  propuesta: string,
  guardar: (hora: string) => void,
): readonly [string, (escrita: string) => void] {
  const [escrita, setEscrita] = useState(hora ?? propuesta);
  const [vista, setVista] = useState(hora);
  const [guardada, setGuardada] = useState<string | null>(null);
  const leida = leerHora(escrita);
  if (vista !== hora) {
    setVista(hora);
    // Cambió en otro sitio. Si es la que se acaba de guardar aquí, se puede estar escribiendo otra.
    if (hora !== null && hora !== guardada && hora !== leida) setEscrita(hora);
  }

  const porGuardar =
    hora !== null && leida !== null && leida !== hora && leida !== guardada ? leida : null;
  const alIrse = useRef({ porGuardar, guardar });
  useEffect(() => {
    alIrse.current = { porGuardar, guardar };
  });
  useEffect(() => {
    if (porGuardar === null) return undefined;
    const reloj = setTimeout(() => {
      setGuardada(porGuardar);
      alIrse.current.guardar(porGuardar);
    }, AL_DEJAR_DE_ESCRIBIR);
    return () => clearTimeout(reloj);
  }, [porGuardar]);
  useEffect(
    () => () => {
      const { porGuardar: falta, guardar: ponerla } = alIrse.current;
      if (falta !== null) ponerla(falta);
    },
    [],
  );
  return [escrita, setEscrita];
}

interface PropsUnAviso {
  readonly cual: HerramientaQueAvisa;
  readonly hora: string | null;
  readonly pedido: RecordatorioPedido | undefined;
  readonly avisos: AvisosDelFormulario;
  readonly ahora: Date;
  readonly alCambiar: (hora: string | null) => void;
}

function UnAviso({ cual, hora, pedido, avisos, ahora, alCambiar }: PropsUnAviso) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const cuandoSuena = useCuandoSuena();
  const propuesta = HORA_PROPUESTA_DE[cual];
  const [escrita, setEscrita] = useHoraEscrita(hora, propuesta, alCambiar);
  const [recienEncendido, setRecienEncendido] = useState(false);

  const situacion = pedido === undefined ? null : avisos.situacionDe(pedido);
  const suena = situacion === null || situacion === 'porPedir';
  const proximo = pedido === undefined || !suena ? null : proximoDeOrganizar(pedido, ahora);
  const visto = proximo === null ? null : diaEnFrase(proximo.dia, i18n.language, elDiaDe(ahora));

  return (
    <Tramo>
      <Interruptor
        icono={LOS_DOS[cual].icono}
        tinte={LOS_DOS[cual].tinte}
        etiqueta={t(`agenda.organizar.${cual}.titulo`)}
        detalle={
          hora === null || pedido === undefined || !suena
            ? t(`agenda.organizar.avisos.${cual}.paraQue`)
            : cuandoSuena({ hora, repeticion: pedido.recordatorio.repeticion })
        }
        valor={hora !== null}
        alCambiar={(encendido) => {
          setRecienEncendido(encendido);
          if (encendido) {
            alCambiar(leerHora(escrita) ?? propuesta);
            return;
          }
          // Lo que se estuviera escribiendo no lo vuelve a encender.
          if (hora !== null) setEscrita(hora);
          alCambiar(null);
        }}
      />
      {hora === null ? null : (
        <Tramo
          seTrae={recienEncendido}
          style={{ gap: espaciado.md, paddingTop: espaciado.sm, paddingBottom: espaciado.md }}
        >
          <CampoHora
            conAyuda
            etiqueta={t(`agenda.organizar.avisos.${cual}.hora`)}
            valor={escrita}
            alCambiar={setEscrita}
          />
          {situacion === 'silencio' ? (
            <SituacionDelAviso situacion={situacion} avisos={avisos} />
          ) : null}
          {proximo === null || visto === null ? null : (
            <Texto nivel="nota" tono="secundario">
              {t(`agenda.organizar.avisos.${proximo.seSalta ? 'estaVezNo' : 'proximo'}`, {
                cuando: t(
                  `recordatorio.maximo.dia.${visto.cual}`,
                  visto.cual === 'otro' ? { dia: visto.escrito } : {},
                ),
              })}
            </Texto>
          )}
        </Tramo>
      )}
    </Tramo>
  );
}

// Iglesia y comunidad. Pantalla pura.
//
// La garantía va arriba y siempre visible, no en un aviso legal: **la iglesia
// no puede ver tu diario, tus oraciones privadas, tu memorial ni tus
// conversaciones.** Quien duda de si unirse merece leerlo antes de decidir,
// no después.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import type { CargaFallida } from '@shared/errores/fallos';

import { Acompanamiento, type EleccionDeAcompanante } from '../components/Acompanamiento';
import { EventosDeIglesia } from '../components/EventosDeIglesia';
import { GruposDeIglesia } from '../components/GruposDeIglesia';
import { MisIglesias } from '../components/MisIglesias';
import { PeticionesRecibidas } from '../components/PeticionesRecibidas';
import { SinRecibirDe } from '../components/SinRecibirDe';
import { SolicitudesPorContestar } from '../components/SolicitudesPorContestar';
import { UnirsePorCodigo, type PropsUnirsePorCodigo } from '../components/UnirsePorCodigo';
import type { AccionSobreLoRecibido, Recibidas, SinRecibir } from '../models/compartir';
import type { Evento, Grupo, Mentoria, Solicitud } from '../models/iglesia';
import type { AccionDeIglesia, IglesiaConRol } from '../use-cases/gestionIglesia';

export interface PropsPantallaIglesia {
  readonly mias: readonly IglesiaConRol[];
  readonly solicitudes: readonly Solicitud[];
  /** Faltan mientras no se hayan podido traer. */
  readonly recibidas?: Recibidas | undefined;
  /** De quién se ha dejado de recibir. */
  readonly sinRecibir: readonly SinRecibir[];
  readonly grupos: readonly Grupo[];
  readonly eventos: readonly Evento[];
  readonly mentorias: readonly Mentoria[];
  readonly eleccion: EleccionDeAcompanante | null;
  readonly unirse: Omit<PropsUnirsePorCodigo, 'trabajando'>;
  readonly usuarioId: string;
  /** Clave de i18n de lo último que se ha hecho y hay que confirmar. */
  readonly hecho?: string | null;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  /** Lo que no se ha podido traer. El resto sigue sirviendo. */
  readonly sinCargar?: CargaFallida | null;
  readonly cargando?: boolean;
  readonly trabajando?: boolean;
  readonly alHacer: (accion: AccionDeIglesia, alSalirBien?: () => void) => void;
  readonly alHacerConLoRecibido: (accion: AccionSobreLoRecibido) => void;
}

export function PantallaIglesia({
  mias,
  solicitudes,
  recibidas,
  sinRecibir,
  grupos,
  eventos,
  mentorias,
  eleccion,
  unirse,
  usuarioId,
  hecho = null,
  fallo = null,
  sinCargar = null,
  cargando = false,
  trabajando = false,
  alHacer,
  alHacerConLoRecibido,
}: PropsPantallaIglesia) {
  const { t } = useTranslation();

  if (cargando) {
    return <PantallaBase titulo={t('iglesia.titulo')} mensajeCargando={t('iglesia.cargando')} />;
  }

  const dentro = mias.some(({ membresia }) => membresia.estado === 'active');
  const acciones = { trabajando, alHacer };

  return (
    <PantallaBase
      titulo={t('iglesia.titulo')}
      fallo={fallo}
      // Fuera de lo que se desplaza: al irse una petición, lo de debajo sube y se
      // lleva consigo lo que se dijera en su sitio.
      bajoElTitulo={hecho === null ? null : <Aviso clase="hecho" texto={t(hecho)} />}
    >
      <Desplazable separacion="lg">
        {/* Lo primero que se lee, siempre. */}
        <Aviso icono="privacidad" texto={t('iglesia.garantia')} />

        {mias.length === 0 ? (
          <>
            {/* Con una encontrada estorba: la dejaría debajo de la barra. */}
            {unirse.encontrada === null ? (
              <EstadoVacio icono="iglesia" tinte="dorado" mensaje={t('iglesia.sinIglesia')} />
            ) : null}
            <UnirsePorCodigo {...unirse} trabajando={trabajando} />
          </>
        ) : (
          <MisIglesias mias={mias} {...acciones} />
        )}

        <SolicitudesPorContestar solicitudes={solicitudes} {...acciones} />

        {sinCargar === null ? null : (
          <Seccion titulo={t('iglesia.sinTraer')}>
            <AvisoDeCarga carga={sinCargar} />
          </Seccion>
        )}

        {dentro ? (
          <>
            {recibidas === undefined ? null : (
              <PeticionesRecibidas
                {...recibidas}
                trabajando={trabajando}
                alHacer={alHacerConLoRecibido}
              />
            )}
            <GruposDeIglesia grupos={grupos} {...acciones} />
            {eventos.length === 0 && sinCargar !== null ? null : (
              <EventosDeIglesia eventos={eventos} {...acciones} />
            )}
          </>
        ) : null}

        {/* Un acompañamiento de antes sigue a la vista aunque ya no se esté en la
            iglesia: tiene que poder terminarse. */}
        {mentorias.length > 0 || (dentro && sinCargar === null) ? (
          <Acompanamiento
            mentorias={mentorias}
            usuarioId={usuarioId}
            eleccion={eleccion}
            {...acciones}
          />
        ) : null}

        {mias.length === 0 ? null : (
          <Seccion titulo={t('iglesia.otraIglesia')}>
            <UnirsePorCodigo {...unirse} trabajando={trabajando} />
          </Seccion>
        )}

        <SinRecibirDe
          personas={sinRecibir}
          trabajando={trabajando}
          alHacer={alHacerConLoRecibido}
        />
      </Desplazable>
    </PantallaBase>
  );
}

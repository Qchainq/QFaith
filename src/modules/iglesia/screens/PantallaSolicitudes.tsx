// Quien ha pedido entrar en la iglesia o en sus grupos. Pantalla pura.
import { useTranslation } from 'react-i18next';

import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import type { CargaFallida } from '@shared/errores/fallos';

import { CodigoDeIglesia } from '../components/CodigoDeIglesia';
import { SolicitudesPorContestar } from '../components/SolicitudesPorContestar';
import type { Solicitud } from '../models/iglesia';
import type { AccionDeIglesia } from '../use-cases/gestionIglesia';

export interface PropsPantallaSolicitudes {
  readonly nombre: string;
  /** Con el que se entra. Solo lo sabe quien la organiza. */
  readonly codigo?: string;
  readonly solicitudes: readonly Solicitud[];
  readonly sinCargar: CargaFallida | null;
  readonly fallo: string | null;
  readonly trabajando: boolean;
  readonly alHacer: (accion: AccionDeIglesia) => void;
  readonly alVolver: () => void;
}

export function PantallaSolicitudes({
  nombre,
  codigo,
  solicitudes,
  sinCargar,
  fallo,
  trabajando,
  alHacer,
  alVolver,
}: PropsPantallaSolicitudes) {
  const { t } = useTranslation();
  return (
    <PantallaBase
      titulo={t('iglesia.organizar.partes.solicitudes.titulo')}
      descripcion={nombre}
      fallo={fallo}
      alVolver={alVolver}
    >
      <Desplazable>
        <AvisoDeCarga carga={sinCargar} />
        {solicitudes.length > 0 ? (
          <SolicitudesPorContestar
            solicitudes={solicitudes}
            trabajando={trabajando}
            alHacer={alHacer}
          />
        ) : sinCargar !== null ? null : (
          <>
            <EstadoVacio
              icono="hecho"
              tinte="oliva"
              titulo={t('iglesia.organizar.sinSolicitudes.titulo')}
              mensaje={t('iglesia.organizar.sinSolicitudes.texto')}
            />
            {codigo === undefined ? null : <CodigoDeIglesia nombre={nombre} codigo={codigo} />}
          </>
        )}
      </Desplazable>
    </PantallaBase>
  );
}

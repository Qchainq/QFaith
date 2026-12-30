// Los sermones de una iglesia, para quien los publica. Pantalla pura.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { diaDe, fechaBreve } from '@shared/i18n/fechas';
import type { SermonDeIglesia } from '@shared/services/supabase/repositorioOrganizarIglesia';

export interface PropsPantallaPublicados {
  readonly iglesia: string;
  /** Ya en orden. */
  readonly sermones: readonly SermonDeIglesia[];
  readonly alAbrir: (sermonId: string) => void;
  readonly alCrear: () => void;
  readonly alVolver: () => void;
}

export function PantallaPublicados({
  iglesia,
  sermones,
  alAbrir,
  alCrear,
  alVolver,
}: PropsPantallaPublicados) {
  const { t, i18n } = useTranslation();
  const hoy = diaDe(new Date().toISOString());
  return (
    <PantallaBase
      titulo={t('iglesia.organizar.partes.sermones.titulo')}
      descripcion={iglesia}
      alVolver={alVolver}
      botones={
        sermones.length === 0
          ? []
          : [{ icono: 'anadir', etiqueta: t('sermones.publicar.nuevo'), alPulsar: alCrear }]
      }
    >
      <Desplazable>
        {sermones.length === 0 ? (
          <EstadoVacio
            icono="sermones"
            tinte="oliva"
            titulo={t('sermones.publicar.vacio.titulo')}
            mensaje={t('sermones.publicar.vacio.texto')}
          >
            <Boton etiqueta={t('sermones.publicar.nuevo')} icono="anadir" onPress={alCrear} />
          </EstadoVacio>
        ) : (
          <GrupoFilas>
            {sermones.map(({ id, titulo, estado, fecha, quienPredico }) => (
              <Fila
                key={id}
                icono="sermones"
                tinte={estado === 'published' ? 'oliva' : 'neutro'}
                titulo={titulo}
                detalle={[
                  estado === 'published' ? null : t(`sermones.publicar.estados.${estado}`),
                  fecha === null ? null : fechaBreve(fecha, i18n.language, hoy),
                  quienPredico,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                alPulsar={() => alAbrir(id)}
              />
            ))}
          </GrupoFilas>
        )}
      </Desplazable>
    </PantallaBase>
  );
}

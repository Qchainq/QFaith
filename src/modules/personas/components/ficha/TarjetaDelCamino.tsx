// Por dónde va el camino con alguien. De quien no lo tiene, la invitación a empezarlo, y de quien
// lo terminó, que se terminó.
//
// La etapa va por su nombre: ni cuál es de cuántas, ni cuánto lleva en ella (invariante 12).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Proceso } from '@modules/acompanamiento/models/registros';
import { etapaDe } from '@modules/acompanamiento/models/registros';
import type { VistaDeAcompanar } from '@modules/acompanamiento/models/vistas';
import { Boton } from '@shared/components/Boton';
import { Icono } from '@shared/components/Icono';
import { Superficie } from '@shared/components/Superficie';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { Texto } from '@shared/components/Texto';
import { fechaLegible } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsTarjetaDelCamino {
  readonly nombre: string;
  readonly proceso: Proceso | null;
  /** El último que terminó. */
  readonly terminado: Proceso | null;
  /** Desde su aplicación: verá los objetivos que se le propongan. */
  readonly participa: boolean;
  readonly hoy: string;
  readonly alAbrir: (vista: VistaDeAcompanar) => void;
}

export function TarjetaDelCamino(props: PropsTarjetaDelCamino) {
  const { proceso, terminado } = props;
  if (proceso !== null) return <EnMarcha {...props} proceso={proceso} />;
  return terminado === null ? <PorEmpezar {...props} /> : <Terminado {...props} fin={terminado} />;
}

function EnMarcha({
  proceso,
  hoy,
  alAbrir,
}: PropsTarjetaDelCamino & { readonly proceso: Proceso }) {
  const { t, i18n } = useTranslation();
  const { colores, espaciado } = useTema();
  const etapa = etapaDe(proceso);
  const nombre =
    etapa === null ? t('acompanamiento.sinEtapa') : t(`acompanamiento.etapas.${etapa}.nombre`);
  return (
    <TarjetaPulsable
      etiqueta={nombre}
      pista={t('personas.ficha.camino.abrir')}
      separacion="sm"
      alPulsar={() => alAbrir({ que: 'etapa' })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Texto nivel="etiqueta" style={{ color: colores.tintes.arcilla.color }}>
            {t('personas.ficha.camino.suEtapa')}
          </Texto>
          <Texto nivel="tituloSecundario" serif>
            {nombre}
          </Texto>
        </View>
        <Icono nombre="seguir" color={colores.textoTenue} tamano={20} />
      </View>
      {etapa === null ? null : <Texto>{t(`acompanamiento.etapas.${etapa}.queEs`)}</Texto>}
      <Texto nivel="nota" tono="secundario">
        {proceso.inicio === hoy
          ? t('personas.ficha.camino.hoy')
          : t('personas.ficha.camino.desde', {
              dia: fechaLegible(proceso.inicio, i18n.language),
            })}
      </Texto>
    </TarjetaPulsable>
  );
}

function PorEmpezar({ nombre, participa, alAbrir }: PropsTarjetaDelCamino) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  return (
    <Superficie separacion="md">
      <View style={{ gap: espaciado.xs }}>
        <Texto nivel="subtitulo" serif accessibilityRole="header">
          {t('personas.ficha.camino.invitar', { nombre })}
        </Texto>
        <Texto nivel="nota" tono="secundario">
          {participa
            ? t('personas.ficha.camino.invitarTextoSiParticipa', { nombre })
            : t('personas.ficha.camino.invitarTexto')}
        </Texto>
      </View>
      <Boton
        variante="secundario"
        etiqueta={t('personas.ficha.camino.empezar')}
        onPress={() => alAbrir({ que: 'empezar' })}
      />
    </Superficie>
  );
}

function Terminado({ fin, alAbrir }: PropsTarjetaDelCamino & { readonly fin: Proceso }) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const { id, cierre } = fin;
  return (
    <Superficie separacion="sm">
      <View style={{ gap: espaciado.xs }}>
        <Texto nivel="subtitulo" serif accessibilityRole="header">
          {t('personas.ficha.camino.termino')}
        </Texto>
        {cierre === null ? null : (
          <Texto nivel="nota" tono="secundario">
            {t('personas.ficha.camino.terminoEl', {
              motivo: t(`acompanamiento.cierres.${cierre.motivo}`),
              dia: fechaLegible(cierre.dia, i18n.language),
            })}
          </Texto>
        )}
      </View>
      <Boton
        variante="secundario"
        etiqueta={t('personas.ficha.camino.verlo')}
        onPress={() => alAbrir({ que: 'terminado', id })}
      />
      <Boton
        variante="texto"
        etiqueta={t('personas.ficha.camino.otro')}
        onPress={() => alAbrir({ que: 'empezar' })}
      />
    </Superficie>
  );
}

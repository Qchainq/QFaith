// Un evento anunciado: cuándo, dónde, y si se va.
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { moverDia } from '@shared/i18n/calendario';
import { diaDe, mesCorto, nombreDelDia } from '@shared/i18n/fechas';
import { horaDe } from '@shared/i18n/horas';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { esLetraGrande } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Evento } from '../models/iglesia';
import type { AccionDeIglesia } from '../use-cases/gestionIglesia';

export interface PropsTarjetaDeEvento {
  readonly evento: Evento;
  readonly trabajando: boolean;
  /** Entera, con lo que haya escrito la iglesia. */
  readonly conDescripcion?: boolean;
  readonly alHacer: (accion: AccionDeIglesia) => void;
}

export function TarjetaDeEvento({
  evento: { id, titulo, descripcion, lugar, comienzaEn, inscrito },
  trabajando,
  conDescripcion = false,
  alHacer,
}: PropsTarjetaDeEvento) {
  const { t, i18n } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  const hora = useHoraLegible();
  const dia = diaDe(comienzaEn);
  const hoy = diaDe(new Date().toISOString());
  const { fondo, color } = colores.tintes.dorado;
  // Al lado, el botón le quitaría el sitio al nombre del evento.
  const debajo = esLetraGrande(useWindowDimensions().fontScale);

  const ir = (
    <Boton
      compacto
      variante={inscrito ? 'secundario' : 'primario'}
      color={inscrito ? 'oliva' : 'azul'}
      {...(inscrito ? { icono: 'hecho' as const } : {})}
      etiqueta={t(inscrito ? 'iglesia.eventos.vas' : 'iglesia.eventos.ir')}
      accessibilityLabel={`${t(inscrito ? 'iglesia.eventos.vas' : 'iglesia.eventos.ir')}: ${titulo}`}
      {...(inscrito ? { accessibilityHint: t('iglesia.eventos.anular') } : {})}
      onPress={() => alHacer({ hacer: inscrito ? 'desapuntarse' : 'apuntarse', eventoId: id })}
      deshabilitado={trabajando}
    />
  );

  return (
    <Superficie relleno="md" separacion="sm">
      <View
        style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm + espaciado.xs }}
      >
        <View
          style={{
            minWidth: 48,
            alignItems: 'center',
            paddingVertical: espaciado.xs,
            paddingHorizontal: espaciado.sm,
            borderRadius: radios.md - 2,
            backgroundColor: fondo,
          }}
        >
          <Texto nivel="etiqueta" maxFontSizeMultiplier={1.4} style={{ color }}>
            {/* El año solo hace falta cuando el mes ya no basta para saber de cuál se habla. */}
            {mesCorto(dia, i18n.language, dia > moverDia(hoy, 300) ? hoy : dia)}
          </Texto>
          <Texto nivel="subtitulo" serif maxFontSizeMultiplier={1.4} style={{ color }}>
            {Number(dia.slice(8))}
          </Texto>
        </View>
        <View style={{ flex: 1 }}>
          <Texto nivel="boton">{titulo}</Texto>
          <Texto nivel="nota" tono="secundario">
            {`${nombreDelDia(dia, i18n.language)}, ${hora(horaDe(comienzaEn))}`}
          </Texto>
          {lugar === null || lugar === '' ? null : (
            <Texto nivel="nota" tono="secundario">
              {lugar}
            </Texto>
          )}
        </View>
        {debajo ? null : ir}
      </View>
      {debajo ? ir : null}
      {conDescripcion && descripcion !== null && descripcion !== '' ? (
        <Texto nivel="texto">{descripcion}</Texto>
      ) : null}
    </Superficie>
  );
}

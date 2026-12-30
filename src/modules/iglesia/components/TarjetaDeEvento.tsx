// Un evento anunciado: cuándo, dónde, y si se va.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Insignia } from '@shared/components/Insignia';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { moverDia } from '@shared/i18n/calendario';
import { diaDe, diaDeLaSemanaLegible, mesCorto, nombreDelDia } from '@shared/i18n/fechas';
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
  /** Dice quién se entera de que se va. En la primera: repetirlo en todas cansa. */
  readonly conQuienLoVe?: boolean;
  readonly alHacer: (accion: AccionDeIglesia) => void;
  /** Tocar de qué se trata lo abre. El botón de ir va aparte. */
  readonly alAbrir?: ((eventoId: string) => void) | undefined;
  /** Si se quiere aviso. Sin nada si no se va a ir. */
  readonly avisoDe?: ((evento: Evento) => ReactNode) | undefined;
}

export function TarjetaDeEvento({
  evento,
  trabajando,
  conDescripcion = false,
  conQuienLoVe = false,
  alHacer,
  alAbrir,
  avisoDe,
}: PropsTarjetaDeEvento) {
  const { id, titulo, descripcion, lugar, comienzaEn, terminaEn, estado, grupo } = evento;
  const { aforo, plazasLibres, inscrito } = evento;
  const { t, i18n } = useTranslation();
  const { colores, espaciado, radios } = useTema();
  const hora = useHoraLegible();
  const dia = diaDe(comienzaEn);
  const hoy = diaDe(new Date().toISOString());
  const { fondo, color } = colores.tintes.dorado;
  // Al lado, el botón le quitaría el sitio al nombre del evento.
  const debajo = esLetraGrande(useWindowDimensions().fontScale);

  const cancelado = estado === 'cancelled';
  const lleno = plazasLibres === 0 && !inscrito;
  const cual = cancelado ? 'quitar' : inscrito ? 'vas' : lleno ? 'lleno' : 'ir';
  const plazas =
    aforo === null || cancelado
      ? null
      : plazasLibres === null
        ? t('iglesia.eventos.aforo', { count: aforo })
        : plazasLibres === 0
          ? t('iglesia.eventos.sinPlazas')
          : t('iglesia.eventos.plazas', { count: plazasLibres });
  const ir = (
    <Boton
      compacto
      variante={cual === 'ir' ? 'primario' : 'secundario'}
      color={cual === 'vas' ? 'oliva' : 'azul'}
      {...(cual === 'vas' ? { icono: 'hecho' as const } : {})}
      etiqueta={t(`iglesia.eventos.${cual}`)}
      accessibilityLabel={`${t(`iglesia.eventos.${cual}`)}: ${titulo}`}
      {...(cual === 'vas'
        ? { accessibilityHint: t('iglesia.eventos.anular') }
        : cual === 'ir'
          ? { accessibilityHint: t('iglesia.eventos.quienLoVe') }
          : {})}
      onPress={() => alHacer({ hacer: inscrito ? 'desapuntarse' : 'apuntarse', eventoId: id })}
      deshabilitado={trabajando || lleno}
    />
  );

  // Se acaba otro día, o no se sabe cuándo: entonces basta con la hora a la que empieza.
  const acaba =
    terminaEn !== null && diaDe(terminaEn) === dia ? ` – ${hora(horaDe(terminaEn))}` : '';
  const detalles = [lugar, grupo?.nombre, plazas].filter(
    (linea): linea is string => typeof linea === 'string' && linea !== '',
  );
  const deQueSeTrata = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm + espaciado.xs }}>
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
      <View style={{ flex: 1, gap: 2 }}>
        {cancelado ? <Insignia tinte="error" texto={t('iglesia.eventos.cancelado')} /> : null}
        <Texto nivel="boton">{titulo}</Texto>
        <Texto nivel="nota" tono="secundario">
          {`${nombreDelDia(dia, i18n.language)}, ${hora(horaDe(comienzaEn))}${acaba}`}
        </Texto>
        {detalles.map((linea) => (
          <Texto key={linea} nivel="nota" tono="secundario">
            {linea}
          </Texto>
        ))}
      </View>
    </View>
  );

  return (
    <Superficie relleno="md" separacion="sm">
      <View
        style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm + espaciado.xs }}
      >
        {alAbrir === undefined ? (
          <View style={{ flex: 1 }}>{deQueSeTrata}</View>
        ) : (
          <Pulsable
            onPress={() => alAbrir(id)}
            // El recuadro del día no se lee solo: aquí va dicho entero.
            accessibilityLabel={[
              titulo,
              `${diaDeLaSemanaLegible(dia, i18n.language)}, ${hora(horaDe(comienzaEn))}`,
              ...detalles,
            ].join('. ')}
            accessibilityHint={t('iglesia.eventos.abrir')}
            estilo={{ flex: 1 }}
          >
            {deQueSeTrata}
          </Pulsable>
        )}
        {debajo ? null : ir}
      </View>
      {debajo ? ir : null}
      {conDescripcion && descripcion !== null && descripcion !== '' ? (
        <Texto nivel="texto">{descripcion}</Texto>
      ) : null}
      {conQuienLoVe && estado !== 'cancelled' ? (
        <Texto nivel="pie" tono="secundario">
          {t('iglesia.eventos.quienLoVe')}
        </Texto>
      ) : null}
      {avisoDe?.(evento)}
    </Superficie>
  );
}

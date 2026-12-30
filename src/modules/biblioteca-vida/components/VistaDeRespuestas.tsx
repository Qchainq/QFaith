// Lo que se pidió, y lo que vino después: cuánto pasó y qué se escribió entonces.
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Pieza } from '../models/biblioteca';
import { respuestas, type Respuesta } from '../use-cases/vistas';
import type { ConPiezas } from './ListaDePiezas';

const DE_UNA_VEZ = 10;
const PUNTO = 11;

export interface PropsVistaDeRespuestas extends Pick<ConPiezas, 'lineaDe' | 'alAbrir'> {
  readonly piezas: readonly Pieza[];
  /** Lo último que se anotó de una petición. Vacío si no se anotó nada. */
  readonly loUltimoDe: (pieza: Pieza) => string;
}

export function VistaDeRespuestas({
  piezas,
  lineaDe,
  loUltimoDe,
  alAbrir,
}: PropsVistaDeRespuestas) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const [cuantas, setCuantas] = useState(DE_UNA_VEZ);
  const todas = useMemo(() => respuestas(piezas), [piezas]);
  if (todas.length === 0) {
    return (
      <EstadoVacio
        icono="oracion"
        tinte="dorado"
        titulo={t('biblioteca.respuestas.vacioTitulo')}
        mensaje={t('biblioteca.respuestas.vacio')}
      />
    );
  }
  return (
    <View style={{ gap: espaciado.md }}>
      {todas.slice(0, cuantas).map((respuesta) => (
        <UnaRespuesta
          key={respuesta.peticion.id}
          {...respuesta}
          {...lineaDe(respuesta.peticion)}
          loUltimo={loUltimoDe(respuesta.peticion)}
          enElMemorial={respuesta.recuerdo === null ? null : lineaDe(respuesta.recuerdo).titulo}
          alAbrir={alAbrir}
        />
      ))}
      {todas.length <= cuantas ? null : (
        <Boton
          variante="texto"
          etiqueta={t('biblioteca.verMas')}
          onPress={() => setCuantas(cuantas + DE_UNA_VEZ)}
        />
      )}
    </View>
  );
}

interface PropsUnaRespuesta extends Respuesta, Pick<ConPiezas, 'alAbrir'> {
  readonly titulo: string;
  readonly fragmento: string;
  readonly loUltimo: string;
  readonly enElMemorial: string | null;
}

function UnaRespuesta({
  peticion,
  recuerdo,
  pedidaEl,
  respondidaEl,
  paso: { unidad, cuantos },
  titulo,
  fragmento,
  loUltimo,
  enElMemorial,
  alAbrir,
}: PropsUnaRespuesta) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const legible = useFechaLegible();
  const paso =
    unidad === 'dias' && cuantos === 0
      ? t('biblioteca.respuestas.mismoDia')
      : t(`biblioteca.respuestas.${unidad}`, { count: cuantos });
  const respondida = `${t('biblioteca.respuestas.respondida')}, ${legible(respondidaEl)}`;

  const cuerpo = (
    <>
      <Hito color={colores.tintes.arcilla.color} sigue>
        <Texto nivel="pie" tono="secundario">
          {t('biblioteca.deDonde', {
            origen: t('biblioteca.respuestas.pediste'),
            fecha: legible(pedidaEl),
          })}
        </Texto>
        <Texto nivel="subtitulo" serif>
          {titulo}
        </Texto>
        {fragmento === '' ? null : (
          <Texto nivel="nota" tono="secundario" numberOfLines={3}>
            {fragmento}
          </Texto>
        )}
        <Texto
          nivel="etiqueta"
          style={{ color: colores.tintes.dorado.color, paddingVertical: espaciado.sm }}
        >
          {paso}
        </Texto>
      </Hito>
      <Hito color={colores.doradoVivo}>
        <Texto nivel="pie" tono="secundario">
          {respondida}
        </Texto>
        {loUltimo === '' ? null : (
          <Texto nivel="texto" serif numberOfLines={4}>
            {loUltimo}
          </Texto>
        )}
      </Hito>
    </>
  );
  return (
    <Superficie relleno="md" separacion="xs">
      {alAbrir === undefined ? (
        cuerpo
      ) : (
        <Pulsable
          onPress={() => alAbrir(peticion)}
          accessibilityLabel={titulo}
          accessibilityHint={`${paso}. ${respondida}`}
        >
          {cuerpo}
        </Pulsable>
      )}
      {recuerdo === null || enElMemorial === null || alAbrir === undefined ? null : (
        <Boton
          variante="texto"
          compacto
          icono="memorial"
          etiqueta={t('biblioteca.respuestas.enElMemorial', { titulo: enElMemorial })}
          onPress={() => alAbrir(recuerdo)}
        />
      )}
    </Superficie>
  );
}

/** Un momento de la línea: su punto, y la raya que lo une con el siguiente. */
function Hito({
  color,
  sigue = false,
  children,
}: {
  readonly color: string;
  readonly sigue?: boolean;
  readonly children: ReactNode;
}) {
  const { colores, espaciado } = useTema();
  return (
    <View style={{ flexDirection: 'row', gap: espaciado.sm + espaciado.xs }}>
      <View style={{ width: PUNTO, alignItems: 'center', paddingTop: 3 }}>
        <View
          style={{ width: PUNTO, height: PUNTO, borderRadius: PUNTO / 2, backgroundColor: color }}
        />
        {sigue ? (
          <View
            style={{
              flex: 1,
              width: 2,
              marginTop: espaciado.xs,
              borderRadius: 1,
              backgroundColor: colores.doradoVivo,
            }}
          />
        ) : null}
      </View>
      <View style={{ flex: 1, gap: espaciado.xs }}>{children}</View>
    </View>
  );
}

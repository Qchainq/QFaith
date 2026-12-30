// Algo de otro tiempo, sin haberlo buscado: lo de este mismo día en otros años y, si no hay
// nada, algo de hace unos meses. Si tampoco, no se dice nada.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Ficha, Fichas } from '@shared/components/Ficha';
import { Icono } from '@shared/components/Icono';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Pieza } from '../models/biblioteca';
import { transcurrido } from '../use-cases/vistas';
import type { ConPiezas } from './ListaDePiezas';
import { LoQueDice } from './TarjetaDePieza';

/** Es para detenerse un momento, y no otra lista. Los demás están en Fechas. */
const CABEN_DE_UN_ANO = 2;
/** Hay sitio para leer un poco más que en una lista. */
const RENGLONES = 5;

export interface PropsReencuentro extends Pick<ConPiezas, 'lineaDe' | 'alAbrir'> {
  readonly deHoy: readonly Pieza[];
  readonly paraVolver: Pieza | null;
  readonly hoy: string;
}

export function Reencuentro({ deHoy, paraVolver, hoy, lineaDe, alAbrir }: PropsReencuentro) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const [elegido, setElegido] = useState<string | null>(null);

  const anos = [...new Set(deHoy.flatMap(({ dia }) => dia?.slice(0, 4) ?? []))];
  const ano = elegido !== null && anos.includes(elegido) ? elegido : anos[0];
  const piezas =
    ano === undefined
      ? paraVolver === null
        ? []
        : [paraVolver]
      : deHoy.filter(({ dia }) => dia?.startsWith(ano)).slice(0, CABEN_DE_UN_ANO);
  const [primera] = piezas;
  if (primera === undefined) return null;

  const { color } = colores.tintes.dorado;
  const { unidad, cuantos } = transcurrido(primera.dia ?? hoy, hoy);
  return (
    <Superficie tinte="dorado" separacion="sm">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm }}>
        <Texto nivel="tituloSecundario" serif accessibilityRole="header" style={{ flex: 1, color }}>
          {t(
            ano === undefined
              ? 'biblioteca.reencuentro.paraVolver'
              : 'biblioteca.reencuentro.deHoy',
          )}
        </Texto>
        <Icono nombre={ano === undefined ? 'guardado' : 'amanecer'} color={color} tamano={22} />
      </View>
      {anos.length < 2 ? null : (
        <Fichas enLinea>
          {anos.map((uno) => (
            <Ficha
              key={uno}
              etiqueta={uno}
              elegida={uno === ano}
              alPulsar={() => setElegido(uno)}
            />
          ))}
        </Fichas>
      )}
      <Texto nivel="etiqueta" style={{ color }}>
        {t(`biblioteca.reencuentro.${unidad}`, { count: cuantos })}
      </Texto>
      <View style={{ gap: espaciado.lg }}>
        {piezas.map((pieza) => (
          <LoQueDice
            key={pieza.id}
            {...lineaDe(pieza)}
            origen={pieza.origen}
            renglones={RENGLONES}
            alAbrir={alAbrir === undefined ? undefined : () => alAbrir(pieza)}
          />
        ))}
      </View>
    </Superficie>
  );
}

// Cuándo mirar juntos cómo va un objetivo. Casi siempre es dentro de unas semanas, y eso está a
// un toque; para otro día, el calendario.
import { useContext, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, View } from 'react-native';

import { Calendario } from '@shared/components/Calendario';
import { ContextoTraerALaVista } from '@shared/components/Desplazable';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Rotulo } from '@shared/components/Rotulo';
import { Texto } from '@shared/components/Texto';
import { mesDe } from '@shared/i18n/calendario';
import { fechaBreve } from '@shared/i18n/fechas';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import { cuandoRevisar } from '../use-cases/enElCamino';

const ANOS_POR_DELANTE = 5;

export interface PropsCampoDeRevisar {
  readonly hoy: string;
  /** `null` si no se ha dicho ninguno. Se quita tocando el que está puesto. */
  readonly valor: string | null;
  readonly alCambiar: (dia: string | null) => void;
}

/** Va directamente dentro de `Desplazable` o de un `Tramo`, que lo traen entero a la vista. */
export function CampoDeRevisar({ hoy, valor, alCambiar }: PropsCampoDeRevisar) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const legible = useFechaLegible();
  const traerALaVista = useContext(ContextoTraerALaVista);
  const [abierto, setAbierto] = useState(false);
  const recienAbierto = useRef(false);

  const titulo = t('acompanamiento.proceso.objetivo.revisar.titulo');
  const aLaMano = cuandoRevisar(hoy);
  const enElCalendario = valor !== null && !aLaMano.some(({ dia }) => dia === valor);
  const otro = enElCalendario
    ? fechaBreve(valor, i18n.language, hoy)
    : t('acompanamiento.proceso.objetivo.revisar.otro');
  const elegir = (dia: string): void => {
    alCambiar(dia === valor ? null : dia);
    setAbierto(false);
  };

  return (
    <View
      style={{ gap: espaciado.sm }}
      onLayout={({ nativeEvent: { layout } }) => {
        // Solo al abrirlo: después se está eligiendo, y no se mueve bajo el dedo.
        if (!recienAbierto.current) return;
        recienAbierto.current = false;
        traerALaVista?.(layout);
      }}
    >
      <Rotulo texto={titulo} opcional />
      <Fichas>
        {aLaMano.map(({ cual, dia }) => {
          const etiqueta = t(`acompanamiento.proceso.objetivo.revisar.${cual}`);
          return (
            <Ficha
              key={cual}
              etiqueta={etiqueta}
              nombre={`${titulo}: ${etiqueta}`}
              elegida={dia === valor}
              alPulsar={() => elegir(dia)}
            />
          );
        })}
        <Ficha
          etiqueta={otro}
          nombre={`${titulo}: ${otro}`}
          elegida={enElCalendario}
          alPulsar={() => {
            Keyboard.dismiss();
            recienAbierto.current = !abierto;
            setAbierto(!abierto);
          }}
        />
      </Fichas>
      {abierto ? (
        <Calendario
          elegidos={valor === null ? [] : [valor]}
          empezarEn={valor ?? hoy}
          hoy={hoy}
          desde={hoy}
          hasta={`${mesDe(hoy).ano + ANOS_POR_DELANTE}-12-31`}
          alElegir={elegir}
        />
      ) : null}
      <Texto nivel="nota" tono="secundario">
        {valor === null
          ? t('acompanamiento.proceso.objetivo.revisar.ayuda')
          : t('calendario.eseDia', { dia: legible(valor) })}
      </Texto>
    </View>
  );
}

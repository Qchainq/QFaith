// Para qué día es algo que se va a hacer. Casi siempre es uno de los próximos, y esos están
// a un toque; para otro, el calendario.
import { useContext, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, View } from 'react-native';

import { Calendario } from '@shared/components/Calendario';
import { ContextoTraerALaVista } from '@shared/components/Desplazable';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Rotulo } from '@shared/components/Rotulo';
import { diaDeLaSemanaDe, esDia, mesDe, moverDia } from '@shared/i18n/calendario';
import { diaDe, diaDesdeHoy, fechaBreve } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

const ANOS_POR_DELANTE = 19;
const SABADO = 6;

export interface PropsCampoDeDia {
  /** Ya traducida por quien llama. */
  readonly etiqueta: string;
  /** `AAAA-MM-DD`, o vacío si no es para ningún día. */
  readonly valor: string;
  /** Vacío es que se ha quitado: se quita tocando el que está puesto. */
  readonly alCambiar: (dia: string) => void;
  readonly opcional?: boolean;
}

/** Hoy, mañana y el sábado. Si el sábado ya es uno de esos, el primer día que no lo sea. */
export function diasALaMano(hoy: string): readonly [string, string, string] {
  const manana = moverDia(hoy, 1);
  let otro = moverDia(hoy, (SABADO - diaDeLaSemanaDe(hoy) + 7) % 7);
  while (otro === hoy || otro === manana) otro = moverDia(otro, 1);
  return [hoy, manana, otro];
}

/** Va directamente dentro de `Desplazable` o de un `Tramo`, que lo traen entero a la vista. */
export function CampoDeDia({ etiqueta, valor, alCambiar, opcional = false }: PropsCampoDeDia) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const traerALaVista = useContext(ContextoTraerALaVista);
  const [abierto, setAbierto] = useState(false);
  const recienAbierto = useRef(false);

  const hoy = diaDe(new Date().toISOString());
  const aLaMano = diasALaMano(hoy);
  const enElCalendario = valor !== '' && !aLaMano.includes(valor);
  const nombreDe = (dia: string): string => {
    const visto = diaDesdeHoy(dia, i18n.language, hoy);
    return visto.cual === 'otro'
      ? t('calendario.eseDia', { dia: visto.escrito })
      : t(`calendario.desdeHoy.${visto.cual}`);
  };
  const elegir = (dia: string): void => {
    alCambiar(dia === valor ? '' : dia);
    setAbierto(false);
  };

  const otroDia = enElCalendario ? fechaBreve(valor, i18n.language, hoy) : t('calendario.elegir');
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
      <Rotulo texto={etiqueta} opcional={opcional} />
      <Fichas>
        {aLaMano.map((dia) => (
          <Ficha
            key={dia}
            etiqueta={nombreDe(dia)}
            nombre={`${etiqueta} ${nombreDe(dia)}`}
            elegida={dia === valor}
            alPulsar={() => elegir(dia)}
          />
        ))}
        <Ficha
          etiqueta={otroDia}
          nombre={`${etiqueta} ${otroDia}`}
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
          elegidos={esDia(valor) ? [valor] : []}
          empezarEn={esDia(valor) ? valor : hoy}
          hoy={hoy}
          desde={hoy}
          hasta={`${mesDe(hoy).ano + ANOS_POR_DELANTE}-12-31`}
          alElegir={elegir}
        />
      ) : null}
    </View>
  );
}

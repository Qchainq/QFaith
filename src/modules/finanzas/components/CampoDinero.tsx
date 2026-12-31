// Donde se escribe una cantidad. Pone los puntos solo, según la moneda y el idioma.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BotonDeIcono } from '@shared/components/BotonDeIcono';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Rotulo } from '@shared/components/Rotulo';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import {
  cifraAlEscribir,
  decimalesDe,
  escribirCifra,
  leerCifra,
  simboloDe,
  type Moneda,
} from '@shared/i18n/dinero';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsCampoDinero {
  /** Ya traducidos por quien llama. */
  readonly etiqueta: string;
  /** `null` mientras no hay nada. */
  readonly valor: number | null;
  readonly moneda: Moneda;
  readonly alCambiar: (valor: number | null) => void;
  readonly error?: string;
  readonly ayuda?: string;
  readonly opcional?: boolean;
  /** Lo primero que se ha venido a escribir: en grande, y él solo en su tarjeta. */
  readonly grande?: boolean;
  /** Puede ser menos que nada: una cuenta en descubierto. */
  readonly conSigno?: boolean;
  readonly autoFocus?: boolean;
}

export function CampoDinero({
  etiqueta,
  valor,
  moneda,
  alCambiar,
  error,
  ayuda,
  opcional = false,
  grande = false,
  conSigno = false,
  autoFocus = false,
}: PropsCampoDinero) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const idioma = i18n.language;
  const [enContra, setEnContra] = useState(valor !== null && valor < 0);
  const [escrito, setEscrito] = useState(() =>
    valor === null ? '' : escribirCifra(valor, moneda, idioma),
  );
  const leer = (texto: string, menos: boolean): number | null => {
    const cifra = leerCifra(texto, moneda, idioma);
    return cifra === null ? null : menos ? -cifra : cifra;
  };
  // Lo que llega de fuera (una frase, otra moneda, un botón) manda sobre lo escrito. Lo que se está
  // escribiendo no: «12,» vale 12, y quitarle la coma no dejaría poner los céntimos.
  if (leer(escrito, enContra) !== valor && !(valor === null && escrito === '')) {
    setEscrito(valor === null ? '' : escribirCifra(valor, moneda, idioma));
    setEnContra(valor !== null && valor < 0);
  }

  const comun = {
    etiqueta,
    value: escrito,
    onChangeText: (texto: string) => {
      const puesto = cifraAlEscribir(texto, moneda, idioma);
      const cifra = leer(puesto, enContra);
      // Pasarse del máximo es una tecla que se quedó pegada: no se escribe.
      if (puesto !== '' && cifra === null) return;
      setEscrito(puesto);
      if (cifra !== valor) alCambiar(cifra);
    },
    keyboardType: decimalesDe(moneda) === 0 ? ('number-pad' as const) : ('decimal-pad' as const),
    placeholder: '0',
    autoFocus,
    ...(error === undefined ? {} : { error }),
    ...(ayuda === undefined ? {} : { ayuda }),
  };
  const signo = conSigno ? (
    <BotonDeIcono
      icono={enContra ? 'restar' : 'anadir'}
      etiqueta={t(enContra ? 'finanzas.campo.enContra' : 'finanzas.campo.aFavor')}
      alPulsar={() => {
        setEnContra(!enContra);
        if (valor !== null && valor !== 0) alCambiar(-valor);
      }}
    />
  ) : (
    <View style={{ paddingRight: espaciado.md }}>
      <Texto nivel="nota" tono="tenue" accessible={false} importantForAccessibility="no">
        {moneda}
      </Texto>
    </View>
  );

  if (!grande) return <CampoTexto {...comun} opcional={opcional} accesorio={signo} />;
  return (
    <Superficie separacion="xs">
      <Rotulo texto={`${etiqueta} · ${moneda}`} opcional={opcional} />
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: espaciado.sm }}>
        <Texto nivel="tituloSecundario" tono="tenue" serif accessible={false}>
          {simboloDe(moneda)}
        </Texto>
        <View style={{ flex: 1 }}>
          <CampoTexto {...comun} enLaHoja="titulo" />
        </View>
      </View>
    </Superficie>
  );
}

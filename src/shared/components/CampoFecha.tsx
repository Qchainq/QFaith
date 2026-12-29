// Un día, elegido en un calendario que se abre debajo.
//
// Dentro de la pantalla y no en una ventana del sistema: una ventana se quedaría por
// encima del bloqueo.
import { useContext, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Keyboard, StyleSheet, View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { cajaDeCampo } from '@shared/components/cajaDeCampo';
import { Calendario } from '@shared/components/Calendario';
import { ContextoTraerALaVista } from '@shared/components/Desplazable';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Rotulo } from '@shared/components/Rotulo';
import { Texto } from '@shared/components/Texto';
import { EL_PRIMER_DIA, esDia, mesDe } from '@shared/i18n/calendario';
import { diaDe } from '@shared/i18n/fechas';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';

const ANOS_POR_DELANTE = 19;

export interface PropsCampoFecha {
  /** Ya traducida por quien llama. */
  readonly etiqueta: string;
  /** `AAAA-MM-DD`, o vacío si no se ha elegido ninguno. */
  readonly valor: string;
  /** Vacío es que se ha quitado. */
  readonly alCambiar: (dia: string) => void;
  /** Lo que ya pasó no puede ser mañana, y lo que se propone no puede ser ayer. */
  readonly cuando: 'pasado' | 'porVenir';
  /** El primero que se puede elegir, cuando depende de otro: nada acaba antes de empezar. */
  readonly desde?: string;
  /** Siempre es de algún día: se cambia, y no se quita. */
  readonly obligatoria?: boolean;
  readonly opcional?: boolean;
}

/** Va directamente dentro de `Desplazable` o de un `Tramo`, que lo traen entero a la vista. */
export function CampoFecha({
  etiqueta,
  valor,
  alCambiar,
  cuando,
  desde,
  obligatoria = false,
  opcional = false,
}: PropsCampoFecha) {
  const { t } = useTranslation();
  const tema = useTema();
  const legible = useFechaLegible();
  const traerALaVista = useContext(ContextoTraerALaVista);
  const [abierto, setAbierto] = useState(false);
  const recienAbierto = useRef(false);

  const hoy = diaDe(new Date().toISOString());
  const primero = desde ?? (cuando === 'pasado' ? EL_PRIMER_DIA : hoy);
  const escrito = valor.length === 0 ? t('calendario.elegir') : legible(valor);

  const alternar = (): void => {
    Keyboard.dismiss();
    recienAbierto.current = !abierto;
    setAbierto(!abierto);
  };
  const elegir = (dia: string): void => {
    alCambiar(dia);
    setAbierto(false);
    // Lo que se acaba de tocar desaparece: sin esto no se sabría si ha valido.
    AccessibilityInfo.announceForAccessibility(
      dia.length === 0 ? t('calendario.quitada') : legible(dia),
    );
  };

  return (
    <View
      style={{ gap: tema.espaciado.sm - 2 }}
      onLayout={({ nativeEvent: { layout } }) => {
        // Solo al abrirlo: después se está eligiendo, y no se mueve bajo el dedo.
        if (!recienAbierto.current) return;
        recienAbierto.current = false;
        traerALaVista?.(layout);
      }}
    >
      <Rotulo texto={etiqueta} opcional={opcional} />
      <Pulsable
        onPress={alternar}
        accessibilityLabel={`${etiqueta}: ${escrito}`}
        accessibilityState={{ expanded: abierto }}
        estiloInterior={[styles.caja, cajaDeCampo(tema, abierto ? 'activo' : 'normal')]}
      >
        <Texto tono={valor.length === 0 ? 'tenue' : 'principal'} style={styles.escrito}>
          {escrito}
        </Texto>
        <Icono nombre="calendario" color={tema.colores.textoSecundario} tamano={20} />
      </Pulsable>
      {abierto ? (
        <View style={{ marginTop: tema.espaciado.xs }}>
          <Calendario
            elegidos={esDia(valor) ? [valor] : []}
            empezarEn={esDia(valor) ? valor : (desde ?? hoy)}
            hoy={hoy}
            desde={primero}
            hasta={cuando === 'pasado' ? hoy : `${mesDe(hoy).ano + ANOS_POR_DELANTE}-12-31`}
            alElegir={elegir}
          />
        </View>
      ) : null}
      {abierto && valor.length > 0 && !obligatoria ? (
        <Boton variante="texto" etiqueta={t('calendario.quitar')} onPress={() => elegir('')} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  caja: { flexDirection: 'row', alignItems: 'center' },
  escrito: { flex: 1 },
});

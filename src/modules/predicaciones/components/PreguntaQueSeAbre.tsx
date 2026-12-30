// Una pregunta del taller. Cerrada enseña lo que se contestó; al tocarla se abre para
// escribir.
//
// Dentro de un `GrupoFilas`. Sin contestar no lleva ninguna marca: todas se pueden saltar.
import { useContext, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { CampoTexto } from '@shared/components/CampoTexto';
import { ContextoTraerALaVista } from '@shared/components/Desplazable';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

/** Para acordarse de lo que se contestó. Entero se lee al abrirla. */
const RENGLONES = 3;

export interface PropsPreguntaQueSeAbre {
  /** Ya traducida por quien llama. */
  readonly pregunta: string;
  readonly texto: string;
  readonly abierta: boolean;
  readonly alAlternar: () => void;
  readonly alEscribir: (texto: string) => void;
  /** Al dejar el campo: ya se puede guardar. */
  readonly alTerminar: () => void;
}

export function PreguntaQueSeAbre({
  pregunta,
  texto,
  abierta,
  alAlternar,
  alEscribir,
  alTerminar,
}: PropsPreguntaQueSeAbre) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const traerALaVista = useContext(ContextoTraerALaVista);
  const recienAbierta = useRef(false);
  const contestada = texto.trim() !== '';
  return (
    <View
      onLayout={({ nativeEvent: { layout } }) => {
        if (!recienAbierta.current) return;
        recienAbierta.current = false;
        traerALaVista?.(layout);
      }}
    >
      <Pulsable
        onPress={() => {
          recienAbierta.current = !abierta;
          alAlternar();
        }}
        accessibilityLabel={contestada && !abierta ? `${pregunta} ${texto}` : pregunta}
        accessibilityState={{ expanded: abierta }}
        estiloInterior={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: espaciado.md,
          minHeight: AREA_TACTIL_MINIMA + espaciado.sm,
          paddingVertical: espaciado.sm + 2,
        }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Texto nivel="boton">{pregunta}</Texto>
          {contestada && !abierta ? (
            <Texto nivel="nota" tono="secundario" numberOfLines={RENGLONES}>
              {texto.trim()}
            </Texto>
          ) : null}
        </View>
        <Icono
          nombre={abierta ? 'plegar' : contestada ? 'desplegar' : 'anadir'}
          color={contestada || abierta ? colores.textoTenue : colores.acento}
          tamano={20}
        />
      </Pulsable>
      {abierta ? (
        <View style={{ paddingBottom: espaciado.md }}>
          <CampoTexto
            enLaHoja="detalle"
            etiqueta={pregunta}
            placeholder={t('predicaciones.estudio.escribe')}
            value={texto}
            onChangeText={alEscribir}
            onBlur={alTerminar}
            autoFocus={!contestada}
            multiline
            lineas={3}
            autoCapitalize="sentences"
          />
        </View>
      ) : null}
    </View>
  );
}

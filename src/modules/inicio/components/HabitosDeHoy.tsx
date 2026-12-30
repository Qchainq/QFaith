// Los hábitos de hoy, para marcarlos de un toque. Lo hecho se llena de oliva; lo que no,
// se queda como está: sin hacer no está mal.
import { useTranslation } from 'react-i18next';
import { ScrollView, useWindowDimensions, View } from 'react-native';

import type { Renglon } from '@modules/agenda/models/renglon';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { useHuecos } from '@shared/components/huecos';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Relleno } from '@shared/components/Relleno';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

const CABEN = 3;
/** Más estrecha, una palabra larga se partiría. */
const ANCHO_MINIMO = 104;

export interface PropsHabitosDeHoy {
  readonly habitos: readonly Renglon[];
  readonly alMarcar: (habito: Renglon) => void;
  readonly alVerTodos: () => void;
}

export function HabitosDeHoy({ habitos, alMarcar, alVerTodos }: PropsHabitosDeHoy) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { lateral } = useHuecos();
  const { width, fontScale } = useWindowDimensions();

  const hueco = espaciado.sm;
  const aLoJusto = (width - lateral * 2 - hueco * (CABEN - 1)) / CABEN;
  const ancho = Math.max(aLoJusto, ANCHO_MINIMO * fontScale);
  // Uno solo va en una línea: en una tarjeta, su nombre se quedaría perdido en medio del hueco.
  const enLinea = habitos.length === 1;
  // Pocos se reparten la línea. Si no caben, se deslizan.
  const seReparten = enLinea || (habitos.length <= CABEN && ancho === aLoJusto);
  const tarjetas = habitos.map((habito) => (
    <TarjetaDeHabito
      key={habito.id}
      titulo={habito.titulo}
      hecho={habito.hecho === true}
      ancho={seReparten ? null : ancho}
      enLinea={enLinea}
      alMarcar={() => alMarcar(habito)}
    />
  ));

  return (
    <Seccion
      titulo={t('inicio.habitosDeHoy')}
      accion={{ etiqueta: t('inicio.verTodos'), alPulsar: alVerTodos }}
    >
      {habitos.length === 0 ? (
        <GrupoFilas>
          <Fila
            icono="habitos"
            tinte="oliva"
            titulo={t('inicio.sinHabitos.titulo')}
            detalle={t('inicio.sinHabitos.detalle')}
            alPulsar={alVerTodos}
          />
        </GrupoFilas>
      ) : seReparten ? (
        <View style={{ flexDirection: 'row', gap: hueco }}>{tarjetas}</View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          // Hasta el borde de la pantalla: cortada por el margen, no parece que siga.
          style={{ marginHorizontal: -lateral, marginVertical: -espaciado.ml, flexGrow: 0 }}
          contentContainerStyle={{
            gap: hueco,
            paddingHorizontal: lateral,
            // La sombra de las tarjetas no se corta por abajo.
            paddingVertical: espaciado.ml,
          }}
        >
          {tarjetas}
        </ScrollView>
      )}
    </Seccion>
  );
}

function TarjetaDeHabito({
  titulo,
  hecho,
  ancho,
  enLinea,
  alMarcar,
}: {
  readonly titulo: string;
  readonly hecho: boolean;
  /** `null` si se reparte la línea con las demás. */
  readonly ancho: number | null;
  /** El círculo y el nombre uno al lado del otro, y no uno encima del otro. */
  readonly enLinea: boolean;
  readonly alMarcar: () => void;
}) {
  const { colores, espaciado, radios } = useTema();
  const sobre = colores.botones.oliva.texto;
  return (
    <Pulsable
      onPress={alMarcar}
      accessibilityRole="checkbox"
      accessibilityLabel={titulo}
      accessibilityState={{ checked: hecho }}
      estilo={ancho === null ? { flex: 1 } : { width: ancho }}
      estiloInterior={{
        flexGrow: 1,
        ...(enLinea
          ? { flexDirection: 'row', alignItems: 'center', gap: espaciado.sm + espaciado.xs }
          : { minHeight: 88, justifyContent: 'space-between', gap: 10 }),
        padding: enLinea ? espaciado.md : 13,
        borderRadius: radios.md + 2,
        backgroundColor: hecho ? colores.tonos.oliva.cabecera : colores.fondoElevado,
        boxShadow: hecho ? colores.botones.oliva.sombra : colores.sombraTarjeta,
      }}
    >
      {hecho ? <Relleno color="oliva" radio={radios.md + 2} /> : null}
      {hecho ? (
        <Icono nombre="hecho" color={sobre} tamano={20} />
      ) : (
        <View
          style={{
            width: 20,
            height: 20,
            borderRadius: radios.completo,
            borderWidth: 1.75,
            borderColor: colores.exito,
          }}
        />
      )}
      <Texto
        nivel="etiqueta"
        numberOfLines={3}
        style={{ ...(enLinea ? { flex: 1 } : {}), ...(hecho ? { color: sobre } : {}) }}
      >
        {titulo}
      </Texto>
    </Pulsable>
  );
}

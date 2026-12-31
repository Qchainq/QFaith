// Lo que hoy pide atención: lo próximo, lo que más importa y con quién se tiene algo. Pocas
// cosas: el día entero está en la agenda.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Renglones } from '@modules/agenda/components/RenglonDeAgenda';
import type { Renglon } from '@modules/agenda/models/renglon';
import { dePredicacion } from '@modules/agenda/use-cases/reunirDias';
import { PersonasEnInicio } from '@modules/personas/components/PersonasEnInicio';
import type { EnInicio } from '@modules/personas/use-cases/enInicio';
import type { Predicacion } from '@modules/predicaciones/models/predicacion';
import { Boton } from '@shared/components/Boton';
import { Emblema } from '@shared/components/Emblema';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Rotulo } from '@shared/components/Rotulo';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import { cuantoFalta, type LoDeHoy } from '../use-cases/loSiguiente';
import { LoQuePredicas } from './LoQuePredicas';

export interface PropsTuDia {
  readonly hoy: Omit<LoDeHoy, 'habitos'>;
  readonly personas: readonly EnInicio[];
  /** Lo que predica esta semana quien lidera. */
  readonly predica?: Predicacion | null;
  /** El día de hoy, `AAAA-MM-DD`. */
  readonly dia: string;
  readonly alAbrir: (renglon: Renglon) => void;
  readonly alMarcar: (renglon: Renglon) => void;
  readonly alAbrirPersona: (id: string) => void;
  readonly alVerAgenda: () => void;
}

/** Sin nada que atender no se dice: la agenda ya tiene su pestaña. */
export function TuDia({
  hoy: { siguiente, importan, lista, mas },
  personas,
  predica = null,
  dia,
  alAbrir,
  alMarcar,
  alAbrirPersona,
  alVerAgenda,
}: PropsTuDia) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const legible = useHoraLegible();
  const nadaDeHoy = siguiente === null && importan.length + lista.length + personas.length === 0;
  if (nadaDeHoy && predica === null) return null;

  return (
    <Seccion
      titulo={t('inicio.tuDia')}
      accion={{ etiqueta: t('inicio.verAgenda'), alPulsar: alVerAgenda }}
    >
      {siguiente === null ? null : (
        <LoProximo
          titulo={siguiente.renglon.titulo}
          detalle={[
            cuantoFalta(t, siguiente, legible),
            siguiente.renglon.lugar,
            siguiente.renglon.porTratar === undefined
              ? null
              : t('agenda.porTratar', { count: siguiente.renglon.porTratar }),
          ]
            .filter(Boolean)
            .join(' · ')}
          alPulsar={() => alAbrir(siguiente.renglon)}
        />
      )}
      {importan.length === 0 ? null : (
        <>
          <Rotulo texto={t('agenda.ver.importa.hoy')} />
          <Renglones
            renglones={importan}
            // Con hora de acabar ya se dice entera.
            cuando={({ hora, horaFin }) =>
              hora === null || horaFin !== null ? null : legible(hora)
            }
            alAbrir={alAbrir}
            alMarcar={alMarcar}
          />
        </>
      )}
      {lista.length === 0 ? null : (
        <Renglones renglones={lista} alAbrir={alAbrir} alMarcar={alMarcar} />
      )}
      {predica === null ? null : (
        <LoQuePredicas
          predicacion={predica}
          hoy={dia}
          alAbrir={() => alAbrir(dePredicacion(predica))}
        />
      )}
      {personas.length === 0 ? null : (
        <PersonasEnInicio quienes={personas} alAbrir={alAbrirPersona} />
      )}
      {mas === 0 ? null : (
        // El aire que trae el botón ya separa: con el de la sección sobraría.
        <View style={{ marginTop: -espaciado.sm, marginBottom: -espaciado.md }}>
          <Boton
            compacto
            variante="texto"
            etiqueta={t('inicio.yMas', { count: mas })}
            onPress={alVerAgenda}
          />
        </View>
      )}
    </Seccion>
  );
}

/** Lo primero que viene. Sin paisaje: el de Inicio es el del camino, que es lo principal. */
function LoProximo({
  titulo,
  detalle,
  alPulsar,
}: {
  readonly titulo: string;
  /** Cuándo es, y dónde. */
  readonly detalle: string;
  readonly alPulsar: () => void;
}) {
  const { colores, espaciado } = useTema();
  return (
    <Pulsable onPress={alPulsar} accessibilityLabel={`${titulo}. ${detalle}`}>
      <Superficie relleno="md">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.md }}>
          <Emblema icono="duracion" tinte="azul" tamano="mediano" />
          <View style={{ flex: 1, gap: 2 }}>
            <Texto nivel="etiqueta" tono="acento">
              {detalle}
            </Texto>
            <Texto nivel="subtitulo" serif>
              {titulo}
            </Texto>
          </View>
          <Icono nombre="seguir" color={colores.textoTenue} tamano={20} />
        </View>
      </Superficie>
    </Pulsable>
  );
}

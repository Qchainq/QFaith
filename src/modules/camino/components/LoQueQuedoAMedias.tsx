// Lo que se quedó a medio escribir, en una línea al pie del camino. Con varias cosas dice cuántas
// son, y se ven al tocarla: aquí lo importante es el camino.
import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Pendiente } from '@modules/borradores/models/borrador';
import { leerClaveDeReflexion } from '@modules/reflexion/models/clave';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsLoQueQuedoAMedias {
  /** Al menos una, y una de cada tipo. */
  readonly pendientes: readonly Pendiente[];
  readonly alSeguir: (pendiente: Pendiente) => void;
}

/** Una reflexión se guarda en el diario, pero se sigue donde se empezó. */
const queEs = (t: TFunction, { tipo, clave }: Pendiente): string =>
  tipo === 'journal_entries' && leerClaveDeReflexion(clave) !== null
    ? t('borradores.seguir.reflexion')
    : t(`borradores.seguir.${tipo}`);

export function LoQueQuedoAMedias({ pendientes, alSeguir }: PropsLoQueQuedoAMedias) {
  const { t } = useTranslation();
  const [abierto, setAbierto] = useState(false);
  const [unica, otra] = pendientes;
  if (unica === undefined) return null;
  if (otra === undefined) {
    return (
      <Linea
        texto={queEs(t, unica)}
        pista={t('borradores.pendiente')}
        alFinal="seguir"
        alPulsar={() => alSeguir(unica)}
      />
    );
  }
  return (
    <View>
      <Linea
        texto={t('camino.aMedias', { count: pendientes.length })}
        alFinal={abierto ? 'plegar' : 'desplegar'}
        abierto={abierto}
        alPulsar={() => setAbierto(!abierto)}
      />
      {abierto
        ? pendientes.map((pendiente) => (
            <Linea
              key={`${pendiente.tipo}/${pendiente.clave}`}
              texto={queEs(t, pendiente)}
              alFinal="seguir"
              sinDibujo
              alPulsar={() => alSeguir(pendiente)}
            />
          ))
        : null}
    </View>
  );
}

const DIBUJO = 17;

function Linea({
  texto,
  pista,
  alFinal,
  abierto,
  sinDibujo = false,
  alPulsar,
}: {
  readonly texto: string;
  readonly pista?: string;
  readonly alFinal: NombreIcono;
  readonly abierto?: boolean;
  readonly sinDibujo?: boolean;
  readonly alPulsar: () => void;
}) {
  const { colores, espaciado } = useTema();
  return (
    <Pulsable
      onPress={alPulsar}
      accessibilityLabel={texto}
      {...(pista === undefined ? {} : { accessibilityHint: pista })}
      {...(abierto === undefined ? {} : { accessibilityState: { expanded: abierto } })}
      estiloInterior={{
        minHeight: AREA_TACTIL_MINIMA,
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.sm + 2,
      }}
    >
      {sinDibujo ? (
        <View style={{ width: DIBUJO }} />
      ) : (
        <Icono nombre="editar" color={colores.textoSecundario} tamano={DIBUJO} />
      )}
      <Texto nivel="nota" tono="secundario" style={{ flex: 1 }}>
        {texto}
      </Texto>
      <Icono nombre={alFinal} color={colores.textoTenue} tamano={DIBUJO + 1} />
    </Pulsable>
  );
}

// Lo que queda por marcar hoy, en Inicio. Un toque y ya está; otro, y se quita.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { nombreDeMeta } from '@modules/metas/use-cases/frases';
import { CirculoDeCasilla } from '@shared/components/Casilla';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Rotulo } from '@shared/components/Rotulo';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import type { PorMarcar } from '../use-cases/porMarcarHoy';

export interface PropsLoPorMarcar {
  /** Lo que queda, y lo que se acaba de marcar aquí. Vacía si ya está todo lo de hoy. */
  readonly lista: readonly PorMarcar[];
  readonly alMarcar: (cual: PorMarcar) => void;
}

/** Con más, Inicio vuelve a ser una lista de pendientes. */
const CABEN = 2;
const CIRCULO = 26;

export function LoPorMarcar({ lista, alMarcar }: PropsLoPorMarcar) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const [enteras, setEnteras] = useState(false);
  if (lista.length === 0) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm }}>
        <Icono nombre="hecho" color={colores.exito} tamano={18} />
        <Texto nivel="nota" tono="secundario" style={{ flex: 1 }}>
          {t('semana.porMarcar.yaEsta')}
        </Texto>
      </View>
    );
  }
  // Decir que queda una ocupa lo mismo que enseñarla.
  const seVen = enteras || lista.length === CABEN + 1 ? lista : lista.slice(0, CABEN);
  const otras = lista.length - seVen.length;
  return (
    // Cada línea ya trae su aire.
    <View style={{ marginBottom: -espaciado.sm }}>
      <Rotulo texto={t('semana.porMarcar.titulo')} />
      {seVen.map((cual) => (
        <Linea key={cual.clave} cual={cual} alMarcar={() => alMarcar(cual)} />
      ))}
      {otras === 0 ? null : (
        <Pulsable
          onPress={() => setEnteras(true)}
          accessibilityLabel={t('semana.porMarcar.mas', { count: otras })}
          estiloInterior={{ minHeight: AREA_TACTIL_MINIMA, justifyContent: 'center' }}
        >
          <Texto nivel="etiqueta" tono="acento">
            {t('semana.porMarcar.mas', { count: otras })}
          </Texto>
        </Pulsable>
      )}
    </View>
  );
}

function Linea({ cual, alMarcar }: { readonly cual: PorMarcar; readonly alMarcar: () => void }) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const nombre =
    cual.de === 'habito'
      ? cual.habito.titulo
      : nombreDeMeta(t, { clase: cual.contada.meta.clase, titulo: cual.contada.nombre });
  return (
    <Pulsable
      onPress={alMarcar}
      accessibilityRole="checkbox"
      // El hábito y la meta pueden llamarse igual: de la meta se dice qué se apunta.
      accessibilityLabel={cual.de === 'habito' ? nombre : t('metas.hoySi', { nombre })}
      accessibilityState={{ checked: cual.hecho }}
      estiloInterior={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.sm + espaciado.xs,
        minHeight: AREA_TACTIL_MINIMA,
      }}
    >
      <CirculoDeCasilla marcado={cual.hecho} lado={CIRCULO} />
      <Texto nivel="texto" style={{ flex: 1 }}>
        {nombre}
      </Texto>
    </Pulsable>
  );
}

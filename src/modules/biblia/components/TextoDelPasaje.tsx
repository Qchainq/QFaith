// Lo que dice un pasaje, para leerlo donde se cita sin ir a la Biblia.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Cargando } from '@shared/components/Cargando';
import { Texto } from '@shared/components/Texto';
import type { Referencia } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import { useTextoDelPasaje } from '../hooks/useTextoDelPasaje';
import { atribucionDe, type Versiculo } from '../models/biblia';
import type { SubrayadoSituado } from '../models/guardado';
import { TextoVersiculo } from './TextoVersiculo';

const SIN_SUBRAYAR: readonly SubrayadoSituado[] = [];

export interface PropsTextoDelPasaje {
  readonly pasaje: Referencia;
  /** Cuánto se agranda la letra. */
  readonly letra?: number;
  readonly subrayados?: readonly SubrayadoSituado[];
  /** De un capítulo largo, cuántos versículos se ven sin pedir el resto. Sin decirlo, todos. */
  readonly comoMucho?: number;
  /** Se hace algo con cada versículo al tocarlo. */
  readonly tocar?: {
    /** Qué pasa, para el lector de pantalla. Ya traducido por quien llama. */
    readonly pista: string;
    readonly estaTocado: (versiculo: Versiculo) => boolean;
    readonly alTocar: (versiculo: Versiculo) => void;
  };
}

/** Por menos que esto no merece la pena un botón: se ven y ya está. */
const LOS_QUE_NO_SE_ESCONDEN = 3;

export function TextoDelPasaje({
  pasaje,
  letra = 1,
  subrayados = SIN_SUBRAYAR,
  comoMucho = Number.MAX_SAFE_INTEGER,
  tocar,
}: PropsTextoDelPasaje) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { versiculos, traduccion, buscando, sinTexto } = useTextoDelPasaje(pasaje);
  const [entero, setEntero] = useState(false);
  if (buscando) return <Cargando mensaje={t('biblia.pasaje.abriendo')} />;
  if (sinTexto !== null) {
    return (
      <View style={{ gap: espaciado.sm, alignItems: 'flex-start' }}>
        <Texto accessibilityLiveRegion="polite">{t(sinTexto.error)}</Texto>
        <Boton
          variante="texto"
          compacto
          etiqueta={t('comun.reintentar')}
          onPress={sinTexto.alReintentar}
        />
      </View>
    );
  }
  const seVen =
    entero || versiculos.length <= comoMucho + LOS_QUE_NO_SE_ESCONDEN
      ? versiculos
      : versiculos.slice(0, comoMucho);
  return (
    <View style={{ gap: espaciado.sm }}>
      {seVen.map((versiculo) => (
        <TextoVersiculo
          key={versiculo.numero}
          versiculo={versiculo}
          subrayados={subrayados}
          letra={letra}
          sinNumero={versiculos.length === 1}
          {...(tocar === undefined
            ? {}
            : {
                pista: tocar.pista,
                elegido: tocar.estaTocado(versiculo),
                alPulsar: () => tocar.alTocar(versiculo),
              })}
        />
      ))}
      {seVen.length === versiculos.length ? null : (
        <Boton
          variante="texto"
          compacto
          icono="desplegar"
          etiqueta={t('biblia.pasaje.entero', { count: versiculos.length })}
          onPress={() => setEntero(true)}
        />
      )}
      {traduccion === null ? null : (
        <Texto nivel="pie" tono="secundario">
          {atribucionDe(traduccion)}
        </Texto>
      )}
    </View>
  );
}

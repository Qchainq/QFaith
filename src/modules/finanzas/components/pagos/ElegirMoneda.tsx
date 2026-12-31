// En qué moneda está. Salen las que ya usa, y las demás se piden.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Ficha, Fichas } from '@shared/components/Ficha';
import { Rotulo } from '@shared/components/Rotulo';
import { MONEDAS, simboloDe, type Moneda } from '@shared/i18n/dinero';
import { useTema } from '@shared/theme/ProveedorTema';

import { useEnFinanzas } from '../../services/contextoFinanzas';

export interface PropsElegirMoneda {
  readonly valor: Moneda;
  readonly alElegir: (moneda: Moneda) => void;
}

export function ElegirMoneda({ valor, alElegir }: PropsElegirMoneda) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { monedas } = useEnFinanzas();
  const [todas, setTodas] = useState(false);
  const titulo = t('finanzas.pagos.escribir.moneda');
  const vistas = todas ? MONEDAS : [...new Set([...monedas, valor])];
  return (
    <View style={{ gap: espaciado.sm }}>
      <Rotulo texto={titulo} />
      <Fichas>
        {vistas.map((una) => (
          <Ficha
            key={una}
            etiqueta={`${una} · ${simboloDe(una)}`}
            // «COP» leído en voz alta no se lo dice a nadie.
            nombre={`${titulo}: ${t(`finanzas.monedas.${una}`)}`}
            elegida={una === valor}
            alPulsar={() => alElegir(una)}
          />
        ))}
        {todas ? null : (
          <Ficha
            suelta
            accion
            icono="mas"
            etiqueta={t('finanzas.pagos.escribir.otraMoneda')}
            alPulsar={() => setTodas(true)}
          />
        )}
      </Fichas>
    </View>
  );
}

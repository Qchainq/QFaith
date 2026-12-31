// Qué días, de los que quedan de la semana. De lo de todas las semanas, los siete.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Ficha, Fichas } from '@shared/components/Ficha';
import { Rotulo } from '@shared/components/Rotulo';
import { diaDeLaSemanaDe, escrituraDelCalendario } from '@shared/i18n/calendario';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsDiasParaElegir {
  /** Ya traducido por quien llama. */
  readonly titulo: string;
  readonly dias: readonly string[];
  readonly cadaSemana: boolean;
  /** De 1, lunes, a 7, domingo. */
  readonly elegidos: readonly number[];
  /** Ordenados. */
  readonly alElegir: (dias: number[]) => void;
}

const LOS_SIETE = [1, 2, 3, 4, 5, 6, 7];

export function DiasParaElegir({
  titulo,
  dias,
  cadaSemana,
  elegidos,
  alElegir,
}: PropsDiasParaElegir) {
  const { diaDeLaSemana } = escrituraDelCalendario(useTranslation().i18n.language);
  const { espaciado } = useTema();
  const quedan = dias.map(diaDeLaSemanaDe);
  return (
    <View style={{ gap: espaciado.sm }}>
      <Rotulo texto={titulo} />
      <Fichas>
        {(cadaSemana ? LOS_SIETE : quedan).map((dia) => {
          const elegido = elegidos.includes(dia);
          return (
            <Ficha
              key={dia}
              etiqueta={diaDeLaSemana(dia)}
              nombre={`${titulo}: ${diaDeLaSemana(dia)}`}
              elegida={elegido}
              alPulsar={() =>
                alElegir(
                  elegido ? elegidos.filter((otro) => otro !== dia) : [...elegidos, dia].sort(),
                )
              }
            />
          );
        })}
      </Fichas>
    </View>
  );
}

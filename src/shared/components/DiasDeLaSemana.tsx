// Qué días de la semana. Se eligen los que se quieran, y siempre queda alguno a la
// vista de cuáles son.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Ficha, Fichas } from '@shared/components/Ficha';
import { Rotulo } from '@shared/components/Rotulo';
import { Texto } from '@shared/components/Texto';
import { escrituraDelCalendario, inicioDeLaSemana } from '@shared/i18n/calendario';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsDiasDeLaSemana {
  /** Ya traducido por quien llama. */
  readonly titulo: string;
  readonly opcional?: boolean;
  readonly nota?: string | undefined;
  /** De 1, lunes, a 7, domingo (ISO 8601). */
  readonly elegidos: readonly number[];
  /** Ordenados. */
  readonly alElegir: (dias: number[]) => void;
}

export function DiasDeLaSemana({
  titulo,
  opcional = false,
  nota,
  elegidos,
  alElegir,
}: PropsDiasDeLaSemana) {
  const { language: idioma } = useTranslation().i18n;
  const tema = useTema();
  const dias = useMemo(() => {
    const { diaDeLaSemana } = escrituraDelCalendario(idioma);
    const empieza = inicioDeLaSemana(idioma);
    return Array.from({ length: 7 }, (_, i) => {
      const dia = (empieza + i) % 7 || 7;
      return { dia, nombre: diaDeLaSemana(dia) };
    });
  }, [idioma]);

  return (
    <View style={{ gap: tema.espaciado.sm }}>
      <Rotulo texto={titulo} opcional={opcional} />
      {nota === undefined ? null : (
        <Texto nivel="nota" tono="secundario">
          {nota}
        </Texto>
      )}
      <Fichas>
        {dias.map(({ dia, nombre }) => {
          const elegido = elegidos.includes(dia);
          return (
            <Ficha
              key={dia}
              etiqueta={nombre}
              nombre={`${titulo}: ${nombre}`}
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

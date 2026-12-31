// Lo que se recorre en un plan, semana a semana: qué se busca en cada una y sus días.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { diasDeLaSemana, type SemanaDelPlanGuiado } from '../../models/guia';
import { detalleDeLectura, nombreDeLectura } from '../../models/nombreDeLectura';
import type { DiaPlan } from '../../models/plan';

export interface PropsSemanaASemana {
  readonly semanas: readonly SemanaDelPlanGuiado[];
  readonly dias: readonly DiaPlan[];
}

/** Va dentro de un `Tramo`, o suelta en un `Desplazable`. */
export function SemanaASemana({ semanas, dias }: PropsSemanaASemana) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  // La primera, abierta: así se ve qué es un día sin tener que tocar nada.
  const [abierta, setAbierta] = useState<number | null>(1);
  return (
    <GrupoFilas>
      {semanas.map(({ titulo, objetivo }, i) => {
        const cual = i + 1;
        const { desde, hasta } = diasDeLaSemana(cual, dias.length);
        const nombre = t('planes.guiado.semana', { cual, titulo });
        return (
          <FilaDesplegable
            key={cual}
            icono="bandera"
            nombre={nombre}
            valor={semanas.length === 1 ? titulo : nombre}
            abierta={abierta === cual}
            alAlternar={() => setAbierta(abierta === cual ? null : cual)}
          >
            <View style={{ gap: espaciado.md }}>
              <Texto tono="secundario">{objetivo}</Texto>
              <DiasDeUnPlan dias={dias.slice(desde - 1, hasta)} />
            </View>
          </FilaDesplegable>
        );
      })}
    </GrupoFilas>
  );
}

/** Su número, cómo se llama y qué se lee. Todavía no se abren: se está viendo de qué va. */
export function DiasDeUnPlan({ dias }: { readonly dias: readonly DiaPlan[] }) {
  const { t, i18n } = useTranslation();
  const { colores, espaciado } = useTema();
  return (
    <View>
      {dias.map((dia, i) => {
        const nombre = nombreDeLectura(t, i18n.language, dia);
        const lectura = detalleDeLectura(t, i18n.language, dia);
        return (
          <View
            key={dia.numero}
            accessible
            accessibilityLabel={[
              t('planes.posicion.sinTotal', { dia: dia.numero }),
              nombre,
              lectura,
            ]
              .filter((parte) => parte !== '')
              .join(', ')}
            style={{
              flexDirection: 'row',
              alignItems: 'baseline',
              gap: espaciado.md,
              paddingVertical: espaciado.sm + 2,
              ...(i === 0 ? {} : { borderTopWidth: 1, borderTopColor: colores.separador }),
            }}
          >
            <Texto
              nivel="lectura"
              serif
              style={{ minWidth: 24, color: colores.tintes.oliva.color, fontWeight: '600' }}
            >
              {dia.numero}
            </Texto>
            <View style={{ flex: 1, gap: 2 }}>
              <Texto>{nombre}</Texto>
              {lectura === '' ? null : (
                <Texto nivel="nota" tono="secundario">
                  {lectura}
                </Texto>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

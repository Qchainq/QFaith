// La semana que se acaba de recorrer, con lo que se escribió y lo que se hizo. De un día que no se
// leyó no se dice nada: esto es para ver lo que hay (invariante 12).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { PunteoDorado } from '@shared/components/PunteoDorado';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { SemanaPorDentro } from '../../use-cases/loGuiado';

/** Lo que se lee de cada día sin que la semana se haga una página de letra. */
const RENGLONES = 4;

export interface PropsRepasoDeLaSemana {
  readonly semana: SemanaPorDentro;
  /** El del propio repaso, que todavía se está haciendo. */
  readonly sin: number;
}

export function RepasoDeLaSemana({ semana, sin }: PropsRepasoDeLaSemana) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const dias = semana.dias.filter(({ numero, leido }) => leido && numero !== sin);
  if (dias.length === 0) return null;
  return (
    <Seccion titulo={t('planes.guiado.repaso.titulo')}>
      <Superficie separacion="md">
        {dias.map(({ numero, titulo, escrito, accion, practica, ilegible }) => (
          <View key={numero} accessible style={{ gap: espaciado.xs }}>
            <Texto nivel="etiqueta" style={{ color: colores.tintes.oliva.color }}>
              {titulo}
            </Texto>
            {ilegible ? (
              <Texto nivel="nota" tono="secundario">
                {t('planes.ilegible')}
              </Texto>
            ) : escrito === '' ? null : (
              <PunteoDorado>
                <Texto numberOfLines={RENGLONES}>{escrito}</Texto>
              </PunteoDorado>
            )}
            {practica !== 'hecha' ? null : (
              <View style={{ flexDirection: 'row', gap: espaciado.sm }}>
                <Icono nombre="hecho" color={colores.tintes.oliva.color} tamano={18} />
                <Texto nivel="nota" tono="secundario" style={{ flex: 1 }}>
                  {accion}
                </Texto>
              </View>
            )}
          </View>
        ))}
      </Superficie>
    </Seccion>
  );
}

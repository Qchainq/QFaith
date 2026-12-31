// Lo aprendido estos días: la reflexión de la semana y las que se escribieron sobre un pasaje.
//
// Aquí sí se lee lo escrito. Esta pantalla se abre a propósito, y es de quien la abre.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { ReflexionDeLaSemana, ReflexionDePasaje } from '@modules/reflexion/models/reflexion';
import { Boton } from '@shared/components/Boton';
import { Pulsable } from '@shared/components/Pulsable';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { Texto } from '@shared/components/Texto';
import { fechaBreve } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

export interface PropsLoAprendido {
  /** `null` si aún no está, y `undefined` si no se sabe. */
  readonly deLaSemana: ReflexionDeLaSemana | null | undefined;
  /** Las de un pasaje, con lo último primero. */
  readonly dePasajes: readonly ReflexionDePasaje[];
  readonly hoy: string;
  readonly alReflexionar: () => void;
  /** En el diario, donde está guardada. */
  readonly alAbrirEntrada: (id: string) => void;
}

const SE_VEN = 2;

export function LoAprendido({
  deLaSemana,
  dePasajes,
  hoy,
  alReflexionar,
  alAbrirEntrada,
}: PropsLoAprendido) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const [todas, setTodas] = useState(false);
  const seVen = todas ? dePasajes : dePasajes.slice(0, SE_VEN);
  const otras = dePasajes.length - seVen.length;

  return (
    <Seccion titulo={t('semana.aprendido.titulo')}>
      {deLaSemana === null || deLaSemana === undefined ? (
        <Superficie separacion="xs">
          <Texto nivel="subtitulo" serif>
            {t('semana.reflexion.pregunta')}
          </Texto>
          <Texto nivel="nota" tono="secundario">
            {t('semana.reflexion.paraQue')}
          </Texto>
          <Boton
            compacto
            variante="secundario"
            color="azul"
            icono="editar"
            etiqueta={t('semana.reflexion.escribir')}
            onPress={alReflexionar}
            estilo={{ marginTop: espaciado.sm }}
          />
        </Superficie>
      ) : (
        <Superficie separacion="xs">
          <Pulsable
            onPress={() => alAbrirEntrada(deLaSemana.id)}
            accessibilityLabel={t('semana.reflexion.titulo')}
            accessibilityHint={deLaSemana.texto}
            estiloInterior={{ gap: espaciado.xs }}
          >
            <Texto nivel="etiqueta" tono="acento">
              {t('semana.reflexion.titulo')}
            </Texto>
            <Texto nivel="texto" serif numberOfLines={8}>
              {deLaSemana.texto}
            </Texto>
          </Pulsable>
          <View style={{ alignItems: 'flex-start', marginBottom: -espaciado.sm }}>
            <Boton
              compacto
              variante="texto"
              icono="editar"
              etiqueta={t('semana.reflexion.cambiar')}
              onPress={alReflexionar}
            />
          </View>
        </Superficie>
      )}
      {seVen.map(({ id, cita, texto, fecha }) => (
        <TarjetaPulsable
          key={id}
          etiqueta={t('semana.aprendido.sobre', { cita })}
          pista={texto}
          alPulsar={() => alAbrirEntrada(id)}
        >
          <Texto nivel="etiqueta" tono="acento">
            {t('semana.aprendido.sobre', { cita })}
          </Texto>
          <Texto nivel="texto" serif numberOfLines={4}>
            {texto}
          </Texto>
          <Texto nivel="pie" tono="secundario">
            {fechaBreve(fecha, i18n.language, hoy)}
          </Texto>
        </TarjetaPulsable>
      ))}
      {otras === 0 ? null : (
        <View style={{ marginVertical: -espaciado.sm }}>
          <Boton
            compacto
            variante="texto"
            etiqueta={t('semana.aprendido.mas', { count: otras })}
            onPress={() => setTodas(true)}
          />
        </View>
      )}
    </Seccion>
  );
}

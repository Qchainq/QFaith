// Buscar una iglesia por su código y pedir entrar.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { MAXIMO_NOMBRE } from '../models/iglesia';

export interface PropsUnirsePorCodigo {
  readonly codigo: string;
  readonly encontrada: { readonly id: string; readonly nombre: string } | null;
  readonly buscada: boolean;
  /** Con qué nombre se pide entrar. */
  readonly nombre: string;
  readonly trabajando: boolean;
  readonly alEscribirCodigo: (codigo: string) => void;
  readonly alEscribirNombre: (nombre: string) => void;
  readonly alBuscar: () => void;
  readonly alPedir: (iglesiaId: string) => void;
}

export function UnirsePorCodigo({
  codigo,
  encontrada,
  buscada,
  nombre,
  trabajando,
  alEscribirCodigo,
  alEscribirNombre,
  alBuscar,
  alPedir,
}: PropsUnirsePorCodigo) {
  const { t } = useTranslation();
  const tema = useTema();

  return (
    <Superficie separacion="md">
      <CampoTexto
        etiqueta={t('iglesia.campoCodigo')}
        value={codigo}
        onChangeText={alEscribirCodigo}
        autoCapitalize="none"
      />
      <Boton
        variante="secundario"
        icono="buscar"
        etiqueta={t('iglesia.buscar')}
        onPress={alBuscar}
        deshabilitado={codigo.trim().length === 0 || trabajando}
      />

      {encontrada !== null ? (
        <View style={{ gap: tema.espaciado.sm }}>
          <Texto nivel="subtitulo">{encontrada.nombre}</Texto>
          <CampoTexto
            etiqueta={t('iglesia.campoNombre')}
            ayuda={t('iglesia.ayudaNombre')}
            value={nombre}
            onChangeText={alEscribirNombre}
            autoCapitalize="words"
            maxLength={MAXIMO_NOMBRE}
          />
          <Boton
            etiqueta={t('iglesia.unirse')}
            onPress={() => alPedir(encontrada.id)}
            cargando={trabajando}
            deshabilitado={nombre.trim().length === 0}
          />
        </View>
      ) : buscada ? (
        <Texto nivel="nota" tono="secundario">
          {t('iglesia.noEncontrada')}
        </Texto>
      ) : null}
    </Superficie>
  );
}

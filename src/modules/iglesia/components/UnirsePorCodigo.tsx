// Buscar una iglesia por su código y pedir entrar.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Renglon } from '@shared/components/Renglon';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';

import { MAXIMO_NOMBRE } from '../models/iglesia';

export interface PropsUnirsePorCodigo {
  readonly codigo: string;
  readonly encontrada: {
    readonly id: string;
    readonly nombre: string;
    readonly ciudad: string | null;
    /** Ya se está en ella, o se ha pedido entrar. */
    readonly mia: boolean;
  } | null;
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
  const sinCodigo = codigo.trim().length === 0;

  return (
    <>
      <CampoTexto
        etiqueta={t('iglesia.campoCodigo')}
        placeholder={t('iglesia.ejemploCodigo')}
        value={codigo}
        onChangeText={alEscribirCodigo}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        onSubmitEditing={() => {
          if (!sinCodigo && !trabajando) alBuscar();
        }}
        {...(buscada && encontrada === null ? { error: t('iglesia.noEncontrada') } : {})}
      />
      {encontrada === null ? (
        <Boton
          etiqueta={t('iglesia.buscar')}
          onPress={alBuscar}
          cargando={trabajando}
          deshabilitado={sinCodigo}
        />
      ) : (
        <Superficie separacion="md">
          <Renglon
            icono="iglesia"
            tinte="arcilla"
            titulo={encontrada.nombre}
            {...(encontrada.ciudad === null ? {} : { detalle: encontrada.ciudad })}
          />
          {encontrada.mia ? (
            <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
              {t('iglesia.yaEstas')}
            </Texto>
          ) : (
            <>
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
            </>
          )}
        </Superficie>
      )}
    </>
  );
}

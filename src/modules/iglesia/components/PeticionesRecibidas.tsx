// Las oraciones que otras personas han compartido con esta.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Icono } from '@shared/components/Icono';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { diaDe, fechaBreve } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import type { Recibida, Recibidas } from '../models/compartir';
import { PersonaDeIglesia } from './PersonaDeIglesia';

export interface PropsPeticionesRecibidas extends Recibidas {
  /** Por cuáles se está orando. */
  readonly orando: readonly string[];
  readonly trabajando: boolean;
  readonly alOrar: (peticion: Recibida) => void;
  readonly alAbrirOpciones: (peticion: Recibida) => void;
}

export function PeticionesRecibidas({
  peticiones,
  ilegibles,
  hayMas,
  orando,
  trabajando,
  alOrar,
  alAbrirOpciones,
}: PropsPeticionesRecibidas) {
  const { t, i18n } = useTranslation();
  const { colores, espaciado } = useTema();
  const hoy = diaDe(new Date().toISOString());

  return (
    <>
      {peticiones.length === 0 && ilegibles === 0 ? (
        <CajaPunteada texto={t('compartir.recibidas.ninguna')} />
      ) : null}
      {peticiones.map((una) => {
        const { id, peticionId, titulo, detalle, de, recibidaEn } = una;
        const puesta = orando.includes(peticionId);
        return (
          <Superficie key={id} relleno="md" separacion="sm">
            <PersonaDeIglesia
              nombre={de}
              titulo={titulo}
              detalle={`${de ?? t('iglesia.sinNombre')} · ${fechaBreve(diaDe(recibidaEn), i18n.language, hoy)}`}
              fin={
                <Pulsable
                  onPress={() => alAbrirOpciones(una)}
                  accessibilityLabel={`${t('comun.masOpciones')}: ${titulo}`}
                  // El dibujo queda a ras del borde, y el dedo tiene su sitio.
                  estilo={{ marginRight: -espaciado.sm }}
                  estiloInterior={{
                    width: AREA_TACTIL_MINIMA,
                    height: AREA_TACTIL_MINIMA,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icono nombre="mas" color={colores.textoSecundario} tamano={20} />
                </Pulsable>
              }
            />
            {detalle === '' ? null : <Texto nivel="texto">{detalle}</Texto>}
            <Boton
              variante={puesta ? 'primario' : 'secundario'}
              icono={puesta ? 'oracionLleno' : 'oracion'}
              etiqueta={
                puesta
                  ? t('compartir.recibidas.orando')
                  : de === null
                    ? t('compartir.recibidas.orar')
                    : t('compartir.recibidas.orarPor', { nombre: de })
              }
              accessibilityHint={puesta ? t('compartir.recibidas.dejarDeOrar') : titulo}
              onPress={() => alOrar(una)}
              deshabilitado={trabajando}
              estilo={{ marginTop: espaciado.xs }}
            />
          </Superficie>
        );
      })}
      {hayMas ? (
        <Texto nivel="nota" tono="secundario">
          {t('compartir.recibidas.hayMas')}
        </Texto>
      ) : null}
      {ilegibles === 0 ? null : (
        <Texto nivel="nota" tono="secundario">
          {t('compartir.recibidas.ilegibles', { count: ilegibles })}
        </Texto>
      )}
      {peticiones.length === 0 ? null : (
        <NotaPrivada texto={t('compartir.recibidas.soloTuLoSabes')} />
      )}
    </>
  );
}

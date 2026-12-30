// En qué traducción se lee, y cuáles se tienen en el teléfono. Pantalla pura.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';

import { FilaDeTraduccion, type PropsFilaDeTraduccion } from '../components/FilaDeTraduccion';

export type UnaTraduccion = PropsFilaDeTraduccion & { readonly id: string };

export interface PropsPantallaTraducciones {
  readonly traducciones: readonly UnaTraduccion[];
  /** No se han podido traer las demás: solo están las del teléfono. */
  readonly faltan?: CargaFallida | null;
  /** Pedir una, o quitarla, no ha salido. Clave de i18n. */
  readonly fallo?: string | null;
  /** De quién es la que se está leyendo, como pide contarlo quien la publica. */
  readonly sobre?: {
    readonly nombre: string;
    readonly editor: string | null;
    readonly informacion: string | null;
  } | null;
  /** Abre la página de API.Bible. `null` si ninguna viene de allí. */
  readonly alAbrirApiBible?: (() => void) | null;
  readonly alVolver: () => void;
}

type Grupo = 'laQueLees' | 'enElTelefono' | 'paraDescargar' | 'conConexion';
const GRUPOS: readonly Grupo[] = ['laQueLees', 'enElTelefono', 'paraDescargar', 'conConexion'];

/** La que se lee, arriba: entre muchas habría que buscarla, y es de la que se parte. */
const grupoDe = ({ enUso, situacion }: UnaTraduccion): Grupo => {
  if (enUso) return 'laQueLees';
  if (situacion === null) return 'conConexion';
  return situacion.nombre === 'entera' ? 'enElTelefono' : 'paraDescargar';
};

export function PantallaTraducciones({
  traducciones,
  faltan = null,
  fallo = null,
  sobre = null,
  alAbrirApiBible = null,
  alVolver,
}: PropsPantallaTraducciones) {
  const { t } = useTranslation();
  return (
    <PantallaBase
      titulo={t('biblia.traducciones.titulo')}
      sinArco
      alVolver={alVolver}
      fallo={fallo}
    >
      <Desplazable separacion="lg">
        {GRUPOS.map((grupo) => {
          const suyas = traducciones.filter((una) => grupoDe(una) === grupo);
          if (suyas.length === 0) return null;
          return (
            <Seccion key={grupo} titulo={t(`biblia.traducciones.${grupo}`)}>
              <GrupoFilas>
                {suyas.map(({ id, ...una }) => (
                  // Ya entera es otra pregunta: la que estuviera abierta no vale.
                  <FilaDeTraduccion
                    key={`${id}:${una.situacion?.nombre === 'entera' ? 'entera' : 'sin ella'}`}
                    {...una}
                  />
                ))}
              </GrupoFilas>
            </Seccion>
          );
        })}
        <AvisoDeCarga carga={faltan} />
        <View style={{ alignItems: 'center' }}>
          <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center', maxWidth: 280 }}>
            {t('biblia.traducciones.seConserva')}
          </Texto>
        </View>
        {sobre === null || (sobre.editor ?? sobre.informacion) === null ? null : (
          <Seccion titulo={t('biblia.traducciones.sobre', { nombre: sobre.nombre })}>
            {[sobre.editor, sobre.informacion].map((texto) =>
              texto === null ? null : (
                <Texto key={texto} nivel="nota" tono="secundario">
                  {texto}
                </Texto>
              ),
            )}
          </Seccion>
        )}
        {alAbrirApiBible === null ? null : (
          <GrupoFilas>
            <Fila
              icono="nube"
              titulo={t('biblia.traducciones.apiBible')}
              detalle={t('biblia.traducciones.apiBibleNota')}
              alPulsar={alAbrirApiBible}
            />
          </GrupoFilas>
        )}
      </Desplazable>
    </PantallaBase>
  );
}

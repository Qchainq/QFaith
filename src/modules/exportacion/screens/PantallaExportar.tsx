// Llevarte lo tuyo. Pantalla pura.
//
// Tres cosas de esta pantalla son decisiones:
//
//   · **El aviso va antes de generar el archivo, no después.** Quien pulsa ya
//     sabe que va a tener toda su vida espiritual junta y legible en un
//     archivo. Avisar después sería avisar tarde.
//
//   · **Se dice que lo hace el teléfono y que nadie más puede hacerlo.** No es
//     una nota técnica: es la explicación de por qué esta pantalla existe aquí
//     y no en un panel de soporte.
//
//   · **Si algo no se puede abrir, se dice.** Entregar una copia incompleta
//     sin mencionarlo sería lo peor que puede hacer esta pantalla, porque
//     quien la usa antes de borrar su cuenta no tiene forma de comprobarlo.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';

import { LoQueTeLlevas } from '../components/LoQueTeLlevas';
import type { Exportacion } from '../models/exportacion';
import { agrupar, type LoQueVa } from '../models/loQueTeLlevas';

export interface PropsPantallaExportar {
  /** Lo que hay, sin haberlo abierto. `undefined` mientras no se sepa. */
  readonly loQueHay?: readonly LoQueVa[] | undefined;
  readonly exportacion: Exportacion | null;
  /** No se pudo preguntar al servidor si falta algo de otro dispositivo. */
  readonly sinComprobar?: boolean;
  readonly generando?: boolean;
  /** Clave de i18n de por qué no se ha podido preparar. */
  readonly falloAlGenerar?: string | null;
  readonly guardando?: boolean;
  readonly guardada?: boolean;
  /** Fotos y archivos que no se han podido traer. */
  readonly archivosSinIncluir?: number;
  readonly falloAlGuardar?: boolean;
  /** El sistema no deja elegir la carpeta de descargas, y conviene saberlo antes. */
  readonly sinDescargas?: boolean;
  readonly alGenerar: () => void;
  readonly alGuardar: () => void;
  readonly alVolver: () => void;
}

export function PantallaExportar({
  loQueHay,
  exportacion,
  sinComprobar = false,
  generando = false,
  falloAlGenerar = null,
  guardando = false,
  guardada = false,
  archivosSinIncluir = 0,
  falloAlGuardar = false,
  sinDescargas = false,
  alGenerar,
  alGuardar,
  alVolver,
}: PropsPantallaExportar) {
  const { t } = useTranslation();

  // Una vez preparada, lo que lleva de verdad: lo que no se pudo abrir no va.
  const lista = exportacion === null ? loQueHay : agrupar(exportacion.resumen);
  const sinNada = lista?.length === 0 && (exportacion?.ilegiblesEnTotal ?? 0) === 0;

  return (
    <PantallaBase titulo={t('exportacion.titulo')} alVolver={alVolver}>
      <Desplazable separacion="md">
        {sinNada ? (
          <EstadoVacio loTuyo icono="exportar" tinte="oliva" mensaje={t('exportacion.vacia')} />
        ) : (
          <>
            {/* En el mismo sitio, para que lo que viene debajo no se mueva al terminar. */}
            {exportacion === null ? (
              <Texto>{t('exportacion.explicacion')}</Texto>
            ) : (
              <Aviso clase="hecho" texto={t('exportacion.listo')} />
            )}

            {lista === undefined || lista.length === 0 ? null : <LoQueTeLlevas lista={lista} />}

            {exportacion !== null && exportacion.ilegiblesEnTotal > 0 && (
              <Aviso
                clase="error"
                texto={t('exportacion.incompleta', { count: exportacion.ilegiblesEnTotal })}
              />
            )}
            {exportacion !== null && sinComprobar && (
              <Aviso icono="sinConexion" texto={t('exportacion.sinComprobar')} />
            )}

            {/* Antes de generarlo, no después. */}
            <Aviso
              tinte="dorado"
              icono="sinCifrar"
              titulo={t('exportacion.aviso.titulo')}
              texto={t('exportacion.aviso.texto')}
            />

            {exportacion === null ? (
              <>
                <Boton
                  etiqueta={generando ? t('exportacion.generando') : t('exportacion.generar')}
                  onPress={alGenerar}
                  deshabilitado={generando}
                />
                {falloAlGenerar !== null && <Aviso clase="error" texto={t(falloAlGenerar)} />}
              </>
            ) : (
              <>
                <Boton
                  etiqueta={guardando ? t('exportacion.guardando') : t('exportacion.guardar')}
                  onPress={alGuardar}
                  deshabilitado={guardando}
                />
                {/* Junto al botón y no arriba, que ya no se ve: quien acaba de pulsar no sabría
                    si ha servido de algo. */}
                {guardada && (
                  <Tramo seTrae>
                    <Aviso clase="hecho" texto={t('exportacion.guardada')} />
                  </Tramo>
                )}
                {sinDescargas && !guardada && (
                  <Texto nivel="pie" tono="secundario">
                    {t('exportacion.sinDescargas')}
                  </Texto>
                )}
                {archivosSinIncluir > 0 && (
                  <Aviso
                    clase="error"
                    texto={t('exportacion.sinIncluir', { count: archivosSinIncluir })}
                  />
                )}
                {falloAlGuardar && (
                  <Tramo seTrae>
                    <Aviso clase="error" texto={t('exportacion.errorGuardar')} />
                  </Tramo>
                )}
                <Boton
                  variante="texto"
                  etiqueta={t('exportacion.generarDeNuevo')}
                  onPress={alGenerar}
                  deshabilitado={guardando}
                />
              </>
            )}
          </>
        )}
      </Desplazable>
    </PantallaBase>
  );
}

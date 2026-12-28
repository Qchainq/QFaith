// Llevarte tu contenido. Pantalla pura.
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
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Exportacion } from '../models/exportacion';

export interface PropsPantallaExportar {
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
  const tema = useTema();

  const total =
    exportacion === null
      ? 0
      : Object.values(exportacion.resumen).reduce((suma, cuantos) => suma + cuantos, 0);

  return (
    <PantallaBase
      titulo={t('exportacion.titulo')}
      descripcion={t('exportacion.explicacion')}
      alVolver={alVolver}
    >
      <Desplazable separacion="ml">
        {/* Antes de generarlo, no después. */}
        <Aviso icono="privacidad" texto={t('exportacion.aviso')} />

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
            <Aviso clase="hecho" texto={t('exportacion.listo')} />

            {exportacion.ilegiblesEnTotal > 0 && (
              <Aviso
                clase="error"
                texto={t('exportacion.incompleta', { count: exportacion.ilegiblesEnTotal })}
              />
            )}

            {sinComprobar && <Aviso icono="sinConexion" texto={t('exportacion.sinComprobar')} />}

            <Seccion titulo={t('exportacion.resumen')}>
              {total === 0 ? (
                <Texto nivel="pie" tono="secundario">
                  {t('exportacion.vacia')}
                </Texto>
              ) : (
                <Superficie separacion="sm">
                  {/* Solo los módulos con algo dentro: una lista de dieciocho
                    ceros no informa, agobia. */}
                  {Object.entries(exportacion.resumen)
                    .filter(([, cuantos]) => cuantos > 0)
                    .map(([tipo, cuantos]) => (
                      <View
                        key={tipo}
                        accessible
                        accessibilityLabel={`${t(`exportacion.modulos.${tipo}`)}: ${cuantos}`}
                        style={{ flexDirection: 'row', gap: tema.espaciado.md }}
                      >
                        <Texto nivel="texto" tono="secundario" style={{ flex: 1 }}>
                          {t(`exportacion.modulos.${tipo}`)}
                        </Texto>
                        <Texto nivel="texto">{cuantos}</Texto>
                      </View>
                    ))}
                </Superficie>
              )}
            </Seccion>

            {/* Sin nada dentro no hay nada que guardar. */}
            {total > 0 && (
              <>
                <Boton
                  etiqueta={guardando ? t('exportacion.guardando') : t('exportacion.guardar')}
                  onPress={alGuardar}
                  deshabilitado={guardando}
                />
                {sinDescargas && !guardada && (
                  <Texto nivel="pie" tono="secundario">
                    {t('exportacion.sinDescargas')}
                  </Texto>
                )}
                {guardada && <Aviso clase="hecho" texto={t('exportacion.guardada')} />}
                {archivosSinIncluir > 0 && (
                  <Aviso
                    clase="error"
                    texto={t('exportacion.sinIncluir', { count: archivosSinIncluir })}
                  />
                )}
                {falloAlGuardar && <Aviso clase="error" texto={t('exportacion.errorGuardar')} />}
              </>
            )}

            <Boton
              variante="texto"
              etiqueta={t('exportacion.generarDeNuevo')}
              onPress={alGenerar}
              deshabilitado={guardando}
            />
          </>
        )}
      </Desplazable>
    </PantallaBase>
  );
}

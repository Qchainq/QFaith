// Un camino que terminó, para releerlo: sus palabras, lo que se aceptó y lo que se fue contando.
// Pantalla pura.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { fechaLegible } from '@shared/i18n/fechas';

import { FilaDeAvance } from '../../components/miProceso/FilaDeAvance';
import type { ContenidoMio } from '../../models/registros';
import { misAvances } from '../../use-cases/participar';

export interface PropsPantallaRecuerdo {
  readonly quien: string;
  readonly mio: ContenidoMio;
  readonly hoy: string;
  /** Hasta cuándo sigue viendo lo que se le contó, o `null` si ya no lo ve. */
  readonly loVeHasta: string | null;
  readonly trabajando: boolean;
  /** Clave de i18n de lo último que no salió. */
  readonly fallo: string | null;
  readonly alRetirar: () => void;
  readonly alDecidir: () => void;
  /** Solo cuando ya no queda nada entre los dos. */
  readonly alBorrar?: (() => void) | undefined;
  readonly alVolver: () => void;
}

export function PantallaRecuerdo({
  quien,
  mio,
  hoy,
  loVeHasta,
  trabajando,
  fallo,
  alRetirar,
  alDecidir,
  alBorrar,
  alVolver,
}: PropsPantallaRecuerdo) {
  const { t, i18n } = useTranslation();
  const { desde, fin, acepte } = mio;
  const legible = (dia: string): string => fechaLegible(dia, i18n.language);
  const avances = misAvances(mio.avances);
  const palabras = fin?.palabras ?? '';
  return (
    <PantallaBase
      titulo={quien}
      descripcion={
        fin === null
          ? t('miProceso.fin.titulo')
          : desde === fin.dia
            ? legible(desde)
            : t('miProceso.fin.entre', { desde: legible(desde), hasta: legible(fin.dia) })
      }
      alVolver={alVolver}
      fallo={fallo}
    >
      <Desplazable separacion="lg">
        {loVeHasta === null ? null : (
          <Aviso texto={t('miProceso.fin.todaviaVe', { quien, dia: legible(loVeHasta) })}>
            <Boton
              variante="secundario"
              compacto
              etiqueta={t('miProceso.fin.retirar')}
              deshabilitado={trabajando}
              onPress={alRetirar}
            />
          </Aviso>
        )}
        {palabras === '' ? null : (
          <Superficie tinte="arcilla">
            <View accessible style={{ gap: 4 }}>
              <Texto nivel="nota">{t('miProceso.fin.palabras')}</Texto>
              <Texto serif>{palabras}</Texto>
            </View>
          </Superficie>
        )}
        {acepte.length === 0 ? null : (
          <Seccion titulo={t('miProceso.fin.acepte')}>
            <GrupoFilas>
              {acepte.map(({ id, texto, dia }) => (
                <Fila key={id} titulo={texto} detalle={legible(dia)} />
              ))}
            </GrupoFilas>
          </Seccion>
        )}
        {avances.length === 0 ? null : (
          <Seccion titulo={t('miProceso.fin.avances')}>
            <GrupoFilas>
              {avances.map((avance) => (
                <FilaDeAvance
                  key={avance.id}
                  avance={avance}
                  quien={quien}
                  yaNoVe={loVeHasta === null}
                  enPausa={mio.enPausa}
                  hoy={hoy}
                />
              ))}
            </GrupoFilas>
          </Seccion>
        )}
        {acepte.length + avances.length === 0 && palabras === '' ? (
          <CajaPunteada texto={t('miProceso.fin.vacio')} />
        ) : null}
        {loVeHasta === null ? <NotaPrivada texto={t('miProceso.fin.tuyo')} /> : null}
        <GrupoFilas>
          <Fila
            icono="aviso"
            tinte="arcilla"
            titulo={t('miProceso.fin.decidir')}
            detalle={t('miProceso.decides.detalle')}
            alPulsar={alDecidir}
          />
        </GrupoFilas>
        {alBorrar === undefined ? null : (
          <BotonConPregunta
            etiqueta={t('miProceso.fin.borrar')}
            pregunta={t('miProceso.fin.borrarPregunta')}
            confirmar={t('miProceso.fin.borrarSi')}
            deshabilitado={trabajando}
            alConfirmar={alBorrar}
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}

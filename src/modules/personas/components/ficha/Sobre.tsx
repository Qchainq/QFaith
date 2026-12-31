// Lo de la persona que no cambia de un día para otro, y cómo se le quiere acompañar.
import { useTranslation } from 'react-i18next';

import type { VistaDeAcompanar } from '@modules/acompanamiento/models/vistas';
import type { ComoParticipa } from '@modules/acompanamiento/use-cases/participar';
import { pideAtencion, type LoDeUnaPersona } from '@modules/acompanamiento/use-cases/reunir';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { fechaLegible } from '@shared/i18n/fechas';
import { cumpleLegible } from '@shared/services/contenido/enPalabras';

import type { Persona } from '../../models/persona';

export interface PropsSobre {
  readonly persona: Persona;
  readonly lo: LoDeUnaPersona;
  readonly participa: ComoParticipa;
  readonly hoy: string;
  readonly alAbrir: (vista: VistaDeAcompanar) => void;
  readonly alQuitar: () => void;
  /** Termina también lo que comparten, para los dos. */
  readonly alTerminarYQuitar: () => void;
}

export function Sobre({
  persona: { nombre, notas, cumple, avisoDeCumple, cadaCuanto },
  lo: { proceso, terminados, avances, notas: protegidas, atencion },
  participa,
  hoy,
  alAbrir,
  alQuitar,
  alTerminarYQuitar,
}: PropsSobre) {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  const conCamino = proceso !== null || terminados.length + avances.length + protegidas.length > 0;
  const acabados = terminados.filter(({ cierre }) => cierre !== null);
  return (
    <>
      {notas === '' ? null : (
        <Seccion titulo={t('personas.ficha.notas')}>
          <Superficie>
            <Texto selectable>{notas}</Texto>
          </Superficie>
        </Seccion>
      )}
      {cumple === null && cadaCuanto === null ? null : (
        <GrupoFilas>
          {cumple === null ? null : (
            <Fila
              icono="servicio"
              tinte="oliva"
              titulo={t('personas.ficha.cumple', { dia: cumpleLegible(cumple, idioma) })}
              {...(avisoDeCumple ? { detalle: t('personas.ficha.conAviso') } : {})}
            />
          )}
          {cadaCuanto === null ? null : (
            <Fila
              icono="repetir"
              tinte="arcilla"
              titulo={t(`personas.ficha.verle.${cadaCuanto}`)}
            />
          )}
        </GrupoFilas>
      )}

      <Seccion titulo={t('personas.ficha.sobre.acompanar')}>
        <GrupoFilas>
          <Fila
            icono="iglesia"
            tinte="arcilla"
            titulo={t('personas.ficha.sobre.participar')}
            detalle={t(
              `personas.ficha.sobre.participarComo.${
                participa.que === 'participa' && participa.nada ? 'sinNada' : participa.que
              }`,
            )}
            alPulsar={() => alAbrir({ que: 'participar' })}
          />
          <Fila
            icono="luz"
            tinte="dorado"
            titulo={t('personas.ficha.sobre.atencion')}
            detalle={t(
              pideAtencion(atencion, hoy)
                ? 'personas.ficha.sobre.atencionSi'
                : 'personas.ficha.sobre.atencionNo',
            )}
            alPulsar={() => alAbrir({ que: 'atencion' })}
          />
          <Fila
            icono="privacidad"
            tinte="marino"
            titulo={t('personas.ficha.sobre.notas')}
            detalle={t('personas.ficha.sobre.notasDetalle')}
            alPulsar={() => alAbrir({ que: 'notas' })}
          />
          <Fila
            icono="ayuda"
            tinte="oliva"
            titulo={t('acompanamiento.guia.titulo')}
            detalle={t('personas.ficha.sobre.guiaDetalle')}
            alPulsar={() => alAbrir({ que: 'guia' })}
          />
          {proceso === null ? null : (
            <Fila
              icono="ocaso"
              tinte="neutro"
              titulo={t('personas.ficha.sobre.terminar')}
              detalle={t('personas.ficha.sobre.terminarDetalle')}
              alPulsar={() => alAbrir({ que: 'cierre' })}
            />
          )}
        </GrupoFilas>
      </Seccion>

      {acabados.length === 0 ? null : (
        <Seccion titulo={t('personas.ficha.sobre.terminados')}>
          <GrupoFilas>
            {acabados.map(({ id, inicio, cierre }) => (
              <Fila
                key={id}
                icono="historial"
                tinte="arcilla"
                titulo={
                  cierre === null || cierre.dia === inicio
                    ? t('personas.ficha.sobre.unDia', { dia: fechaLegible(inicio, idioma) })
                    : t('personas.ficha.sobre.delAl', {
                        desde: fechaLegible(inicio, idioma),
                        hasta: fechaLegible(cierre.dia, idioma),
                      })
                }
                alPulsar={() => alAbrir({ que: 'terminado', id })}
              />
            ))}
          </GrupoFilas>
        </Seccion>
      )}

      {participa.que === 'participa' ? (
        <BotonConPregunta
          etiqueta={t('personas.ficha.quitar')}
          pregunta={t('personas.ficha.quitarSiParticipa', { nombre })}
          confirmar={t('personas.ficha.quitarYTerminar')}
          alConfirmar={alTerminarYQuitar}
          oTambien={{ etiqueta: t('personas.ficha.quitarSolo'), alPulsar: alQuitar }}
        />
      ) : (
        <BotonConPregunta
          etiqueta={t('personas.ficha.quitar')}
          pregunta={t(
            conCamino ? 'personas.ficha.quitarConCamino' : 'personas.ficha.quitarPregunta',
          )}
          confirmar={t('personas.ficha.quitarConfirmar')}
          alConfirmar={alQuitar}
        />
      )}
    </>
  );
}

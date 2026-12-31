// Las notas protegidas de alguien. De cada una se dice el día y si toca repasarla, y nada más: lo
// que dice se abre al tocarla.
import { useTranslation } from 'react-i18next';

import { usePendientes } from '@modules/borradores/hooks/useBorradores';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { diaEnFrase } from '@shared/i18n/fechas';
import { usePuedeIdentificarse } from '@shared/services/seguridad/usePuedeIdentificarse';

import { PuertaDeNotas } from '../../components/PuertaDeNotas';
import type { Nota } from '../../models/registros';
import { aMediasDe, tocaRepasar } from '../../use-cases/cuidar';
import type { PropsVista } from '../vista';
import { ConLoSuyo } from './ConSuProceso';

export function VistaNotas(props: PropsVista) {
  const { t } = useTranslation();
  return (
    <PuertaDeNotas personaId={props.persona.id} alVolver={props.alVolver}>
      <ConLoSuyo {...props} titulo={t('acompanamiento.notas.titulo')}>
        {({ notas }) => <LasNotas {...props} notas={notas} />}
      </ConLoSuyo>
    </PuertaDeNotas>
  );
}

function LasNotas({
  persona,
  hoy,
  notas,
  alAbrir,
  alVolver,
}: PropsVista & { readonly notas: readonly Nota[] }) {
  const { t, i18n } = useTranslation();
  const puedeIdentificarse = usePuedeIdentificarse();
  const { data: pendientes = [] } = usePendientes();
  const { nueva, deCuales } = aMediasDe(pendientes, persona.id);
  const escribir = (
    <Boton
      icono="anadir"
      etiqueta={t('acompanamiento.notas.nueva')}
      onPress={() => alAbrir({ que: 'nota', id: null })}
    />
  );
  const comoSeLlama = (dia: string): string => {
    const { cual, ...partes } = diaEnFrase(dia, i18n.language, hoy);
    // De mañana no hay ninguna: no se puede elegir.
    return cual === 'hoy' || cual === 'ayer'
      ? t(`acompanamiento.notas.fila.${cual}`)
      : t('acompanamiento.notas.fila.otro', { dia, ...partes });
  };
  const sinNada = notas.length === 0 && !nueva;
  return (
    <PantallaBase
      titulo={t('acompanamiento.notas.titulo')}
      descripcion={t('acompanamiento.notas.descripcion', { nombre: persona.nombre })}
      conCandado
      alVolver={alVolver}
    >
      <Desplazable separacion="lg">
        {puedeIdentificarse ? null : <Aviso texto={t('acompanamiento.notas.sinBloqueo')} />}
        {sinNada ? (
          <EstadoVacio
            icono="privacidad"
            tinte="arcilla"
            titulo={t('acompanamiento.notas.vacio.titulo')}
            mensaje={t('acompanamiento.notas.vacio.texto')}
          >
            {escribir}
          </EstadoVacio>
        ) : (
          <GrupoFilas>
            {nueva ? (
              <Fila
                icono="editar"
                tinte="arcilla"
                titulo={t('acompanamiento.notas.aMedias')}
                detalle={t('acompanamiento.notas.aMediasDetalle')}
                alPulsar={() => alAbrir({ que: 'nota', id: null })}
              />
            ) : null}
            {notas.map((nota) => {
              const detalle = deCuales.has(nota.id)
                ? t('acompanamiento.notas.aMediasDetalle')
                : tocaRepasar(nota, hoy)
                  ? t('acompanamiento.notas.tocaRepasar')
                  : undefined;
              return (
                <Fila
                  key={nota.id}
                  icono="privacidad"
                  tinte="arcilla"
                  titulo={comoSeLlama(nota.dia)}
                  {...(detalle === undefined ? {} : { detalle })}
                  alPulsar={() => alAbrir({ que: 'nota', id: nota.id })}
                />
              );
            })}
          </GrupoFilas>
        )}
        {sinNada || nueva ? null : escribir}
        <NotaPrivada texto={t('acompanamiento.notas.dondeNo')} />
      </Desplazable>
    </PantallaBase>
  );
}

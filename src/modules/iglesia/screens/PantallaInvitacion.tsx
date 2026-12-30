// La iglesia recién creada: su código en grande, y por dónde seguir. Pantalla pura.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { ALTO_DE_TEMPLO, Templo } from '@shared/components/dibujos/Templo';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';

import { CodigoDeIglesia } from '../components/CodigoDeIglesia';
import { LIBRE_JUNTO_AL_TEMPLO } from './medidas';

/** Lo que se puede hacer a continuación, además de invitar. */
export type SiguientePaso = 'grupo' | 'evento';

export interface PropsPantallaInvitacion {
  readonly nombre: string;
  readonly codigo: string;
  readonly alSeguir: (paso: SiguientePaso) => void;
  readonly alCerrar: () => void;
}

export function PantallaInvitacion({
  nombre,
  codigo,
  alSeguir,
  alCerrar,
}: PropsPantallaInvitacion) {
  const { t } = useTranslation();
  return (
    <PantallaBase
      titulo={nombre}
      descripcion={t('iglesia.invitar.yaEsta')}
      dibujo={{ alto: ALTO_DE_TEMPLO, pintado: <Templo />, libre: LIBRE_JUNTO_AL_TEMPLO }}
      alVolver={alCerrar}
      seCierra
    >
      <Desplazable>
        <Seccion titulo={t('iglesia.invitar.titulo')}>
          <Texto nivel="nota" tono="secundario">
            {t('iglesia.invitar.texto')}
          </Texto>
          <CodigoDeIglesia nombre={nombre} codigo={codigo} />
        </Seccion>
        <Seccion titulo={t('iglesia.invitar.despues')}>
          <GrupoFilas>
            <Fila
              icono="reunion"
              tinte="arcilla"
              titulo={t('iglesia.invitar.grupo')}
              detalle={t('iglesia.invitar.grupoTexto')}
              alPulsar={() => alSeguir('grupo')}
            />
            <Fila
              icono="calendario"
              tinte="dorado"
              titulo={t('iglesia.invitar.evento')}
              detalle={t('iglesia.invitar.eventoTexto')}
              alPulsar={() => alSeguir('evento')}
            />
          </GrupoFilas>
        </Seccion>
        <Boton variante="texto" etiqueta={t('iglesia.invitar.ir')} onPress={alCerrar} />
      </Desplazable>
    </PantallaBase>
  );
}

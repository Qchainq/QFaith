// Preguntas frecuentes y cómo escribirnos. Pantalla pura.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { configuracion } from '@shared/constants/configuracion';
import { useIntento } from '@shared/errores/fallos';

import { SeccionLegal } from '../components/DocumentosLegales';
import { HojaHablarAhora, TarjetaHablarAhora } from '../components/HablarAhora';
import { Pregunta } from '../components/Pregunta';
import { MOTIVOS, temasDeAyuda, type Aplicacion, type Motivo } from '../models/ayuda';

const ICONO_DE: Readonly<Record<Motivo, NombreIcono>> = {
  pregunta: 'correo',
  error: 'aviso',
  idea: 'idea',
};

export interface PropsPantallaAyuda {
  /** A dónde se escribe. `null` si todavía no hay nadie al otro lado. */
  readonly correo: string | null;
  readonly aplicacion: Aplicacion;
  /** Se sabe que se puede entrar con Google o con Apple. */
  readonly conPuertas: boolean;
  /** Falla si el teléfono no tiene con qué abrir un correo. */
  readonly alEscribir: (motivo: Motivo) => Promise<void>;
  readonly alCopiarCorreo: () => Promise<void>;
  /** Inyectable para las pruebas. */
  readonly alEscribirAAlguien?: (texto: string) => Promise<void>;
  readonly alVolver: () => void;
}

export function PantallaAyuda({
  correo,
  aplicacion,
  conPuertas,
  alEscribir,
  alCopiarCorreo,
  alEscribirAAlguien,
  alVolver,
}: PropsPantallaAyuda) {
  const { t } = useTranslation();
  const [hablando, setHablando] = useState(false);

  return (
    <PantallaBase
      titulo={t('ayuda.titulo')}
      alVolver={alVolver}
      sinArco
      sinPestanas={hablando}
      pie={
        hablando ? (
          <HojaHablarAhora
            alCerrar={() => setHablando(false)}
            {...(alEscribirAAlguien === undefined ? {} : { enviar: alEscribirAAlguien })}
          />
        ) : undefined
      }
    >
      <Desplazable separacion="lg">
        <TarjetaHablarAhora alPulsar={() => setHablando(true)} />

        {temasDeAyuda(configuracion.acompanante, conPuertas).map(({ id, preguntas }, tema) => (
          <Seccion key={id} titulo={t(`ayuda.temas.${id}`)}>
            <GrupoFilas>
              {preguntas.map((una, cual) => (
                <Pregunta
                  key={una}
                  pregunta={t(`ayuda.preguntas.${una}.pregunta`)}
                  // Con el Acompañante hay alguna que cuenta más. Las demás dicen lo mismo.
                  respuesta={t(`ayuda.preguntas.${una}.respuesta`, {
                    context: configuracion.acompanante ? 'conAcompanante' : '',
                  })}
                  // La que más se hace, contestada antes de preguntarla.
                  abiertaDeEntrada={tema === 0 && cual === 0}
                />
              ))}
            </GrupoFilas>
          </Seccion>
        ))}

        {correo === null ? null : (
          <Escribirnos correo={correo} alEscribir={alEscribir} alCopiarCorreo={alCopiarCorreo} />
        )}

        <SeccionLegal />

        <Texto nivel="pie" tono="tenue" style={{ textAlign: 'center' }}>
          {t('ayuda.version', { ...aplicacion })}
        </Texto>
      </Desplazable>
    </PantallaBase>
  );
}

function Escribirnos({
  correo,
  alEscribir,
  alCopiarCorreo,
}: Pick<PropsPantallaAyuda, 'alEscribir' | 'alCopiarCorreo'> & { readonly correo: string }) {
  const { t } = useTranslation();
  const [copiado, setCopiado] = useState(false);
  const escribir = useIntento();
  const copiar = useIntento();

  return (
    <Seccion titulo={t('ayuda.contacto.titulo')} descripcion={t('ayuda.contacto.descripcion')}>
      <GrupoFilas>
        {MOTIVOS.map((motivo) => (
          <Fila
            key={motivo}
            icono={ICONO_DE[motivo]}
            titulo={t(`ayuda.contacto.motivos.${motivo}`)}
            alPulsar={() =>
              void escribir.intentar(() => alEscribir(motivo), 'ayuda.contacto.sinCorreo')
            }
          />
        ))}
      </GrupoFilas>
      {escribir.error === null ? null : (
        <Aviso texto={t(escribir.error, { correo })}>
          <Boton
            variante="texto"
            icono={copiado ? 'hecho' : 'copiar'}
            etiqueta={t(copiado ? 'ayuda.contacto.copiada' : 'ayuda.contacto.copiar')}
            onPress={() =>
              void copiar.intentar(alCopiarCorreo, 'ayuda.contacto.sinCopiar').then(setCopiado)
            }
          />
        </Aviso>
      )}
      {copiar.error === null ? null : <Aviso clase="error" texto={t(copiar.error)} />}
    </Seccion>
  );
}

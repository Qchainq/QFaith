// Los campos de un objetivo, para proponerlo o para cambiar lo que dice. Pantalla pura.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { Elecciones } from '@shared/components/Elecciones';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';

import { LARGO_DE_UN_OBJETIVO, type Objetivo } from '../models/registros';
import type { ObjetivoEscrito } from '../use-cases/procesos';
import { CabenPocas } from './CabenPocas';
import { CampoDeRevisar } from './CampoDeRevisar';

export interface PropsEscribirObjetivo {
  readonly nombre: string;
  readonly hoy: string;
  /** Participa desde su aplicación: lo ve, y si está de acuerdo lo dice ella. */
  readonly participa: boolean;
  /** El que se cambia. Sin él, es nuevo. */
  readonly objetivo?: Pick<Objetivo, 'texto' | 'revisar' | 'estado'>;
  /** Con qué empezar a escribir uno nuevo. */
  readonly idea?: string | undefined;
  readonly alTocar: (sinGuardar: boolean) => void;
  readonly alGuardar: (escrito: ObjetivoEscrito) => Promise<void>;
  readonly alVolver: () => void;
}

export function EscribirObjetivo({
  nombre,
  hoy,
  participa,
  objetivo,
  idea = '',
  alTocar,
  alGuardar,
  alVolver,
}: PropsEscribirObjetivo) {
  const { t } = useTranslation();
  const [valores, setValores] = useState({
    texto: objetivo?.texto ?? idea,
    revisar: objetivo?.revisar ?? null,
    acordado: false,
  });
  const { error, enMarcha, intentar } = useIntento(valores);
  const cambiar = (parte: Partial<typeof valores>): void =>
    setValores((antes) => ({ ...antes, ...parte }));

  const texto = valores.texto.trim();
  const diceOtraCosa = texto !== (objetivo?.texto ?? idea);
  const sinGuardar = diceOtraCosa || valores.revisar !== (objetivo?.revisar ?? null);
  useEffect(() => alTocar(sinGuardar), [alTocar, sinGuardar]);
  // Uno logrado o dejado se corrige sin más: ahí se queda.
  const seLePreguntaOtraVez =
    participa &&
    diceOtraCosa &&
    objetivo !== undefined &&
    !['propuesto', 'logrado', 'dejado'].includes(objetivo.estado);

  return (
    <PantallaBase
      forma="formulario"
      titulo={t(`acompanamiento.proceso.objetivo.${objetivo === undefined ? 'nuevo' : 'corregir'}`)}
      alVolver={alVolver}
      volverInactivo={enMarcha}
      sinGuardar={sinGuardar}
      fallo={error}
      guardar={{
        etiqueta: t(enMarcha ? 'comun.guardando' : 'comun.guardar'),
        cargando: enMarcha,
        deshabilitado: texto === '' || (objetivo !== undefined && !sinGuardar),
        alPulsar: () =>
          void intentar(async () => {
            await alGuardar({ ...valores, texto, acordado: valores.acordado && !participa });
          }, 'errores.guardar'),
      }}
    >
      <Desplazable separacion="lg">
        <CampoTexto
          etiqueta={t('acompanamiento.proceso.objetivo.texto')}
          ayuda={t('acompanamiento.proceso.objetivo.textoAyuda')}
          value={valores.texto}
          onChangeText={(escrito) => cambiar({ texto: escrito })}
          maxLength={LARGO_DE_UN_OBJETIVO}
          multiline
          lineas={3}
          autoCapitalize="sentences"
          // Con una idea ya escrita, lo primero es leerla.
          autoFocus={objetivo === undefined && idea === ''}
        />
        <CabenPocas texto={valores.texto} largo={LARGO_DE_UN_OBJETIVO} />
        {seLePreguntaOtraVez ? (
          <Aviso texto={t('acompanamiento.proceso.objetivo.otraVez', { nombre })} />
        ) : null}
        <CampoDeRevisar
          hoy={hoy}
          valor={valores.revisar}
          alCambiar={(revisar) => cambiar({ revisar })}
        />
        {objetivo !== undefined ? null : participa ? (
          <NotaPrivada
            alineada="inicio"
            icono="persona"
            texto={t('acompanamiento.proceso.objetivo.loVe', { nombre })}
          />
        ) : (
          <Elecciones
            titulo={t('acompanamiento.proceso.objetivo.como.titulo')}
            opciones={[
              {
                valor: 'propuesto',
                titulo: t('acompanamiento.proceso.objetivo.como.propuesto'),
                detalle: t('acompanamiento.proceso.objetivo.como.propuestoDetalle', { nombre }),
              },
              {
                valor: 'acordado',
                titulo: t('acompanamiento.proceso.objetivo.como.acordado'),
                detalle: t('acompanamiento.proceso.objetivo.como.acordadoDetalle'),
              },
            ]}
            valor={valores.acordado ? 'acordado' : 'propuesto'}
            alElegir={(como) => cambiar({ acordado: como === 'acordado' })}
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}

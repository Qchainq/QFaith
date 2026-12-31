// Contestar a un objetivo, o cambiar de idea. Pantalla pura.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { Elecciones } from '@shared/components/Elecciones';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';

import { useAyudaAntes } from '../../components/AyudaAntes';
import { FilaDeObjetivoMio } from '../../components/miProceso/FilaDeObjetivoMio';
import { useASabiendas } from '../../hooks/useDeDos';
import { LARGO_DE_UNAS_PALABRAS, RESPUESTAS, type Respuesta } from '../../models/registros';
import type { ObjetivoMio } from '../../use-cases/participar';

export interface PropsPantallaObjetivo {
  readonly objetivo: ObjetivoMio;
  readonly quien: string;
  readonly hoy: string;
  readonly enPausa: boolean;
  readonly alResponder: (lo: {
    readonly respuesta: Respuesta;
    readonly nota: string;
    readonly aSabiendas: boolean;
  }) => Promise<void>;
  readonly alContarAvance: () => void;
  readonly alVolver: () => void;
}

export function PantallaObjetivo({
  objetivo,
  quien,
  hoy,
  enPausa,
  alResponder,
  alContarAvance,
  alVolver,
}: PropsPantallaObjetivo) {
  const { t } = useTranslation();
  const dicha = objetivo.respuesta;
  const [respuesta, setRespuesta] = useState<Respuesta | null>(dicha?.respuesta ?? null);
  const [nota, setNota] = useState(dicha?.nota ?? '');
  const { error, enMarcha, intentar } = useIntento(
    useMemo(() => ({ respuesta, nota }), [respuesta, nota]),
  );
  const enviar = useASabiendas();
  const guardar = t('comun.guardar');
  const ayuda = useAyudaAntes(nota, guardar);
  const cerrado = objetivo.estado === 'logrado' || objetivo.estado === 'dejado';
  const cambia =
    respuesta !== null &&
    (respuesta !== dicha?.respuesta || nota.trim() !== (dicha?.nota ?? '').trim());
  const contestar = (): void => {
    if (respuesta === null) return;
    ayuda.antesDe(
      () =>
        void intentar(
          () => enviar(nota, (aSabiendas) => alResponder({ respuesta, nota, aSabiendas })),
          'errores.guardar',
        ),
      !enPausa,
    );
  };
  return (
    <PantallaBase
      titulo={t('miProceso.objetivos.titulo')}
      {...(cerrado ? {} : { forma: 'formulario' as const })}
      alVolver={alVolver}
      volverInactivo={enMarcha}
      sinGuardar={cambia}
      fallo={error}
      {...(cerrado
        ? {}
        : {
            guardar: {
              etiqueta: guardar,
              alPulsar: contestar,
              cargando: enMarcha,
              deshabilitado: !cambia,
            },
          })}
      pie={ayuda.hoja}
    >
      <Desplazable separacion="lg">
        <GrupoFilas>
          <FilaDeObjetivoMio objetivo={objetivo} quien={quien} hoy={hoy} />
        </GrupoFilas>
        {cerrado ? null : (
          <>
            {enPausa ? <Aviso icono="pausar" texto={t('miProceso.objetivos.enPausa')} /> : null}
            <Elecciones<Respuesta>
              titulo={t('miProceso.objetivos.queDices')}
              opciones={RESPUESTAS.map((valor) => ({
                valor,
                titulo: t(`miProceso.objetivos.${valor}`),
                detalle: t(`miProceso.objetivos.${valor}Detalle`),
              }))}
              valor={respuesta}
              alElegir={setRespuesta}
              deshabilitado={enMarcha}
            />
            {ayuda.tarjeta}
            <CampoTexto
              etiqueta={t('miProceso.objetivos.nota')}
              opcional
              value={nota}
              onChangeText={setNota}
              multiline
              lineas={2}
              maxLength={LARGO_DE_UNAS_PALABRAS}
              autoCapitalize="sentences"
            />
          </>
        )}
        {objetivo.estado === 'acordado' ? (
          <Boton
            variante="secundario"
            etiqueta={t('miProceso.objetivos.contarAvance')}
            deshabilitado={cambia}
            onPress={alContarAvance}
          />
        ) : null}
      </Desplazable>
    </PantallaBase>
  );
}

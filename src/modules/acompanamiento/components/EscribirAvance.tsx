// Los campos de un avance: qué pasó, qué día y con qué tiene que ver. Pantalla pura.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Boton } from '@shared/components/Boton';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Rotulo } from '@shared/components/Rotulo';
import { useIntento } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import type { FormularioAvance } from '../models/formularios';
import {
  CLASES_DE_AVANCE,
  LARGO_DE_UN_AVANCE,
  type ContenidoAvance,
  type Objetivo,
} from '../models/registros';
import { CabenPocas } from './CabenPocas';
import { useGuiaEncima } from './Guia';

export interface PropsEscribirAvance {
  readonly nombre: string;
  readonly hoy: string;
  /** El que se corrige. Sin él, es nuevo. */
  readonly avance?: Pick<ContenidoAvance, 'dia' | 'texto' | 'que' | 'objetivoId'> | undefined;
  /** Uno nuevo, de cómo va este objetivo. */
  readonly objetivoId?: string | undefined;
  /** Con cuáles puede tener que ver. */
  readonly objetivos: readonly Pick<Objetivo, 'id' | 'texto'>[];
  readonly aMedias?: AMedias<FormularioAvance>;
  readonly alGuardar: (escrito: FormularioAvance) => Promise<void>;
  /** Solo al corregir. */
  readonly alEliminar?: (() => Promise<void>) | undefined;
  readonly alVolver: () => void;
}

export function EscribirAvance({
  nombre,
  hoy,
  avance,
  objetivoId = '',
  objetivos,
  aMedias,
  alGuardar,
  alEliminar,
  alVolver,
}: PropsEscribirAvance) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const guia = useGuiaEncima();
  const formulario = useFormulario<FormularioAvance>({
    partida:
      avance === undefined
        ? { dia: hoy, texto: '', que: 'paso', objetivoId }
        : {
            dia: avance.dia,
            texto: avance.texto,
            que: avance.que,
            objetivoId: avance.objetivoId,
          },
    esNuevo: avance === undefined,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { error, enMarcha, intentar } = useIntento(valores);
  const [eligiendo, setEligiendo] = useState(false);
  const elegido = objetivos.find(({ id }) => id === valores.objetivoId);
  const conCual = t('acompanamiento.proceso.avance.objetivo');

  return (
    <PantallaBase
      forma="formulario"
      titulo={t(`acompanamiento.proceso.avance.${avance === undefined ? 'nuevo' : 'corregir'}`)}
      alVolver={alVolver}
      volverInactivo={enMarcha}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      encima={guia.encima}
      guardar={{
        etiqueta: t(enMarcha ? 'comun.guardando' : 'comun.guardar'),
        cargando: enMarcha,
        deshabilitado: valores.texto.trim() === '',
        alPulsar: () =>
          void intentar(async () => {
            await alGuardar(valores);
            await descartar();
          }, 'errores.guardar'),
      }}
    >
      <Desplazable separacion="lg">
        <AvisoDeBorrador formulario={formulario} />
        <Opciones
          titulo={t('acompanamiento.proceso.avance.que')}
          opciones={CLASES_DE_AVANCE.map((que) => ({
            valor: que,
            etiqueta: t(`acompanamiento.avances.${que}`),
          }))}
          valor={valores.que}
          alElegir={(que) => cambiar({ que })}
        />
        <View style={{ gap: espaciado.sm }}>
          <CampoTexto
            etiqueta={t('acompanamiento.proceso.avance.texto')}
            value={valores.texto}
            onChangeText={(texto) => cambiar({ texto })}
            maxLength={LARGO_DE_UN_AVANCE}
            multiline
            lineas={5}
            autoCapitalize="sentences"
          />
          <CabenPocas texto={valores.texto} largo={LARGO_DE_UN_AVANCE} />
          <NotaPrivada
            alineada="inicio"
            texto={t('acompanamiento.proceso.avance.soloTuyo', { nombre })}
          />
          {valores.que === 'dificil' ? (
            <Boton
              variante="texto"
              icono="luz"
              etiqueta={t('acompanamiento.proceso.avance.guia')}
              onPress={guia.abrir}
            />
          ) : null}
        </View>
        <CampoFecha
          etiqueta={t('acompanamiento.proceso.avance.dia')}
          cuando="pasado"
          obligatoria
          valor={valores.dia}
          alCambiar={(dia) => cambiar({ dia })}
        />
        {objetivos.length === 0 ? null : (
          <Tramo style={{ gap: espaciado.sm }}>
            <Rotulo texto={conCual} opcional />
            <GrupoFilas>
              <FilaDesplegable
                icono="bandera"
                nombre={conCual}
                valor={elegido?.texto ?? t('acompanamiento.proceso.avance.ninguno')}
                vacia={elegido === undefined}
                abierta={eligiendo}
                alAlternar={() => setEligiendo(!eligiendo)}
              >
                {[{ id: '', texto: t('acompanamiento.proceso.avance.ninguno') }, ...objetivos].map(
                  ({ id, texto }) => (
                    <Fila
                      key={id}
                      titulo={texto}
                      elegida={id === valores.objetivoId}
                      alPulsar={() => {
                        cambiar({ objetivoId: id });
                        setEligiendo(false);
                      }}
                    />
                  ),
                )}
              </FilaDesplegable>
            </GrupoFilas>
          </Tramo>
        )}
        {alEliminar === undefined ? null : (
          <BotonConPregunta
            etiqueta={t('acompanamiento.proceso.avance.eliminar')}
            pregunta={t('acompanamiento.proceso.avance.eliminarPregunta')}
            confirmar={t('acompanamiento.proceso.avance.eliminarConfirmar')}
            deshabilitado={enMarcha}
            alConfirmar={() =>
              void intentar(async () => {
                await alEliminar();
                await descartar();
              }, 'errores.eliminar')
            }
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}

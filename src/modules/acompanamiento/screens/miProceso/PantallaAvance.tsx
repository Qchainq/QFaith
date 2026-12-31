// Contar un avance, o corregirlo. Se decide cada vez si se comparte: al empezar, no. Pantalla
// pura.
import { useTranslation } from 'react-i18next';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';

import { useAyudaAntes } from '../../components/AyudaAntes';
import { useASabiendas } from '../../hooks/useDeDos';
import type { FormularioAvance } from '../../models/formularioAvance';
import { LARGO_DE_UN_AVANCE, type AvancePropio } from '../../models/registros';

export interface PropsPantallaAvance {
  /** El que se corrige. */
  readonly avance?: AvancePropio | undefined;
  /** De qué objetivo se empieza a hablar, en uno nuevo. */
  readonly objetivoId?: string | undefined;
  readonly objetivos: readonly { readonly id: string; readonly texto: string }[];
  readonly quien: string;
  readonly hoy: string;
  readonly enPausa: boolean;
  readonly aMedias?: AMedias<FormularioAvance> | undefined;
  readonly alGuardar: (avance: FormularioAvance, aSabiendas: boolean) => Promise<void>;
  /** Solo para uno que ya está. */
  readonly alQuitar?: (() => Promise<void>) | undefined;
  readonly alVolver: () => void;
}

export function PantallaAvance({
  avance,
  objetivoId = '',
  objetivos,
  quien,
  hoy,
  enPausa,
  aMedias,
  alGuardar,
  alQuitar,
  alVolver,
}: PropsPantallaAvance) {
  const { t } = useTranslation();
  const formulario = useFormulario<FormularioAvance>({
    partida:
      avance === undefined
        ? { texto: '', dia: hoy, objetivoId, compartido: false }
        : {
            texto: avance.texto,
            dia: avance.dia,
            objetivoId: avance.objetivoId,
            compartido: avance.compartido,
          },
    esNuevo: avance === undefined,
    aMedias,
    // Elegir el día o si se comparte, sin haber escrito nada, no es algo que perder.
    ...(avance === undefined ? { loQueCuenta: ({ texto }: FormularioAvance) => texto.trim() } : {}),
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { error, enMarcha, intentar } = useIntento(valores);
  const enviar = useASabiendas();
  const guardar = t('comun.guardar');
  const ayuda = useAyudaAntes(valores.texto, guardar);
  const vacio = valores.texto.trim() === '';

  return (
    <PantallaBase
      forma="formulario"
      titulo={t(`miProceso.avances.${avance === undefined ? 'contar' : 'corregir'}`)}
      alVolver={alVolver}
      volverInactivo={enMarcha}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: guardar,
        alPulsar: () =>
          ayuda.antesDe(
            () =>
              void intentar(async () => {
                await enviar(valores.texto, (aSabiendas) => alGuardar(valores, aSabiendas));
                await descartar();
                alVolver();
              }, 'errores.guardar'),
            valores.compartido && !enPausa,
          ),
        cargando: enMarcha,
        deshabilitado: vacio,
      }}
      pie={ayuda.hoja}
    >
      <Desplazable separacion="lg">
        <AvisoDeBorrador formulario={formulario} />
        {ayuda.tarjeta}
        <CampoTexto
          etiqueta={t('miProceso.avances.campo')}
          value={valores.texto}
          onChangeText={(texto) => cambiar({ texto })}
          multiline
          lineas={4}
          maxLength={LARGO_DE_UN_AVANCE}
          autoCapitalize="sentences"
        />
        <GrupoFilas>
          <Interruptor
            etiqueta={t('miProceso.avances.compartir', { quien })}
            explicacion={t(
              !valores.compartido
                ? 'miProceso.avances.compartirNo'
                : enPausa
                  ? 'miProceso.avances.compartirEnPausa'
                  : 'miProceso.avances.compartirSi',
            )}
            valor={valores.compartido}
            alCambiar={(compartido) => cambiar({ compartido })}
          />
        </GrupoFilas>
        <CampoFecha
          etiqueta={t('miProceso.avances.dia')}
          valor={valores.dia}
          alCambiar={(dia) => cambiar({ dia })}
          cuando="pasado"
          obligatoria
        />
        {objetivos.length === 0 ? null : (
          <Opciones
            titulo={t('miProceso.avances.objetivo')}
            opciones={[
              { valor: '', etiqueta: t('miProceso.avances.conNinguno') },
              ...objetivos.map(({ id, texto }) => ({ valor: id, etiqueta: texto })),
            ]}
            valor={valores.objetivoId}
            alElegir={(elegido) => cambiar({ objetivoId: elegido })}
          />
        )}
        {alQuitar === undefined ? null : (
          <BotonConPregunta
            etiqueta={t('miProceso.avances.quitar')}
            pregunta={t('miProceso.avances.quitarPregunta', { quien })}
            confirmar={t('miProceso.avances.quitarSi')}
            deshabilitado={enMarcha}
            alConfirmar={() =>
              void intentar(async () => {
                await alQuitar();
                await descartar();
                alVolver();
              }, 'errores.eliminar')
            }
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}

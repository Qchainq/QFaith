// Pulso Espiritual. Pantalla pura.
//
// Tres cosas de esta pantalla son decisiones, no estética:
//
//   · **«Puedes saltarlo. No pasa nada.»** está desde el primer momento. Una
//     pregunta diaria que uno siente que debe contestar deja de ser una
//     pregunta y se convierte en una obligación.
//   · **Ningún estado se pinta como malo.** Todos ocupan lo mismo. El color y el
//     dibujo ayudan a encontrarlos: no hay caras, ni rojo de alarma, ni orden de
//     mejor a peor.
//   · **No hay racha ni historial de estados en portada.** Ver «llevas cuatro
//     días triste» no ayuda a nadie a estar mejor.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import type { NombreIcono } from '@shared/components/Icono';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { referenciaLegible, type Referencia } from '@shared/services/contenido/referencia';
import { ProveedorTono, useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

import { TONO_DE } from '../components/aspecto';
import { CabeceraDelAnimo } from '../components/CabeceraDelAnimo';
import { RejillaDeAnimos } from '../components/RejillaDeAnimos';
import {
  acompanamientoDe,
  type EstadoPulso,
  type FormularioPulso,
  type Pulso,
} from '../models/pulso';

export interface PropsPantallaPulso {
  /** Lo respondido el día que se mira. */
  readonly pulso: Pulso | null;
  /** El día, si no es hoy: lo que se dejó a medias anoche es de anoche. */
  readonly otroDia?: string | null;
  readonly cargando?: boolean;
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioPulso>;
  /** Lo que ya venía tocado de Inicio. Aún no está guardado. */
  readonly elegido?: EstadoPulso | null;
  readonly alResponder: (estado: EstadoPulso, nota: string) => Promise<void>;
  /** Al pedir cambiar lo que respondió, y al empezar a responder. */
  readonly alCambiar: () => void;
  readonly alLeer: (pasaje: Referencia) => void;
  /** Fuerza el editor aunque ya haya respuesta, al pulsar «cambiar». */
  readonly editando: boolean;
  /** Sin responder, al cambiar de idea. */
  readonly alDejarDeEditar?: () => void;
}

/** Lo que se prepara además de la lectura, en el orden en que se lee. */
const PARTES: readonly {
  readonly parte: 'reflexion' | 'oracion' | 'accion';
  readonly clave: 'claveReflexion' | 'claveOracion' | 'claveAccion';
  readonly icono: NombreIcono;
  readonly tinte: NombreTinte;
}[] = [
  { parte: 'reflexion', clave: 'claveReflexion', icono: 'editar', tinte: 'dorado' },
  { parte: 'oracion', clave: 'claveOracion', icono: 'oracion', tinte: 'arcilla' },
  { parte: 'accion', clave: 'claveAccion', icono: 'hoja', tinte: 'oliva' },
];

export function PantallaPulso({
  pulso,
  otroDia = null,
  cargando = false,
  aMedias,
  elegido = null,
  alResponder,
  alCambiar,
  alLeer,
  editando,
  alDejarDeEditar,
}: PropsPantallaPulso) {
  const { t } = useTranslation();

  if (cargando) {
    return (
      <PantallaBase
        titulo={t('pulso.titulo')}
        forma="formulario"
        mensajeCargando={t('pulso.cargando')}
      />
    );
  }

  // Ya respondió y no ha pedido cambiarlo: se muestra el acompañamiento.
  if (pulso !== null && !editando) {
    return (
      <ProveedorTono tono={TONO_DE[pulso.estado]}>
        <YaRespondido
          estado={pulso.estado}
          otroDia={otroDia}
          alCambiar={alCambiar}
          alLeer={alLeer}
        />
      </ProveedorTono>
    );
  }

  return (
    <EditorPulso
      pulso={pulso}
      elegido={elegido}
      otroDia={otroDia}
      aMedias={aMedias}
      alEmpezar={alCambiar}
      alResponder={alResponder}
      {...(pulso === null || alDejarDeEditar === undefined ? {} : { alDejarDeEditar })}
    />
  );
}

function YaRespondido({
  estado,
  otroDia,
  alCambiar,
  alLeer,
}: Pick<PropsPantallaPulso, 'alCambiar' | 'alLeer'> & {
  readonly estado: EstadoPulso;
  readonly otroDia: string | null;
}) {
  const { t } = useTranslation();
  const tema = useTema();
  const legible = useFechaLegible();
  const acompanamiento = acompanamientoDe(estado);
  const { lectura, memorizar } = acompanamiento;
  const titulo = t(otroDia === null ? `pulso.hoy.${estado}` : `pulso.eseDia.${estado}`);

  return (
    <PantallaBase
      titulo={titulo}
      seCierra
      propia={{
        color: tema.colores.tonos[tema.tono].cabecera,
        pintada: (
          <CabeceraDelAnimo
            estado={estado}
            titulo={titulo}
            {...(otroDia === null ? {} : { fecha: legible(otroDia) })}
          />
        ),
      }}
    >
      <Desplazable separacion="lg">
        <GrupoFilas>
          <Fila
            icono="lectura"
            tinte="azul"
            titulo={referenciaLegible(t, lectura)}
            detalle={t('pulso.etiquetas.lectura')}
            alPulsar={() => alLeer(lectura)}
          />
          {PARTES.map(({ parte, clave, icono, tinte }) => (
            <Fila
              key={parte}
              icono={icono}
              tinte={tinte}
              titulo={t(acompanamiento[clave])}
              detalle={t(`pulso.etiquetas.${parte}`)}
            />
          ))}
          <Fila
            icono="guardado"
            tinte="azul"
            titulo={referenciaLegible(t, memorizar)}
            detalle={t('pulso.etiquetas.memorizar')}
            alPulsar={() => alLeer(memorizar)}
          />
        </GrupoFilas>

        {/* Sugerencia tranquila, sin alarma y sin diagnóstico. No es Modo
            Crisis: eso lo decide el servicio de IA sobre lo que alguien
            escribe, no sobre un botón que pulsó. */}
        {acompanamiento.sugerirHablarConAlguien ? (
          <Texto nivel="nota" tono="secundario">
            {t('pulso.hablarConAlguien')}
          </Texto>
        ) : null}

        <View style={{ gap: tema.espaciado.xs }}>
          <Boton variante="texto" color="azul" etiqueta={t('pulso.cambiar')} onPress={alCambiar} />
          <NotaPrivada texto={t('pulso.noEsDiagnostico')} />
        </View>
      </Desplazable>
    </PantallaBase>
  );
}

interface PropsEditorPulso {
  /** Lo que ya respondió, si lo está cambiando. */
  readonly pulso: Pulso | null;
  readonly elegido: EstadoPulso | null;
  readonly otroDia: string | null;
  readonly aMedias: AMedias<FormularioPulso> | undefined;
  readonly alEmpezar: () => void;
  readonly alResponder: (estado: EstadoPulso, nota: string) => Promise<void>;
  readonly alDejarDeEditar?: () => void;
}

/**
 * Aparte para empezar cada vez con lo guardado: en blanco, corregir el estado se
 * llevaría por delante la nota sin decirlo.
 */
function EditorPulso({
  pulso,
  elegido: tocado,
  otroDia,
  aMedias,
  alEmpezar,
  alResponder,
  alDejarDeEditar,
}: PropsEditorPulso) {
  const { t } = useTranslation();
  const tema = useTema();
  const legible = useFechaLegible();

  const formulario = useFormulario<FormularioPulso>({
    partida: { estado: pulso?.estado ?? null, nota: pulso?.nota ?? '' },
    // Lo que se tocó en Inicio es un cambio más: contarlo como guardado lo perdería al volver.
    ...(tocado === null ? {} : { alEntrar: { estado: tocado } }),
    // Hasta en blanco se compara con lo que haya: hoy se pudo responder también en
    // otro teléfono.
    esNuevo: false,
    // Solo cuenta la nota. Preguntar por haber tocado un estado, o invitar luego a
    // terminarlo, sería insistir, y esto se puede saltar.
    loQueCuenta: ({ nota }) => nota,
    aMedias,
  });
  const { valores, sinGuardar, descartar } = formulario;
  const { estado, nota } = valores;
  const cambiar = (cambio: Partial<FormularioPulso>): void => {
    alEmpezar();
    formulario.cambiar(cambio);
  };
  const { error, enMarcha, intentar } = useIntento(valores);
  // Sin campo: en blanco parecería que no se escribió nada.
  const sinCampo = pulso?.ilegible === true;

  const guardar = (elegido: EstadoPulso) =>
    intentar(async () => {
      await alResponder(elegido, sinCampo ? '' : nota);
      if (!sinCampo) await descartar();
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={t('pulso.titulo')}
      forma="formulario"
      // El título es la pregunta, y va con las respuestas.
      enMedio={null}
      // Quien venía de ver su respuesta vuelve a ella, no a la portada.
      {...(alDejarDeEditar === undefined ? {} : { alVolver: alDejarDeEditar })}
      sinGuardar={sinGuardar && !sinCampo}
      alDescartar={() => void descartar()}
      fallo={error}
      pie={
        <>
          <NotaPrivada texto={t('pulso.soloTu')} />
          <Boton
            etiqueta={enMarcha ? t('pulso.guardando') : t('pulso.guardar')}
            onPress={() => {
              if (estado !== null) void guardar(estado);
            }}
            cargando={enMarcha}
            deshabilitado={estado === null}
          />
        </>
      }
    >
      <Desplazable separacion="lg">
        <AvisoDeBorrador formulario={formulario} sinCampo={sinCampo ? nota : undefined} />
        <View style={{ gap: tema.espaciado.xs + 2, alignItems: 'center' }}>
          {otroDia === null ? null : (
            <Texto nivel="nota" tono="secundario">
              {legible(otroDia)}
            </Texto>
          )}
          <Texto
            nivel="tituloPrincipal"
            serif
            accessibilityRole="header"
            style={{ textAlign: 'center', maxWidth: 260 }}
          >
            {t(otroDia === null ? 'pulso.pregunta' : 'pulso.preguntaDeOtroDia')}
          </Texto>
          {/* Lo primero que se lee después de la pregunta. */}
          <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
            {t('pulso.opcional')}
          </Texto>
        </View>

        <RejillaDeAnimos elegido={estado} alElegir={(cual) => cambiar({ estado: cual })} />

        {sinCampo ? (
          <Aviso texto={t('pulso.ilegible')} />
        ) : (
          <CampoTexto
            enPildora="editar"
            etiqueta={t('pulso.campoNota')}
            placeholder={t('pulso.campoNota')}
            value={nota}
            onChangeText={(escrito) => cambiar({ nota: escrito })}
            multiline
            lineas={1}
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}

// Pulso Espiritual: la pregunta. Pantalla pura. Lo que viene después de responder está en
// `PantallaRecorrido`.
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
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { useAyudaAntes } from '@modules/acompanamiento/components/AyudaAntes';
import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { esLetraGrande } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';

import { Entrando } from '../components/recorrido/Entrando';
import { RejillaDeAnimos } from '../components/RejillaDeAnimos';
import type { EstadoPulso, FormularioPulso, Pulso } from '../models/pulso';

export interface PropsPantallaPulso {
  /** Lo que ya respondió, si lo está cambiando. */
  readonly pulso: Pulso | null;
  /** El día, si no es hoy: lo que se dejó a medias anoche es de anoche. */
  readonly otroDia?: string | null;
  readonly cargando?: boolean;
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioPulso>;
  /**
   * Lo que se acaba de tocar en Inicio: se guarda sin pedir nada más. Aquí solo se ve si había
   * una nota a medias, que hay que decidir qué hacer con ella, o si no se pudo guardar.
   */
  readonly elegido?: EstadoPulso | null;
  /** Se viene a contar algo: se empieza en el campo. */
  readonly aContar?: boolean;
  readonly alResponder: (estado: EstadoPulso, nota: string) => Promise<void>;
  /** Se ha empezado a responder. */
  readonly alEmpezar: () => void;
  /** Sin responder, al cambiar de idea. */
  readonly alDejarDeEditar?: () => void;
}

export function PantallaPulso({ cargando = false, ...props }: PropsPantallaPulso) {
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
  return <EditorPulso {...props} />;
}

/**
 * Aparte para empezar cada vez con lo guardado: en blanco, corregir el estado se
 * llevaría por delante la nota sin decirlo.
 */
function EditorPulso({
  pulso,
  elegido: tocado = null,
  aContar = false,
  otroDia = null,
  aMedias,
  alEmpezar,
  alResponder,
  alDejarDeEditar,
}: Omit<PropsPantallaPulso, 'cargando'>) {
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
  // Lo que se cuenta aquí puede decir que se está muy mal. La ayuda sale al lado, sin impedir
  // nada; lo que se ha visto no se guarda.
  const ayuda = useAyudaAntes(sinCampo ? '' : nota, t('pulso.guardar'));

  const soloTu = <NotaPrivada texto={t('pulso.soloTu')} />;
  // Quieta abajo con la letra grande, dejaría sin sitio las respuestas.
  const todoSeMueve = esLetraGrande(useWindowDimensions().fontScale);

  const guardar = (elegido: EstadoPulso) =>
    intentar(async () => {
      await alResponder(elegido, sinCampo ? '' : nota);
      if (!sinCampo) await descartar();
    }, 'errores.guardar');

  const [deUnToque, setDeUnToque] = useState(
    tocado !== null && aMedias?.contenido === null && !aMedias.ilegible,
  );
  const yaFue = useRef(false);
  useEffect(() => {
    if (!deUnToque || yaFue.current || tocado === null) return;
    yaFue.current = true;
    void guardar(tocado).then((guardado) => {
      if (!guardado) setDeUnToque(false);
    });
  });
  if (deUnToque && tocado !== null) return <Entrando estado={tocado} />;

  return (
    <PantallaBase
      titulo={t('pulso.titulo')}
      forma="formulario"
      // El título es la pregunta, y va con las respuestas.
      enMedio={null}
      // Quien venía de ver su respuesta vuelve a ella, no a la portada.
      {...(pulso === null || alDejarDeEditar === undefined ? {} : { alVolver: alDejarDeEditar })}
      sinGuardar={sinGuardar && !sinCampo}
      alDescartar={() => void descartar()}
      fallo={error}
      pie={
        <>
          {todoSeMueve ? null : soloTu}
          <Boton
            etiqueta={enMarcha ? t('pulso.guardando') : t('pulso.guardar')}
            onPress={() => {
              if (estado !== null) void guardar(estado);
            }}
            cargando={enMarcha}
            deshabilitado={estado === null}
          />
          {ayuda.hoja}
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
            autoFocus={aContar}
            etiqueta={t('pulso.campoNota')}
            placeholder={t('pulso.campoNota')}
            value={nota}
            onChangeText={(escrito) => cambiar({ nota: escrito })}
            multiline
            lineas={1}
          />
        )}
        {ayuda.tarjeta}
        {todoSeMueve ? soloTu : null}
      </Desplazable>
    </PantallaBase>
  );
}

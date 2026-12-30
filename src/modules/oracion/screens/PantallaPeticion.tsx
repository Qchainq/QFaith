// Escribir una petición, o cambiar lo escrito.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  useAnotarQueHayAdjuntos,
  type AdjuntosDelFormulario,
} from '@modules/archivos/hooks/useAdjuntosDelFormulario';
import { SeccionPasajes } from '@modules/biblia/components/SeccionPasajes';
import { pasajesAlGuardar } from '@modules/biblia/use-cases/enlazarPasajes';
import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { SeccionAviso } from '@modules/notificaciones/components/SeccionAviso';
import type { AvisosDelFormulario } from '@modules/notificaciones/components/SeccionRecordatorio';
import { avisoParaGuardar, comoSeEscribe } from '@modules/notificaciones/models/aviso';
import { pedidoDeOracion } from '@modules/notificaciones/use-cases/recordatoriosConAviso';
import { CampoDeNombres, nombresDe } from '@shared/components/CampoDeNombres';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';
import type { Referencia } from '@shared/services/contenido/referencia';

import {
  CATEGORIAS_PETICION,
  type BorradorPeticion,
  type CategoriaPeticion,
  type FormularioPeticion,
  type Peticion,
} from '../models/peticion';
import { personasCon } from '../use-cases/pedirPor';

export interface PropsPantallaPeticion {
  readonly peticion?: Peticion;
  /** Por quién es una nueva, si se viene de su ficha. */
  readonly con?: string | undefined;
  /** A quién se acompaña, para proponer su nombre. */
  readonly conocidos?: readonly string[];
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioPeticion>;
  /** Sus fotos y archivos, que se guardan aparte. */
  readonly adjuntos?: AdjuntosDelFormulario;
  /** Lo que hace falta para poder recordársela. */
  readonly avisos?: AvisosDelFormulario;
  readonly guardando?: boolean;
  readonly alGuardar: (borrador: BorradorPeticion) => Promise<void>;
  readonly alCancelar: () => void;
  /** Abre un pasaje en la Biblia. */
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
}

export function PantallaPeticion({
  peticion,
  con,
  conocidos = [],
  aMedias,
  adjuntos,
  avisos,
  guardando = false,
  alGuardar,
  alCancelar,
  alLeer,
}: PropsPantallaPeticion) {
  const { t } = useTranslation();

  const esNueva = peticion === undefined;
  const id = peticion?.id ?? adjuntos?.origenId ?? '';

  const formulario = useFormulario<FormularioPeticion>({
    partida: {
      id,
      conAdjuntos: false,
      titulo: peticion?.titulo ?? '',
      detalle: peticion?.detalle ?? '',
      personas: peticion === undefined ? (con ?? '') : peticion.personas.join(', '),
      categoria: peticion?.categoria ?? null,
      aviso: comoSeEscribe(peticion?.aviso ?? null),
      pasajes: peticion?.pasajes ?? [],
      pasaje: '',
    },
    esNuevo: esNueva,
    aMedias,
    // Abrir el campo para otra persona, sin escribirla, no es haber cambiado nada.
    loQueCuenta: ({ personas, ...resto }) => ({ ...resto, personas: nombresDe(personas) }),
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { titulo, detalle, personas, categoria, aviso } = valores;
  const { error, intentar } = useIntento();
  useAnotarQueHayAdjuntos(esNueva, adjuntos, cambiar);
  // Una vez, al abrir: si después se la quita, quitada queda.
  const [conElla] = useState(() => personasCon(aMedias?.contenido?.valores.personas, con));
  useEffect(() => {
    if (conElla !== null) cambiar({ personas: conElla });
  }, [conElla, cambiar]);

  // De la que ya no está activa no se avisa.
  const conAviso = (peticion === undefined || peticion.estado === 'active') && avisos !== undefined;

  const guardar = () =>
    intentar(async () => {
      // Antes que nada: si falta algo, no se guarda ni una parte.
      const cambioDeAviso = conAviso ? { aviso: avisoParaGuardar(aviso) } : {};
      const pasajes = pasajesAlGuardar(t, valores);
      await alGuardar({
        ...(id === '' ? {} : { id }),
        titulo,
        detalle,
        personas: nombresDe(personas),
        categoria,
        pasajes,
        ...cambioDeAviso,
      });
      await descartar();
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={esNueva ? t('oracion.nueva') : t('oracion.editar')}
      forma="formulario"
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
      alDescartar={() => {
        void descartar();
        if (esNueva) void adjuntos?.retirarTodos();
      }}
      fallo={error}
      guardar={{
        etiqueta: t('oracion.guardar'),
        alPulsar: () => void guardar(),
        cargando: guardando,
      }}
      encima={adjuntos?.encima ?? null}
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        <CampoTexto
          etiqueta={t('oracion.campoTitulo')}
          value={titulo}
          onChangeText={(escrito) => cambiar({ titulo: escrito })}
          autoCapitalize="sentences"
        />
        <CampoTexto
          etiqueta={t('oracion.campoDetalle')}
          opcional
          value={detalle}
          onChangeText={(escrito) => cambiar({ detalle: escrito })}
          multiline
          numberOfLines={3}
          autoCapitalize="sentences"
        />
        <CampoDeNombres
          etiqueta={t('oracion.campoPersonas')}
          opcional
          anadir={t('oracion.persona')}
          campo={t('oracion.nombreDePersona')}
          quitar={(nombre) => t('oracion.quitarPersona', { nombre })}
          conocidos={conocidos}
          valor={personas}
          alCambiar={(linea) => cambiar({ personas: linea })}
        />
        <Opciones<CategoriaPeticion | null>
          titulo={t('oracion.campoCategoria')}
          opcional
          opciones={CATEGORIAS_PETICION.map((valor) => ({
            valor,
            etiqueta: t(`oracion.categorias.${valor}`),
          }))}
          valor={categoria}
          // Tocar la que está puesta la quita.
          alElegir={(elegida) => cambiar({ categoria: elegida === categoria ? null : elegida })}
        />
        <SeccionPasajes escritos={valores} alCambiar={cambiar} alLeer={alLeer} />
        {conAviso ? (
          <SeccionAviso
            escrito={aviso}
            pedidoDe={(leido) => pedidoDeOracion(id, leido)}
            avisos={avisos}
            alCambiar={(escrito) => cambiar({ aviso: escrito })}
          />
        ) : null}
        {adjuntos?.seccion}
        <NotaPrivada texto={t('oracion.nombresCifrados')} />
      </Desplazable>
    </PantallaBase>
  );
}

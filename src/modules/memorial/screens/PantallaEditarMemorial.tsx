// Anotar o editar un memorial.
//
// El campo del relato es el importante y por eso va sin límite de longitud:
// alguien puede necesitar tres líneas o tres páginas para contar lo que le
// pasó, y cortarlo sería decidir por él cuánto merece la pena recordar.
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard } from 'react-native';

import {
  useAnotarQueHayAdjuntos,
  type AdjuntosDelFormulario,
} from '@modules/archivos/hooks/useAdjuntosDelFormulario';
import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Boton } from '@shared/components/Boton';
import { CampoDeNombres, nombresDe } from '@shared/components/CampoDeNombres';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';

import type { BorradorMemorial, FormularioMemorial, Memorial } from '../models/memorial';

export interface PropsPantallaEditarMemorial {
  /** Memorial existente, o el borrador que trae una oración respondida. */
  readonly memorial?: Memorial | BorradorMemorial;
  /** A quién se acompaña, para proponer su nombre. */
  readonly conocidos?: readonly string[];
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioMemorial>;
  /** Sus fotos y archivos, que se guardan aparte. */
  readonly adjuntos?: AdjuntosDelFormulario;
  /** De qué petición viene. Lo pone quien sabe de peticiones, que no es esta pantalla. */
  readonly peticion?: {
    readonly campo: (
      valor: string | null,
      acciones: { readonly alElegir: () => void; readonly alQuitar: () => void },
    ) => ReactNode;
    readonly elegir: (alElegir: (id: string) => void) => ReactNode;
  };
  readonly alGuardar: (borrador: BorradorMemorial) => Promise<void>;
  readonly alCancelar: () => void;
  readonly alEliminar?: (id: string) => Promise<void>;
}

const idDe = (memorial: Memorial | BorradorMemorial | undefined): string | undefined =>
  memorial === undefined ? undefined : memorial.id;

export function PantallaEditarMemorial({
  memorial,
  conocidos = [],
  aMedias,
  adjuntos,
  peticion,
  alGuardar,
  alCancelar,
  alEliminar,
}: PropsPantallaEditarMemorial) {
  const { t } = useTranslation();

  const esNuevo = idDe(memorial) === undefined;
  const id = idDe(memorial) ?? adjuntos?.origenId ?? '';

  const formulario = useFormulario<FormularioMemorial>({
    partida: {
      id,
      conAdjuntos: false,
      titulo: memorial?.titulo ?? '',
      relato: memorial?.relato ?? '',
      personas: (memorial?.personas ?? []).join(', '),
      // Lo de hoy es lo que más se guarda. Se ve, y se cambia o se quita en el calendario.
      ocurrioEl: memorial?.ocurrioEl ?? (esNuevo ? diaDe(new Date().toISOString()) : ''),
      peticionId: memorial?.peticionId ?? null,
    },
    esNuevo,
    aMedias,
    // Abrir el campo para otra persona, sin escribirla, no es haber cambiado nada.
    loQueCuenta: ({ personas, ...resto }) => ({ ...resto, personas: nombresDe(personas) }),
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { titulo, relato, personas, ocurrioEl, peticionId } = valores;
  const { error, enMarcha, intentar } = useIntento();
  useAnotarQueHayAdjuntos(esNuevo, adjuntos, cambiar);
  const [eligiendoPeticion, setEligiendoPeticion] = useState(false);

  const guardar = () =>
    intentar(async () => {
      await alGuardar({
        ...(id === '' ? {} : { id }),
        peticionId,
        titulo,
        relato,
        personas: nombresDe(personas),
        ocurrioEl: ocurrioEl.length === 0 ? null : ocurrioEl,
      });
      await descartar();
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={t(esNuevo ? 'memorial.nuevo' : 'memorial.editar')}
      forma="formulario"
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
      alDescartar={() => {
        void descartar();
        if (esNuevo) void adjuntos?.retirarTodos();
      }}
      fallo={error}
      guardar={{
        etiqueta: t('memorial.guardar'),
        alPulsar: () => void guardar(),
        cargando: enMarcha,
      }}
      encima={
        // Lo de los adjuntos primero: puede ser una grabación, que no se tapa con nada.
        adjuntos?.encima ??
        (eligiendoPeticion && peticion !== undefined
          ? {
              titulo: t('memorial.peticion.elegir'),
              alCerrar: () => setEligiendoPeticion(false),
              contenido: peticion.elegir((elegida) => {
                cambiar({ peticionId: elegida });
                setEligiendoPeticion(false);
              }),
            }
          : null)
      }
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        <CampoTexto
          etiqueta={t('memorial.campoTitulo')}
          value={titulo}
          onChangeText={(escrito) => cambiar({ titulo: escrito })}
          autoCapitalize="sentences"
        />
        <CampoTexto
          etiqueta={t('memorial.campoRelato')}
          value={relato}
          onChangeText={(escrito) => cambiar({ relato: escrito })}
          multiline
          numberOfLines={3}
          autoCapitalize="sentences"
        />
        <CampoFecha
          etiqueta={t('memorial.campoFecha')}
          valor={ocurrioEl}
          alCambiar={(dia) => cambiar({ ocurrioEl: dia })}
          cuando="pasado"
        />
        <CampoDeNombres
          etiqueta={t('memorial.campoPersonas')}
          opcional
          anadir={t('oracion.persona')}
          campo={t('oracion.nombreDePersona')}
          quitar={(nombre) => t('oracion.quitarPersona', { nombre })}
          conocidos={conocidos}
          valor={personas}
          alCambiar={(linea) => cambiar({ personas: linea })}
        />
        {peticion?.campo(peticionId, {
          alElegir: () => {
            Keyboard.dismiss();
            setEligiendoPeticion(true);
          },
          alQuitar: () => cambiar({ peticionId: null }),
        })}
        {adjuntos?.seccion}
        <NotaPrivada texto={t('memorial.cifrado')} />
        {alEliminar === undefined || esNuevo ? null : (
          <Boton
            variante="texto"
            destructivo
            etiqueta={t('memorial.eliminar')}
            onPress={() =>
              void intentar(async () => {
                await alEliminar(id);
                await descartar();
              }, 'errores.eliminar')
            }
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}

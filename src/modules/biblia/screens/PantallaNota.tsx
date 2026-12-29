// Lo que se escribe sobre un pasaje, con el pasaje delante. Pantalla pura.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';
import { useSalida } from '@shared/navigation/salida';
import { referenciaLegible } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import { PasajeCitado, type PropsPasajeCitado } from '../components/PasajeCitado';
import type { NotaAbierta } from '../models/biblia';

export interface PropsPantallaNota {
  /** Lo que hay guardado, o lo que se dejó escrito si ya no lo está. */
  readonly nota: NotaAbierta;
  /** Todavía no está guardada, o se borró mientras se cambiaba. */
  readonly esNueva?: boolean;
  readonly guardando?: boolean;
  readonly aMedias?: AMedias<NotaAbierta>;
  /** Lo que dice el pasaje, si se tiene. */
  readonly pasaje?: Pick<PropsPasajeCitado, 'versiculos' | 'subrayados'>;
  readonly alGuardar: (nota: NotaAbierta) => Promise<void>;
  readonly alEliminar: () => Promise<void>;
  /** `null` si ya se viene del capítulo, o no hay ninguna traducción en que leerlo. */
  readonly alLeer: (() => void) | null;
  readonly alVolver: () => void;
}

export function PantallaNota({
  nota,
  esNueva = false,
  guardando = false,
  aMedias,
  pasaje = { versiculos: [], subrayados: [] },
  alGuardar,
  alEliminar,
  alLeer,
  alVolver,
}: PropsPantallaNota) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const formulario = useFormulario<NotaAbierta>({
    partida: nota,
    esNuevo: esNueva,
    // Unos espacios no son una nota.
    loQueCuenta: ({ texto }) => texto.trim(),
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { error, intentar } = useIntento();

  return (
    <PantallaBase
      titulo={t('biblia.nota.titulo')}
      forma="formulario"
      enHoja
      alVolver={alVolver}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: t('comun.guardar'),
        cargando: guardando,
        alPulsar: () =>
          void intentar(async () => {
            await alGuardar(valores);
            await descartar();
          }, 'errores.guardar'),
      }}
    >
      <Desplazable>
        <AvisoDeBorrador formulario={formulario} />
        <ElPasaje referencia={referenciaLegible(t, nota)} {...pasaje} alAbrir={alLeer} />
        <CampoTexto
          etiqueta={t('biblia.nota.campo')}
          placeholder={t('biblia.nota.campo')}
          enLaHoja="texto"
          value={valores.texto}
          onChangeText={(texto) => cambiar({ texto })}
          autoFocus={esNueva}
          multiline
          numberOfLines={6}
          autoCapitalize="sentences"
        />
        <View style={{ flexGrow: 1 }} />
        <View style={{ gap: espaciado.xs }}>
          <NotaPrivada texto={t('biblia.nota.soloTu')} />
          {esNueva ? null : (
            <Boton
              variante="texto"
              destructivo
              etiqueta={t('biblia.nota.eliminar')}
              onPress={() =>
                void intentar(async () => {
                  await alEliminar();
                  await descartar();
                }, 'errores.eliminar')
              }
            />
          )}
        </View>
      </Desplazable>
    </PantallaBase>
  );
}

/** Ir a leerlo es salir de la nota: si hay algo sin guardar, se pregunta antes. */
function ElPasaje({ alAbrir, ...pasaje }: PropsPasajeCitado) {
  const salir = useSalida();
  return <PasajeCitado {...pasaje} alAbrir={alAbrir === null ? null : () => salir(alAbrir)} />;
}

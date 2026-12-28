// Lista de peticiones. Pantalla pura: recibe datos y devuelve acciones.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Insignia } from '@shared/components/Insignia';
import { Lista } from '@shared/components/Lista';
import { PantallaBase } from '@shared/components/PantallaBase';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { Texto } from '@shared/components/Texto';
import type { Sitio } from '@shared/components/sitio';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

import type { EstadoPeticion, Peticion } from '../models/peticion';
import { usePeticiones } from '../hooks/useOracion';

export interface PropsPantallaListaOracion {
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly alCrear: () => void;
  readonly alAbrir: (peticion: Peticion) => void;
}

/** Oliva es el color de las respuestas (Documento 3). */
const TINTES: Readonly<Record<EstadoPeticion, NombreTinte>> = {
  active: 'acento',
  answered: 'oliva',
  archived: 'neutro',
};

export function PantallaListaOracion({ sitio, alCrear, alAbrir }: PropsPantallaListaOracion) {
  const { t } = useTranslation();
  const tema = useTema();
  const consulta = usePeticiones();

  if (consulta.isPending) {
    return <PantallaBase titulo={t('oracion.titulo')} mensajeCargando={t('oracion.cargando')} />;
  }

  if (consulta.isLoadingError) {
    return (
      <PantallaBase titulo={t('oracion.titulo')}>
        <ErrorDePantalla alReintentar={() => void consulta.refetch()} />
      </PantallaBase>
    );
  }

  const { peticiones, ilegibles } = consulta.data;

  return (
    <PantallaBase
      titulo={t('oracion.titulo')}
      descripcion={t('oracion.descripcion')}
      accion={{ etiqueta: t('oracion.nueva'), icono: 'anadir', alPulsar: alCrear }}
    >
      <Lista
        data={peticiones}
        sitio={sitio}
        keyExtractor={(peticion) => peticion.id}
        ListHeaderComponent={
          ilegibles > 0 ? (
            <View style={{ marginBottom: tema.espaciado.md }}>
              <Aviso texto={t('oracion.ilegibles', { count: ilegibles })} />
            </View>
          ) : null
        }
        ListEmptyComponent={<EstadoVacio icono="oracion" mensaje={t('oracion.sinPeticiones')} />}
        renderItem={({ item }) => (
          <TarjetaPulsable etiqueta={item.titulo} alPulsar={() => alAbrir(item)}>
            <Texto nivel="subtitulo">{item.titulo}</Texto>
            {item.detalle.length === 0 ? null : (
              <Texto nivel="texto" tono="secundario" numberOfLines={2}>
                {item.detalle}
              </Texto>
            )}
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: tema.espaciado.sm,
                marginTop: tema.espaciado.sm,
              }}
            >
              <Insignia tinte={TINTES[item.estado]} texto={t(`oracion.estados.${item.estado}`)} />
              {item.categoria === null ? null : (
                <Insignia texto={t(`oracion.categorias.${item.categoria}`)} />
              )}
            </View>
          </TarjetaPulsable>
        )}
      />
    </PantallaBase>
  );
}

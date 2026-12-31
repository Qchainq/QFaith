// Cronología del Memorial. Pantalla pura.
//
// Se lee de lo último a lo primero, y los años se dicen en cuanto no es el que corre: «dic»
// a secas sería este. Los que no tienen fecha van en su propio tramo al final, nunca
// repartidos en un año que nadie eligió.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { ALTO_DE_PIEDRAS, Piedras } from '@shared/components/dibujos/Piedras';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Lista } from '@shared/components/Lista';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import type { Sitio } from '@shared/components/sitio';
import { diaDe } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

import { Recuerdo } from '../components/Recuerdo';
import type { Memorial } from '../models/memorial';
import type { TramoCronologia } from '../use-cases/gestionMemoriales';

/** Lo que dejan las piedras para el título, en un teléfono de los estrechos. */
const LIBRE = 160;

export interface PropsPantallaMemorial {
  readonly tramos: readonly TramoCronologia[];
  readonly ilegibles: number;
  readonly soloFavoritos: boolean;
  /** Cómo se llama la petición de la que nació uno, si todavía está. */
  readonly peticionDe?: ((id: string) => string | undefined) | undefined;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly cargando?: boolean;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly alCrear: () => void;
  readonly alAbrir: (memorial: Memorial) => void;
  readonly alAlternarFavorito: (id: string) => void;
  readonly alFiltrar: (soloFavoritos: boolean) => void;
}

export function PantallaMemorial({
  tramos,
  ilegibles,
  soloFavoritos,
  peticionDe,
  fallo = null,
  cargando = false,
  sitio,
  alCrear,
  alAbrir,
  alAlternarFavorito,
  alFiltrar,
}: PropsPantallaMemorial) {
  const { t } = useTranslation();
  const { espaciado } = useTema();

  const esteAno = diaDe(new Date().toISOString()).slice(0, 4);
  const cuantos = tramos.reduce((suma, { memoriales }) => suma + memoriales.length, 0);
  const todosDeEsteAno = tramos.every(({ ano }) => ano === esteAno);

  return (
    <PantallaBase
      titulo={t('memorial.titulo')}
      descripcion={t('memorial.descripcion')}
      dibujo={{ alto: ALTO_DE_PIEDRAS, pintado: <Piedras />, libre: LIBRE }}
      fallo={fallo}
      {...(cargando ? { mensajeCargando: t('memorial.cargando') } : {})}
      botones={
        cargando || (cuantos === 0 && !soloFavoritos)
          ? []
          : [
              {
                etiqueta: t('memorial.soloFavoritos'),
                icono: soloFavoritos ? 'favoritoLleno' : 'favorito',
                puesto: soloFavoritos,
                alPulsar: () => alFiltrar(!soloFavoritos),
              },
            ]
      }
    >
      {cargando ? undefined : (
        <Lista
          separacion="lg"
          data={tramos}
          sitio={sitio}
          keyExtractor={(tramo) => tramo.ano ?? 'sin-fecha'}
          alPrincipio={
            ilegibles > 0 ? <Aviso texto={t('memorial.ilegibles', { count: ilegibles })} /> : null
          }
          ListEmptyComponent={
            soloFavoritos ? (
              <EstadoVacio
                loTuyo
                icono="favorito"
                tinte="dorado"
                titulo={t('memorial.sinFavoritosTitulo')}
                mensaje={t('memorial.sinFavoritos')}
              >
                <Boton
                  variante="secundario"
                  etiqueta={t('memorial.verTodos')}
                  onPress={() => alFiltrar(false)}
                />
              </EstadoVacio>
            ) : (
              <EstadoVacio
                loTuyo
                icono="memorial"
                tinte="dorado"
                titulo={t('memorial.sinMemorialesTitulo')}
                mensaje={t('memorial.sinMemoriales')}
              >
                <Boton color="dorado" etiqueta={t('memorial.escribir')} onPress={alCrear} />
              </EstadoVacio>
            )
          }
          ListFooterComponent={
            cuantos === 0 || soloFavoritos ? null : (
              <Texto
                nivel="lectura"
                serif
                tono="secundario"
                style={{
                  textAlign: 'center',
                  alignSelf: 'center',
                  maxWidth: 300,
                  marginTop: espaciado.lg,
                  marginBottom: espaciado.md,
                }}
              >
                {t(todosDeEsteAno ? 'memorial.deEsteAno' : 'memorial.enTotal', { count: cuantos })}
              </Texto>
            )
          }
          renderItem={({ item: tramo }) => (
            <View style={{ gap: espaciado.sm + espaciado.xs }}>
              {tramo.ano === esteAno ? null : (
                <Texto nivel="tituloSecundario" serif accessibilityRole="header">
                  {tramo.ano ?? t('memorial.sinFecha')}
                </Texto>
              )}
              {tramo.memoriales.map((memorial, posicion) => (
                <Recuerdo
                  key={memorial.id}
                  memorial={memorial}
                  peticion={
                    memorial.peticionId === null ? undefined : peticionDe?.(memorial.peticionId)
                  }
                  esElUltimo={posicion === tramo.memoriales.length - 1}
                  alAbrir={() => alAbrir(memorial)}
                  alAlternarFavorito={() => alAlternarFavorito(memorial.id)}
                />
              ))}
            </View>
          )}
        />
      )}
    </PantallaBase>
  );
}

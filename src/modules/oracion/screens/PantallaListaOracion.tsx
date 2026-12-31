// Las peticiones: por lo que se está orando, lo que ya tuvo respuesta y lo que se guardó
// aparte. Pantalla pura: recibe datos y devuelve acciones.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Atajo } from '@shared/components/Atajo';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Lista } from '@shared/components/Lista';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Segmentos } from '@shared/components/Segmentos';
import type { Sitio } from '@shared/components/sitio';
import { TarjetaDestacada } from '@shared/components/TarjetaDestacada';
import { useTema } from '@shared/theme/ProveedorTema';

import { TarjetaDePeticiones } from '../components/TarjetaDePeticiones';
import { usePeticiones } from '../hooks/useOracion';
import { ESTADOS_PETICION, type EstadoPeticion, type Peticion } from '../models/peticion';

/** Las que caben en una tarjeta. Con más, otra: pintarlas todas de una vez se notaría. */
const EN_UNA_TARJETA = 25;

export interface PropsPantallaListaOracion {
  readonly estado: EstadoPeticion;
  readonly alVerEstado: (estado: EstadoPeticion) => void;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  /** Cuántos recuerdos del Memorial nacieron de una petición. */
  readonly enMemorial?: number;
  readonly alVerMemorial?: (() => void) | undefined;
  readonly alCrear: () => void;
  readonly alAbrir: (peticion: Peticion) => void;
  /** Empieza a orar por ellas, una a una. */
  readonly alOrar: (peticiones: readonly Peticion[]) => void;
  /** Lleva a la búsqueda. */
  readonly alBuscar?: (() => void) | undefined;
}

export function PantallaListaOracion({
  estado,
  alVerEstado,
  sitio,
  enMemorial = 0,
  alVerMemorial,
  alCrear,
  alAbrir,
  alOrar,
  alBuscar,
}: PropsPantallaListaOracion) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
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

  const { peticiones: todas, ilegibles } = consulta.data;
  const peticiones = todas.filter((peticion) => peticion.estado === estado);
  const tarjetas = Array.from({ length: Math.ceil(peticiones.length / EN_UNA_TARJETA) }, (_, i) =>
    peticiones.slice(i * EN_UNA_TARJETA, (i + 1) * EN_UNA_TARJETA),
  );
  const conOrar = estado === 'active' && peticiones.length > 0;
  // Sin ninguna no hay pestañas: se estuviera donde se estuviera, es empezar.
  const vacia = todas.length === 0 ? 'active' : estado;

  return (
    <PantallaBase
      titulo={t('oracion.titulo')}
      // Sin ninguna escrita no hay nada que buscar ni que separar.
      botones={
        todas.length === 0 || alBuscar === undefined
          ? []
          : [{ icono: 'buscar', etiqueta: t('oracion.buscar'), alPulsar: alBuscar }]
      }
      bajoElTitulo={
        todas.length === 0 ? null : (
          <Segmentos
            nombre={t('oracion.cuales.titulo')}
            opciones={ESTADOS_PETICION.map((valor) => ({
              valor,
              etiqueta: t(`oracion.cuales.${valor}`),
            }))}
            valor={estado}
            alElegir={alVerEstado}
          />
        )
      }
    >
      <Lista
        // Otras que ver es otra lista, que empieza por arriba.
        key={estado}
        data={tarjetas}
        sitio={sitio}
        keyExtractor={([primera]) => primera?.id ?? ''}
        alPrincipio={
          ilegibles === 0 && !conOrar ? null : (
            <View style={{ gap: espaciado.md }}>
              {ilegibles === 0 ? null : (
                <Aviso texto={t('oracion.ilegibles', { count: ilegibles })} />
              )}
              {conOrar ? (
                <TarjetaDestacada
                  titulo={t('oracion.orarAhora')}
                  detalle={t('oracion.unaAUna', { count: peticiones.length })}
                  alPulsar={() => alOrar(peticiones)}
                />
              ) : null}
            </View>
          )
        }
        ListEmptyComponent={
          <EstadoVacio
            loTuyo
            icono={vacia === 'answered' ? 'memorial' : 'oracion'}
            tinte={vacia === 'answered' ? 'dorado' : 'arcilla'}
            mensaje={t(todas.length === 0 ? 'oracion.sinPeticiones' : `oracion.vacias.${estado}`)}
          >
            {vacia === 'active' ? (
              <Boton icono="anadir" etiqueta={t('oracion.nueva')} onPress={alCrear} />
            ) : null}
          </EstadoVacio>
        }
        renderItem={({ item }) => <TarjetaDePeticiones peticiones={item} alAbrir={alAbrir} />}
        ListFooterComponent={
          enMemorial === 0 || alVerMemorial === undefined || estado === 'archived' ? null : (
            <View style={{ marginTop: espaciado.md }}>
              <Atajo
                icono="memorial"
                tinte="dorado"
                texto={t('oracion.enMemorial', { count: enMemorial })}
                alPulsar={alVerMemorial}
              />
            </View>
          )
        }
      />
    </PantallaBase>
  );
}

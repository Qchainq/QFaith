// Donde se viene a orar. Lo primero es eso, haya algo apuntado o no; después, las peticiones: por
// lo que se está orando, lo que ya tuvo respuesta y lo que se guardó aparte.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Atajo } from '@shared/components/Atajo';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Lista } from '@shared/components/Lista';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Segmentos } from '@shared/components/Segmentos';
import type { Sitio } from '@shared/components/sitio';
import { TarjetaDestacada } from '@shared/components/TarjetaDestacada';
import { useTema } from '@shared/theme/ProveedorTema';

import { TarjetaDePeticiones } from '../components/TarjetaDePeticiones';
import { usePeticiones } from '../hooks/useOracion';
import type { OracionDeHoy } from '../hooks/useOracionDeHoy';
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
  /** La que se propone hoy a quien ora con una guía. */
  readonly oracionDeHoy: OracionDeHoy;
  readonly alOrarConGuia: () => void;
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
  oracionDeHoy,
  alOrarConGuia,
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
  // Por las activas, se esté mirando lo que se esté mirando.
  const activas = todas.filter((peticion) => peticion.estado === 'active');
  const conGuia = t(`camino.oracion.${oracionDeHoy.tema}.detalle`);
  // Sin ninguna no hay pestañas: se estuviera donde se estuviera, es empezar.
  const sinNinguna = todas.length === 0;
  const vacia = sinNinguna ? 'active' : estado;

  return (
    <PantallaBase
      titulo={t('oracion.titulo')}
      descripcion={t('explorar.paraQue.oracion')}
      // Sin ninguna escrita no hay nada que buscar ni que separar.
      botones={
        sinNinguna || alBuscar === undefined
          ? []
          : [{ icono: 'buscar', etiqueta: t('oracion.buscar'), alPulsar: alBuscar }]
      }
    >
      <Lista
        data={tarjetas}
        sitio={sitio}
        keyExtractor={([primera]) => primera?.id ?? ''}
        alPrincipio={
          <View style={{ gap: espaciado.md }}>
            {ilegibles === 0 ? null : (
              <Aviso texto={t('oracion.ilegibles', { count: ilegibles })} />
            )}
            {activas.length === 0 ? (
              <TarjetaDestacada
                titulo={t('oracion.orarAhora')}
                detalle={conGuia}
                alPulsar={alOrarConGuia}
              />
            ) : (
              <>
                <TarjetaDestacada
                  titulo={t('oracion.orarAhora')}
                  detalle={t('oracion.unaAUna', { count: activas.length })}
                  alPulsar={() => alOrar(activas)}
                />
                <GrupoFilas>
                  <Fila
                    icono="oracion"
                    tinte="arcilla"
                    titulo={t('oracion.conGuia')}
                    detalle={conGuia}
                    alPulsar={alOrarConGuia}
                  />
                </GrupoFilas>
              </>
            )}
            {sinNinguna ? null : (
              <View style={{ marginTop: espaciado.sm }}>
                <Seccion
                  titulo={t('oracion.tuyas')}
                  accion={{ etiqueta: t('oracion.nueva'), icono: 'anadir', alPulsar: alCrear }}
                >
                  <Segmentos
                    nombre={t('oracion.cuales.titulo')}
                    opciones={ESTADOS_PETICION.map((valor) => ({
                      valor,
                      etiqueta: t(`oracion.cuales.${valor}`),
                    }))}
                    valor={estado}
                    alElegir={alVerEstado}
                  />
                </Seccion>
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          <EstadoVacio
            loTuyo
            icono={vacia === 'answered' ? 'memorial' : 'oracion'}
            tinte={vacia === 'answered' ? 'dorado' : 'arcilla'}
            mensaje={t(sinNinguna ? 'oracion.sinPeticiones' : `oracion.vacias.${estado}`)}
          >
            {sinNinguna ? (
              <Boton
                variante="secundario"
                icono="anadir"
                etiqueta={t('oracion.nueva')}
                onPress={alCrear}
              />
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

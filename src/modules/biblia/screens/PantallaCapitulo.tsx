// Leer un capítulo y escribir notas sobre él.
//
// Las dos naturalezas del módulo conviven en esta pantalla: arriba el texto
// público, abajo lo que la persona escribe, que sí es suyo y va cifrado. El
// aviso lo dice explícitamente para que no haya confusión sobre qué se
// guarda con qué.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { BotonDeSalida } from '@shared/components/BotonDeSalida';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useIntento, type CargaFallida } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import {
  ESTILOS_SUBRAYADO,
  subrayadosDe,
  type EstiloSubrayado,
  type NotaBiblica,
  type Subrayado,
  type Versiculo,
} from '../models/biblia';

export interface PropsPantallaCapitulo {
  readonly nombreLibro: string;
  readonly capitulo: number;
  readonly versiculos: readonly Versiculo[];
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  readonly notas: readonly NotaBiblica[];
  readonly subrayados?: readonly Subrayado[];
  /** Las notas o las marcas propias que no se han podido abrir. */
  readonly sinLoMio?: CargaFallida | null;
  readonly cargando?: boolean;
  readonly error?: boolean;
  readonly guardando?: boolean;
  readonly alGuardarNota: (texto: string) => Promise<void>;
  readonly alEliminarNota: (id: string) => void;
  readonly alSubrayar?: (versiculo: number, estilo: EstiloSubrayado) => void;
  readonly alQuitarSubrayado?: (id: string) => void;
  /** Guardar por dónde va. `marcadorId` es null cuando aún no está marcado. */
  readonly alMarcar?: () => void;
  readonly marcadorId?: string | null;
  readonly alQuitarMarcador?: (id: string) => void;
  readonly alVolver: () => void;
  readonly alReintentar?: () => void;
}

export function PantallaCapitulo({
  nombreLibro,
  capitulo,
  versiculos,
  fallo = null,
  notas,
  subrayados = [],
  sinLoMio = null,
  cargando = false,
  error = false,
  guardando = false,
  alGuardarNota,
  alEliminarNota,
  alSubrayar,
  alQuitarSubrayado,
  alMarcar,
  marcadorId = null,
  alQuitarMarcador,
  alVolver,
  alReintentar,
}: PropsPantallaCapitulo) {
  const { t } = useTranslation();
  const tema = useTema();
  const [nota, setNota] = useState('');
  const { error: errorNota, intentar } = useIntento();
  // Qué versículo tiene abierta la paleta. Uno cada vez: dos abiertas a la vez
  // taparían el texto, que es lo que se ha venido a leer.
  const [eligiendo, setEligiendo] = useState<number | null>(null);

  const titulo = `${nombreLibro} ${capitulo}`;

  if (cargando) {
    return (
      <PantallaBase
        titulo={titulo}
        mensajeCargando={t('biblia.cargandoCapitulo')}
        alVolver={alVolver}
      />
    );
  }

  if (error) {
    return (
      <PantallaBase titulo={titulo} alVolver={alVolver}>
        <ErrorDePantalla
          mensaje={t('biblia.sinConexion')}
          {...(alReintentar === undefined ? {} : { alReintentar })}
        />
      </PantallaBase>
    );
  }

  const guardar = () =>
    intentar(async () => {
      await alGuardarNota(nota);
      setNota('');
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={titulo}
      alVolver={alVolver}
      sinGuardar={nota.trim().length > 0}
      fallo={fallo}
    >
      <Desplazable separacion="lg">
        <View style={{ gap: tema.espaciado.sm }}>
          {versiculos.map((versiculo) => {
            const encima = subrayadosDe(subrayados, versiculo.numero);
            // El último que marcó queda arriba, como con dos rotuladores sobre
            // papel; los de debajo se siguen viendo porque son translúcidos.
            const ultimo = encima[encima.length - 1];
            const fondo =
              ultimo === undefined || ultimo.estilo === 'subrayado'
                ? undefined
                : tema.colores.subrayados[ultimo.estilo];

            return (
              <View key={versiculo.numero}>
                <Texto
                  nivel="lectura"
                  espiritual
                  onPress={
                    alSubrayar === undefined
                      ? undefined
                      : () => setEligiendo(eligiendo === versiculo.numero ? null : versiculo.numero)
                  }
                  style={{
                    ...(fondo === undefined ? {} : { backgroundColor: fondo }),
                    ...(ultimo?.estilo === 'subrayado'
                      ? { textDecorationLine: 'underline' as const }
                      : {}),
                  }}
                >
                  <Texto nivel="pie" tono="acento">{`${versiculo.numero}  `}</Texto>
                  {versiculo.texto}
                </Texto>

                {eligiendo === versiculo.numero && alSubrayar !== undefined && (
                  <View
                    style={{
                      flexDirection: 'row',
                      flexWrap: 'wrap',
                      gap: tema.espaciado.xs,
                      marginTop: tema.espaciado.xs,
                    }}
                  >
                    {ESTILOS_SUBRAYADO.map((estilo) => (
                      <Boton
                        key={estilo}
                        variante="texto"
                        etiqueta={t(`biblia.marcas.estilos.${estilo}`)}
                        onPress={() => {
                          alSubrayar(versiculo.numero, estilo);
                          setEligiendo(null);
                        }}
                      />
                    ))}
                    {encima.map((subrayado) =>
                      alQuitarSubrayado === undefined ? null : (
                        <Boton
                          key={subrayado.id}
                          variante="texto"
                          etiqueta={t('biblia.marcas.quitarSubrayado')}
                          onPress={() => {
                            alQuitarSubrayado(subrayado.id);
                            setEligiendo(null);
                          }}
                        />
                      ),
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {/* Guardar dónde va se ofrece al final del capítulo, que es donde uno
            para de leer. Arriba sería un botón estorbando mientras se lee. */}
        {alMarcar === undefined ? null : marcadorId === null ? (
          <Boton
            variante="secundario"
            icono="memorial"
            etiqueta={t('biblia.marcas.marcar')}
            onPress={alMarcar}
          />
        ) : (
          <Boton
            variante="texto"
            etiqueta={t('biblia.marcas.quitarMarcador')}
            onPress={() => alQuitarMarcador?.(marcadorId)}
          />
        )}

        <Seccion titulo={t('biblia.misNotas')} descripcion={t('biblia.notaPrivada')}>
          <AvisoDeCarga carga={sinLoMio} />
          {notas.length === 0 && sinLoMio === null ? (
            <Texto nivel="nota" tono="secundario">
              {t('biblia.sinNotas')}
            </Texto>
          ) : (
            notas.map((item) => (
              <Superficie key={item.id}>
                <Texto nivel="texto">{item.texto}</Texto>
                <Boton
                  variante="texto"
                  destructivo
                  etiqueta={t('biblia.eliminarNota')}
                  onPress={() => alEliminarNota(item.id)}
                />
              </Superficie>
            ))
          )}

          <CampoTexto
            etiqueta={t('biblia.campoNota')}
            value={nota}
            onChangeText={setNota}
            multiline
            numberOfLines={4}
            autoCapitalize="sentences"
          />
          {errorNota === null ? null : <Aviso clase="error" texto={t(errorNota)} />}
          <Boton
            etiqueta={t('biblia.guardarNota')}
            onPress={() => void guardar()}
            cargando={guardando}
          />
        </Seccion>

        <BotonDeSalida variante="texto" etiqueta={t('biblia.volverALibros')} onPress={alVolver} />
      </Desplazable>
    </PantallaBase>
  );
}

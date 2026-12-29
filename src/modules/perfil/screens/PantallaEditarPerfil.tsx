// Editar los datos de la cuenta. Pantalla pura.
//
// La zona horaria no está: los avisos suenan con el reloj del teléfono, viaje a donde
// viaje, y un campo que no cambia nada promete lo que no hace.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, View } from 'react-native';

import { cajaDeCampo } from '@shared/components/cajaDeCampo';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { Icono } from '@shared/components/Icono';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Pulsable } from '@shared/components/Pulsable';
import { Rotulo } from '@shared/components/Rotulo';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { useHayCambios } from '@shared/navigation/salida';
import { useTema } from '@shared/theme/ProveedorTema';

import { ElegirPais } from '../components/ElegirPais';
import { IDIOMAS, type BorradorPerfil, type Idioma, type Perfil } from '../models/perfil';

export interface PropsPantallaEditarPerfil {
  readonly perfil: Perfil;
  readonly guardando?: boolean;
  /** Con el perfil que se veía al empezar: es contra lo que se compara. */
  readonly alGuardar: (borrador: BorradorPerfil, visto: Perfil) => Promise<void>;
  readonly alCancelar: () => void;
}

export function PantallaEditarPerfil({
  perfil,
  guardando = false,
  alGuardar,
  alCancelar,
}: PropsPantallaEditarPerfil) {
  const { t } = useTranslation();
  const tema = useTema();

  // Los campos se rellenan una vez, así que lo visto es lo de ese momento
  // aunque después llegue algo de otro dispositivo.
  const [visto] = useState(perfil);
  const [nombre, setNombre] = useState(visto.nombre ?? '');
  const [idioma, setIdioma] = useState<Idioma>(visto.idioma);
  const [pais, setPais] = useState(visto.pais);
  const [ano, setAno] = useState(visto.anoNacimiento?.toString() ?? '');
  const [eligiendoPais, setEligiendoPais] = useState(false);
  const { error, intentar } = useIntento();
  const sinGuardar = useHayCambios({ nombre, idioma, pais, ano });

  const guardar = () =>
    intentar(
      () =>
        alGuardar(
          {
            nombre: nombre.trim().length === 0 ? null : nombre,
            idioma,
            pais,
            // Un año vacío es «no lo digo», no un cero. El esquema solo guarda el
            // año porque la fecha completa no hace falta para nada.
            anoNacimiento: ano.trim().length === 0 ? null : Number(ano),
          },
          visto,
        ),
      'errores.guardar',
    );

  const elPais =
    pais === null
      ? t('perfil.paisSinDecir')
      : t(`perfil.paises.${pais}`, {
          // Uno que todavía no está en la lista de esta versión.
          defaultValue: pais,
        });

  return (
    <PantallaBase
      titulo={t('perfil.editar')}
      forma="formulario"
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
      fallo={error}
      guardar={{
        etiqueta: t('perfil.guardar'),
        alPulsar: () => void guardar(),
        cargando: guardando,
      }}
      encima={
        eligiendoPais
          ? {
              titulo: t('perfil.campoPais'),
              alCerrar: () => setEligiendoPais(false),
              contenido: (
                <ElegirPais
                  valor={pais}
                  alElegir={(elegido) => {
                    setPais(elegido);
                    setEligiendoPais(false);
                  }}
                />
              ),
            }
          : null
      }
    >
      <Desplazable separacion="ml">
        <CampoTexto
          etiqueta={t('perfil.campoNombre')}
          value={nombre}
          onChangeText={setNombre}
          autoCapitalize="words"
        />
        <Opciones
          titulo={t('perfil.idioma.titulo')}
          opciones={IDIOMAS.map((valor) => ({ valor, etiqueta: t(`perfil.idioma.${valor}`) }))}
          valor={idioma}
          alElegir={setIdioma}
        />
        <View style={{ gap: tema.espaciado.sm - 2 }}>
          <Rotulo texto={t('perfil.campoPais')} opcional />
          <Pulsable
            onPress={() => {
              Keyboard.dismiss();
              setEligiendoPais(true);
            }}
            accessibilityLabel={`${t('perfil.campoPais')}: ${elPais}`}
            estiloInterior={[
              cajaDeCampo(tema, 'normal'),
              { flexDirection: 'row', alignItems: 'center', gap: tema.espaciado.sm },
            ]}
          >
            <Texto tono={pais === null ? 'tenue' : 'principal'} style={{ flex: 1 }}>
              {elPais}
            </Texto>
            <Icono nombre="desplegar" color={tema.colores.acento} tamano={20} />
          </Pulsable>
        </View>
        <CampoTexto
          etiqueta={t('perfil.campoAnoNacimiento')}
          opcional
          placeholder={t('perfil.anoEjemplo')}
          value={ano}
          onChangeText={setAno}
          keyboardType="number-pad"
          maxLength={4}
        />
      </Desplazable>
    </PantallaBase>
  );
}

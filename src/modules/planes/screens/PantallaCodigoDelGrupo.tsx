// «Tengo un código»: encuentra la lectura a la que alguien ha invitado. Pantalla pura.
//
// Encontrarla no une a nadie: se abre su ficha, y ahí se decide.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';
import { LARGO_DEL_CODIGO } from '@shared/services/supabase/repositorioLecturaEnGrupo';
import { useTema } from '@shared/theme/ProveedorTema';

/** Se puede dictar con espacios o guiones: «ABCD-EF23». */
const HUECOS = 4;

export interface PropsPantallaCodigoDelGrupo {
  /** El que ya se había escrito. */
  readonly escrito?: string | undefined;
  readonly buscando: boolean;
  /** Clave de i18n de lo último que no salió. */
  readonly fallo: string | null;
  /** Lo que se ha encontrado, si no ha sido la lectura. */
  readonly resultado:
    | { readonly clase: 'noExiste' }
    | {
        readonly clase: 'otraIglesia';
        readonly iglesia: string;
        readonly codigoDeIglesia: string;
      }
    | null;
  readonly alBuscar: (codigo: string) => void;
  /** Al corregirlo, lo que se dijo del anterior ya no vale. */
  readonly alCambiar: () => void;
  readonly alIrALaIglesia?: (() => void) | undefined;
  readonly alVolver: () => void;
}

export function PantallaCodigoDelGrupo({
  escrito = '',
  buscando,
  fallo,
  resultado,
  alBuscar,
  alCambiar,
  alIrALaIglesia,
  alVolver,
}: PropsPantallaCodigoDelGrupo) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const [codigo, setCodigo] = useState(escrito);
  const letras = codigo.replace(/[^A-Za-z0-9]/g, '');
  const completo = letras.length === LARGO_DEL_CODIGO;
  const buscar = (): void => {
    if (completo && !buscando) alBuscar(letras.toUpperCase());
  };
  return (
    <PantallaBase
      forma="clara"
      titulo={t('planes.grupo.codigo.titulo')}
      descripcion={t('planes.grupo.codigo.detalle')}
      sinPestanas
      seCierra
      alVolver={alVolver}
      fallo={fallo}
      pie={
        <Boton
          etiqueta={t('planes.grupo.codigo.buscar')}
          deshabilitado={!completo}
          cargando={buscando}
          onPress={buscar}
        />
      }
    >
      <Desplazable separacion="lg">
        {/* Encima, como lo que falla: debajo del campo, con la letra grande, no se vería. */}
        {resultado?.clase === 'otraIglesia' ? (
          <Aviso
            tinte="arcilla"
            icono="iglesia"
            titulo={t('planes.grupo.codigo.otraIglesia', { iglesia: resultado.iglesia })}
            texto={t('planes.grupo.codigo.otraIglesiaTexto', {
              codigo: resultado.codigoDeIglesia,
            })}
          >
            {alIrALaIglesia === undefined ? null : (
              <View style={{ marginTop: espaciado.sm }}>
                <Boton
                  variante="secundario"
                  compacto
                  etiqueta={t('planes.grupo.sinIglesia.ir')}
                  onPress={alIrALaIglesia}
                />
              </View>
            )}
          </Aviso>
        ) : null}
        <CampoTexto
          etiqueta={t('planes.grupo.codigo.campo')}
          ayuda={t('planes.grupo.codigo.ayuda')}
          value={codigo}
          onChangeText={(escrito) => {
            setCodigo(escrito.toUpperCase());
            alCambiar();
          }}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          autoFocus
          maxLength={LARGO_DEL_CODIGO + HUECOS}
          returnKeyType="search"
          onSubmitEditing={buscar}
          {...(resultado?.clase === 'noExiste' ? { error: t('planes.grupo.codigo.noExiste') } : {})}
        />
      </Desplazable>
    </PantallaBase>
  );
}

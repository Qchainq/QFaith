// Lo que hay que saber de una iglesia en la que todavía no se está, o ya no.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { useTema } from '@shared/theme/ProveedorTema';

import type { Membresia } from '../models/iglesia';

export interface PropsSuSituacion {
  readonly membresia: Membresia;
  readonly trabajando: boolean;
  readonly alRetirar: () => void;
}

export function SuSituacion({ membresia: { estado }, trabajando, alRetirar }: PropsSuSituacion) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const pendiente = estado === 'pending';
  return (
    <Aviso
      tinte={pendiente ? 'dorado' : 'azul'}
      icono={pendiente ? 'historial' : 'aviso'}
      titulo={t(pendiente ? 'iglesia.esperando' : 'iglesia.estados.inactive')}
      texto={t(pendiente ? 'iglesia.solicitudEnviada' : 'iglesia.fuera')}
    >
      <Boton
        compacto
        variante="secundario"
        color={pendiente ? 'dorado' : 'azul'}
        etiqueta={t(pendiente ? 'iglesia.retirarSolicitud' : 'iglesia.quitarDeAqui')}
        onPress={alRetirar}
        deshabilitado={trabajando}
        estilo={{ marginTop: espaciado.sm, marginLeft: -espaciado.md, alignSelf: 'flex-start' }}
      />
    </Aviso>
  );
}

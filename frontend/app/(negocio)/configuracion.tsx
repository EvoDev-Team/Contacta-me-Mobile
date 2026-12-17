import React from 'react';
import { Redirect } from 'expo-router';
import ConfigNegocio from '../../components/Config/configNegocio';
import { useAuthStore } from '../../store/useAuthStore';
import { puede } from '../../utils/roles';

export default function ConfiguracionScreen() {
  const { rol } = useAuthStore();

  if (!puede(rol, 'configuracion_negocio')) {
    return <Redirect href="/inicio" />;
  }

  return <ConfigNegocio />;
}

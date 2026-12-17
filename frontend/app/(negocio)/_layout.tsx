import React from 'react';
import { Redirect, Stack } from 'expo-router';
import { FondoManager } from '../../ui/Fondo';
import { useAuthStore } from '../../store/useAuthStore';
import { homePorRol } from '../../utils/roles';

export default function NegocioLayout() {
  const { token, rol } = useAuthStore();

  if (!token) {
    return <Redirect href="/login" />;
  }

  if (!(rol === 'dueno' || rol === 'empleado' || rol === 'admin')) {
    return <Redirect href={homePorRol(rol)} />;
  }

  return (
    <FondoManager tipoFondo="pattern-light">
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }} />
    </FondoManager>
  );
}

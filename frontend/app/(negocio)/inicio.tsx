import React from 'react';
import { Redirect } from 'expo-router';
import HomeNegocio from '../../components/Negocio/homeNegocio';
import { useAuthStore } from '../../store/useAuthStore';

export default function InicioScreen() {
  const { rol } = useAuthStore();

  if (rol === 'admin') {
    return <Redirect href="/admin" />;
  }

  return <HomeNegocio />;
}

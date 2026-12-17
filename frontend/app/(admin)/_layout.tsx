import React from 'react';
import { Redirect, Stack } from 'expo-router';
import { useAuthStore } from '../../store/useAuthStore';
import { homePorRol } from '../../utils/roles';

export default function AdminLayout() {
  const { token, rol } = useAuthStore();

  if (!token) {
    return <Redirect href="/login" />;
  }

  if (rol !== 'admin') {
    return <Redirect href={homePorRol(rol)} />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}

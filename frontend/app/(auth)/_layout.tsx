import { Redirect, Stack } from 'expo-router';
import { useAuthStore } from '../../store/useAuthStore';
import { homePorRol } from '../../utils/roles';

export default function AuthLayout() {
  const { token, rol } = useAuthStore();

  if (token) {
    return <Redirect href={homePorRol(rol)} />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}

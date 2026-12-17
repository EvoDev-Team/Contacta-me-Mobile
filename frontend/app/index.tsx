import { Redirect } from 'expo-router';
import { useAuthStore } from '../store/useAuthStore';
import { homePorRol } from '../utils/roles';

export default function Index() {
  const { token, rol } = useAuthStore();

  if (!token) {
    return <Redirect href="/login" />;
  }

  return <Redirect href={homePorRol(rol)} />;
}

import * as SecureStore from 'expo-secure-store';

const SESSION_KEY = 'circle_sesion_v1';

export interface SesionPersistida {
  token: string | null;
  refreshToken: string | null;
  userName: string;
  rol: string;
  negocioName: string;
  sucursalName: string;
  negocioId: number | null;
  sucursalId: number | null;
}

export const guardarSesion = async (sesion: SesionPersistida): Promise<void> => {
  try {
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(sesion));
  } catch (error) {
    console.warn('No se pudo persistir la sesión con SecureStore:', error);
  }
};

export const leerSesion = async (): Promise<SesionPersistida | null> => {
  try {
    const raw = await SecureStore.getItemAsync(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SesionPersistida;
  } catch (error) {
    console.warn('No se pudo leer la sesión desde SecureStore:', error);
    return null;
  }
};

export const borrarSesion = async (): Promise<void> => {
  try {
    await SecureStore.deleteItemAsync(SESSION_KEY);
  } catch (error) {
    console.warn('No se pudo borrar la sesión de SecureStore:', error);
  }
};

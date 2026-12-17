import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';

import { useAuthStore } from '../../store/useAuthStore';
import { ButtonNeo } from '../../ui/Button';
import { IconPower } from '../../ui/Icons';

export default function ConfigNegocio() {
  const { negocioName, logout } = useAuthStore();

  const handleLogout = () => {
    logout();
    router.replace('/login');
  };

  return (
    <View style={styles.container}>

      <View style={styles.content}>
        <Text style={styles.title}>Ajustes de {negocioName}</Text>
        <Text style={styles.subtitle}>Aquí puedes administrar tu negocio y suscripciones.</Text>
      </View>

      <View style={styles.logoutContainer}>
        <ButtonNeo
          title="CERRAR SESIÓN"
          icon={<IconPower size={28} color="#ff003c" />}
          glowColor="#ff003c"
          isRectangular={true}
          onPress={handleLogout}
        />
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'space-between', paddingVertical: 50, paddingHorizontal: 20 },
  content: { flex: 1, alignItems: 'center', marginTop: 20, width: '100%' },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 10, textAlign: 'center', color: '#1e293b' },
  subtitle: { fontSize: 14, textAlign: 'center', marginBottom: 30, paddingHorizontal: 10, color: '#64748b' },
  logoutContainer: { width: '100%', alignItems: 'center', marginBottom: 20 }
});

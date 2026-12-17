import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { ButtonNeo } from '../../ui/Button';
import { IconPower } from '../../ui/Icons';
import { useAuthStore } from '../../store/useAuthStore';

export default function AjustesScreen() {
  const { userName, logout } = useAuthStore();

  const handleLogout = () => {
    logout();
    router.replace('/login');
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Ionicons name="settings-outline" size={56} color="#cbd5e1" />
        <Text style={styles.title}>Ajustes</Text>
        <Text style={styles.subtitle}>Sesión iniciada como {userName}</Text>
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
  content: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#1e293b' },
  subtitle: { fontSize: 14, color: '#64748b', textAlign: 'center' },
  logoutContainer: { width: '100%', alignItems: 'center', marginBottom: 20 },
});

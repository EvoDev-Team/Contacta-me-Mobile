import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/useAuthStore';

export default function PerfilScreen() {
  const { userName } = useAuthStore();

  return (
    <View style={styles.container}>
      <Ionicons name="person-circle-outline" size={64} color="#cbd5e1" />
      <Text style={styles.title}>Hola, {userName}</Text>
      <Text style={styles.subtitle}>Tu perfil de consumidor</Text>
      <Text style={styles.comingSoon}>Próximamente: puntos, sellos y más</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12, padding: 20 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#1e293b' },
  subtitle: { fontSize: 14, color: '#64748b' },
  comingSoon: { fontSize: 12, color: '#94a3b8', marginTop: 8, fontStyle: 'italic' },
});

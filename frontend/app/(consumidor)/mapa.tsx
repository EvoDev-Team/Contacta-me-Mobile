import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function MapaScreen() {
  return (
    <View style={styles.container}>
      <Ionicons name="map-outline" size={64} color="#cbd5e1" />
      <Text style={styles.title}>Mapa</Text>
      <Text style={styles.subtitle}>Próximamente: tiendas cercanas</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#1e293b' },
  subtitle: { fontSize: 14, color: '#64748b' },
});

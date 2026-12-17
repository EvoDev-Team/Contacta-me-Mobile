import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useFocusEffect, router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { consumidorService, NegocioDetalle } from '../../../features/consumidor/consumidorService';

export default function DetalleNegocio() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [detalle, setDetalle] = useState<NegocioDetalle | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const cargar = useCallback(async () => {
    if (!id) return;
    try {
      setIsLoading(true);
      const data = await consumidorService.obtenerDetalleNegocio(Number(id));
      setDetalle(data);
    } catch (error) {
      console.error('Error cargando negocio:', error);
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar])
  );

  if (isLoading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  if (!detalle) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#1e293b" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Negocio no encontrado</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#1e293b" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Negocio</Text>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <View style={styles.negocioCard}>
            <View style={styles.iconBox}>
              <Ionicons name="storefront" size={32} color="#0ea5e9" />
            </View>
            <Text style={styles.nombre}>{detalle.nombre}</Text>
            {detalle.descripcion && (
              <Text style={styles.descripcion}>{detalle.descripcion}</Text>
            )}
          </View>

          <Text style={styles.sectionTitle}>Sucursales</Text>

          {detalle.sucursales.map(s => (
            <View key={s.id} style={styles.sucursalCard}>
              <View style={styles.sucursalHeader}>
                <Ionicons name="location" size={18} color="#ef4444" />
                <Text style={styles.sucursalNombre}>{s.nombre}</Text>
              </View>
              <Text style={styles.sucursalDireccion}>
                {s.calle} {s.numero_exterior}, {s.colonia}, {s.ciudad}, {s.estado} - CP {s.codigo_postal}
              </Text>
              <View style={styles.ratingRow}>
                <Ionicons name="star" size={14} color="#f59e0b" />
                <Text style={styles.ratingText}>
                  {s.calificacion_promedio !== null ? s.calificacion_promedio.toFixed(1) : 'N/A'}
                </Text>
                <Text style={styles.resenasText}>({s.total_resenas} reseñas)</Text>
              </View>
            </View>
          ))}

          <View style={{ height: 60 }} />
        </ScrollView>
      </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 60, paddingBottom: 16, backgroundColor: 'rgba(255, 255, 255, 0.95)' },
  backButton: { padding: 8, borderRadius: 12, backgroundColor: '#f1f5f9', marginRight: 12 },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#0f172a' },
  content: { padding: 20 },
  negocioCard: { alignItems: 'center', backgroundColor: '#ffffff', borderRadius: 16, padding: 20, marginBottom: 20, borderWidth: 1, borderColor: '#e2e8f0' },
  iconBox: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#f0f9ff', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  nombre: { fontSize: 22, fontWeight: 'bold', color: '#0f172a', textAlign: 'center' },
  descripcion: { fontSize: 14, color: '#64748b', textAlign: 'center', marginTop: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 12 },
  sucursalCard: { backgroundColor: '#ffffff', borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  sucursalHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  sucursalNombre: { fontSize: 15, fontWeight: '700', color: '#1e293b' },
  sucursalDireccion: { fontSize: 13, color: '#64748b', lineHeight: 18, marginBottom: 8 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingText: { fontSize: 13, fontWeight: '700', color: '#1e293b' },
  resenasText: { fontSize: 12, color: '#94a3b8' },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});

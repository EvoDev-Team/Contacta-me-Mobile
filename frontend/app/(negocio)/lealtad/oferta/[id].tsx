import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useAuthStore } from '../../../../store/useAuthStore';
import lealtadService from '../../../../features/lealtad/lealtadService';
import WorkspaceOferta from '../../../../components/Lealtad/WorkspaceOferta';
import { OfertaFeedItem } from '../../../../components/Lealtad/OfertaCard';

export default function OfertaLealtadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { negocioId } = useAuthStore();
  const [oferta, setOferta] = useState<OfertaFeedItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const cargar = useCallback(async () => {
    if (!negocioId) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      const data = await lealtadService.obtenerDashboard(negocioId);
      const encontrada = (data.feed_items || []).find(
        (item: OfertaFeedItem) => item.type === 'oferta' && item.id_real === Number(id)
      );
      setOferta(encontrada || null);
    } catch (error) {
      console.error('Error al cargar la oferta de lealtad:', error);
      setOferta(null);
    } finally {
      setIsLoading(false);
    }
  }, [negocioId, id]);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar])
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color="#1e293b" />
        </TouchableOpacity>
        <View style={styles.headerTitles}>
          <Text style={styles.headerTitle}>Workspace</Text>
          <Text style={styles.headerSubtitle}>OFERTA</Text>
        </View>
        <View style={styles.placeholder} />
      </View>

      {isLoading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#3b82f6" />
          <Text style={styles.loaderText}>Cargando oferta...</Text>
        </View>
      ) : oferta ? (
        <WorkspaceOferta ofertaData={oferta} onRefrescar={() => { void cargar(); }} />
      ) : (
        <View style={styles.emptyContainer}>
          <Ionicons name="document-text-outline" size={48} color="#cbd5e1" />
          <Text style={styles.emptyText}>No se encontró la oferta.</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 50, paddingBottom: 20, backgroundColor: 'rgba(255, 255, 255, 0.95)', elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4 },
  backButton: { padding: 8, borderRadius: 12, backgroundColor: '#f1f5f9' },
  headerTitles: { alignItems: 'center' },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#0f172a' },
  headerSubtitle: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginTop: 2, color: '#2563eb' },
  placeholder: { width: 40 },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loaderText: { marginTop: 12, fontSize: 14, color: '#64748b', fontWeight: '500' },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingTop: 50 },
  emptyText: { marginTop: 10, fontSize: 15, color: '#94a3b8', fontWeight: '500' },
});

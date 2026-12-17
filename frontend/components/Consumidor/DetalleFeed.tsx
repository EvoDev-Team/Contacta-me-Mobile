import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Modal } from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { consumidorService, FeedItem } from '../../features/consumidor/consumidorService';
import MostrarQR from '../Lealtad/MostrarQR';

interface Props {
  id: number;
  tipo: 'oferta' | 'publicacion';
}

export default function DetalleFeed({ id, tipo }: Props) {
  const [item, setItem] = useState<FeedItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [mostrarQR, setMostrarQR] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await consumidorService.obtenerFeedConsumidor();
      const encontrado = data.feed_items.find(f => f.id_real === id && f.type === tipo);
      setItem(encontrado || null);
    } catch (error) {
      console.error('Error cargando detalle:', error);
    } finally {
      setIsLoading(false);
    }
  }, [id, tipo]);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar])
  );

  const handleReaccion = async (reaccion: 'like' | 'dislike') => {
    if (!item || item.type !== 'publicacion') return;
    try {
      const result = await consumidorService.reaccionarPublicacion(item.id_real, reaccion);
      setItem({
        ...item,
        likes: result.likes,
        dislikes: result.dislikes,
        reaccion_usuario: result.reaccion_usuario,
      });
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudo registrar la reacción.');
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  if (!item) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#1e293b" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>No encontrado</Text>
        </View>
      </View>
    );
  }

  const esOferta = item.type === 'oferta';

  return (
    <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#1e293b" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{esOferta ? 'Oferta' : 'Publicación'}</Text>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <TouchableOpacity
            onPress={() => router.push({ pathname: '/negocio/[id]', params: { id: String(item.id_negocio) } })}
            style={styles.negocioHeader}
          >
            <Ionicons name="storefront" size={20} color="#0ea5e9" />
            <Text style={styles.negocioName}>{item.nombre_negocio}</Text>
            <Ionicons name="chevron-forward" size={16} color="#94a3b8" />
          </TouchableOpacity>

          <View style={[styles.badge, esOferta ? styles.badgeOferta : styles.badgePublicacion]}>
            <Ionicons name={esOferta ? 'gift' : 'megaphone'} size={12} color="#fff" />
            <Text style={styles.badgeText}>{esOferta ? 'OFERTA' : 'PUBLICACIÓN'}</Text>
          </View>

          <Text style={styles.titulo}>{item.titulo}</Text>
          <Text style={styles.fecha}>{item.fecha}</Text>
          <View style={styles.descripcionContainer}>
            <Text style={styles.descripcion}>{item.descripcion}</Text>
          </View>

          {esOferta && (
            <View style={styles.ofertaInfo}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Vigencia:</Text>
                <Text style={styles.infoValue}>
                  {item.limite_existencias ? 'Limitado a existencias' :
                    item.fecha_inicio && item.fecha_fin ?
                      `${new Date(item.fecha_inicio).toLocaleDateString('es-ES')} - ${new Date(item.fecha_fin).toLocaleDateString('es-ES')}` :
                      (item.fecha_inicio ? new Date(item.fecha_inicio).toLocaleDateString('es-ES') : 'Sin fecha')}
                </Text>
              </View>
              {!item.es_publica && (
                <View style={styles.vipBanner}>
                  <Ionicons name="star" size={16} color="#d4af37" />
                  <Text style={styles.vipText}>Exclusivo VIP</Text>
                </View>
              )}
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Costo:</Text>
                <Text style={styles.infoValue}>
                  {item.costo_en_puntos ? `${item.costo_en_puntos} puntos` : 'No se puede comprar con puntos'}
                </Text>
              </View>
              {(item.premio_en_puntos || item.premio_en_sellos) && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Premio al canjear:</Text>
                  <Text style={[styles.infoValue, { color: '#d4af37' }]}>
                    {item.premio_en_puntos ? `+${item.premio_en_puntos} pts` : ''}
                    {item.premio_en_sellos ? ` +${item.premio_en_sellos} sellos` : ''}
                  </Text>
                </View>
              )}
            </View>
          )}

          {esOferta && (
            <TouchableOpacity
              style={styles.qrButton}
              onPress={() => setMostrarQR(true)}
            >
              <Ionicons name="qr-code" size={20} color="#ffffff" />
              <Text style={styles.qrButtonText}>Mostrar QR para canjear</Text>
            </TouchableOpacity>
          )}

          {!esOferta && (
            <View style={styles.reaccionesSection}>
              <Text style={styles.sectionTitle}>Reacciones</Text>
              <View style={styles.reaccionesRow}>
                <TouchableOpacity
                  style={[styles.reaccionButton, item.reaccion_usuario === 'like' && styles.reaccionActiva]}
                  onPress={() => handleReaccion('like')}
                >
                  <Ionicons name="thumbs-up" size={20} color={item.reaccion_usuario === 'like' ? '#2563eb' : '#64748b'} />
                  <Text style={[styles.reaccionCount, item.reaccion_usuario === 'like' && styles.reaccionCountActivo]}>
                    {item.likes || 0}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.reaccionButton, item.reaccion_usuario === 'dislike' && styles.reaccionActiva]}
                  onPress={() => handleReaccion('dislike')}
                >
                  <Ionicons name="thumbs-down" size={20} color={item.reaccion_usuario === 'dislike' ? '#ef4444' : '#64748b'} />
                  <Text style={[styles.reaccionCount, item.reaccion_usuario === 'dislike' && styles.reaccionCountActivo]}>
                    {item.dislikes || 0}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          <View style={{ height: 60 }} />
        </ScrollView>

        <Modal visible={mostrarQR} transparent animationType="slide" onRequestClose={() => setMostrarQR(false)}>
          <View style={styles.qrModalBackdrop}>
            <View style={styles.qrModalContent}>
              <TouchableOpacity style={styles.qrCloseButton} onPress={() => setMostrarQR(false)}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
              <MostrarQR idOferta={item.id_real} onClose={() => setMostrarQR(false)} />
            </View>
          </View>
        </Modal>
      </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 60, paddingBottom: 16, backgroundColor: 'rgba(255, 255, 255, 0.95)' },
  backButton: { padding: 8, borderRadius: 12, backgroundColor: '#f1f5f9', marginRight: 12 },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#0f172a' },
  content: { padding: 20 },
  negocioHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#f0f9ff', padding: 12, borderRadius: 10, marginBottom: 16 },
  negocioName: { flex: 1, fontSize: 14, fontWeight: '700', color: '#0ea5e9' },
  badge: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, gap: 4, marginBottom: 12 },
  badgeOferta: { backgroundColor: '#f59e0b' },
  badgePublicacion: { backgroundColor: '#16a34a' },
  badgeText: { fontSize: 10, fontWeight: '800', color: '#ffffff', letterSpacing: 0.5 },
  titulo: { fontSize: 22, fontWeight: 'bold', color: '#0f172a', marginBottom: 6 },
  fecha: { fontSize: 12, color: '#94a3b8', marginBottom: 12 },
  descripcion: { fontSize: 15, color: '#334155', lineHeight: 22 },
  descripcionContainer: { backgroundColor: '#ffffff', borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  ofertaInfo: { backgroundColor: '#ffffff', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#e2e8f0', gap: 10 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 0.5, borderBottomColor: '#f1f5f9' },
  infoLabel: { fontSize: 13, color: '#64748b', fontWeight: '500' },
  infoValue: { fontSize: 13, color: '#1e293b', fontWeight: '600' },
  vipBanner: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fdf6e3', padding: 10, borderRadius: 8 },
  vipText: { fontSize: 13, color: '#d4af37', fontWeight: '700' },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 12 },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  reaccionesSection: { marginTop: 24 },
  reaccionesRow: { flexDirection: 'row', gap: 16 },
  reaccionButton: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#f8fafc', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  reaccionActiva: { backgroundColor: '#eff6ff', borderColor: '#2563eb' },
  reaccionCount: { fontSize: 14, fontWeight: '700', color: '#64748b' },
  reaccionCountActivo: { color: '#2563eb' },
  qrButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#2563eb', borderRadius: 12, paddingVertical: 14, marginTop: 16 },
  qrButtonText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  qrModalBackdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', justifyContent: 'flex-end' },
  qrModalContent: { backgroundColor: '#ffffff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 40 },
  qrCloseButton: { alignSelf: 'flex-end', padding: 8 },
});

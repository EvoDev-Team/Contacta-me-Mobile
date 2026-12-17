import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useAuthStore } from '../../store/useAuthStore';
import { consumidorService, FeedItem } from '../../features/consumidor/consumidorService';

export default function HomeConsumidor() {
  const { userName } = useAuthStore();
  const [feedItems, setFeedItems] = useState<FeedItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filtroTipo, setFiltroTipo] = useState<'todo' | 'ofertas' | 'publicaciones'>('todo');
  const [filtroNegocio, setFiltroNegocio] = useState<number | null>(null);

  const fetchFeed = async () => {
    try {
      setIsLoading(true);
      const data = await consumidorService.obtenerFeedConsumidor();
      setFeedItems(data.feed_items || []);
    } catch (error) {
      console.error('Error cargando feed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchFeed();
    }, [])
  );

  const negociosUnicos = Array.from(
    new Map(feedItems.map(item => [item.id_negocio, item.nombre_negocio])).entries()
  ).map(([id, nombre]) => ({ id: id as number, nombre: nombre as string }));

  const itemsFiltrados = feedItems.filter(item => {
    const coincideTipo = filtroTipo === 'todo' ||
      (filtroTipo === 'ofertas' && item.type === 'oferta') ||
      (filtroTipo === 'publicaciones' && item.type === 'publicacion');

    const coincideNegocio = filtroNegocio === null || item.id_negocio === filtroNegocio;

    return coincideTipo && coincideNegocio;
  });

  const renderFeedItem = ({ item }: { item: FeedItem }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => router.push({
        pathname: item.type === 'oferta' ? '/oferta/[id]' : '/publicacion/[id]',
        params: { id: String(item.id_real) },
      })}
      activeOpacity={0.8}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.negocioNombre}>
          {item.nombre_negocio}
          {item.nombre_sucursal ? ` - ${item.nombre_sucursal}` : ''}
        </Text>
        <Text style={styles.fecha}>{item.fecha}</Text>
      </View>

      <View style={[styles.badge, item.type === 'oferta' ? styles.badgeOferta : styles.badgePublicacion]}>
        <Ionicons name={item.type === 'oferta' ? 'gift' : 'megaphone'} size={12} color="#fff" />
        <Text style={styles.badgeText}>
          {item.type === 'oferta' ? 'OFERTA' : 'PUBLICACIÓN'}
        </Text>
      </View>

      <Text style={styles.titulo}>{item.titulo}</Text>
      <Text style={styles.descripcion} numberOfLines={2}>{item.descripcion}</Text>

      {item.type === 'oferta' && (
        <View style={styles.footer}>
          {!item.es_publica && (
            <View style={styles.vipBadge}>
              <Ionicons name="star" size={12} color="#d4af37" />
              <Text style={styles.vipText}>VIP</Text>
            </View>
          )}
          {item.costo_en_puntos ? (
            <Text style={styles.costo}>{item.costo_en_puntos} pts</Text>
          ) : (
            <Text style={styles.gratis}>No se puede comprar con puntos</Text>
          )}
          {(item.premio_en_puntos || item.premio_en_sellos) && (
            <Text style={styles.premio}>
              {item.premio_en_puntos ? `+${item.premio_en_puntos}pts` : ''}
              {item.premio_en_sellos ? ` +${item.premio_en_sellos}sel` : ''}
            </Text>
          )}
        </View>
      )}
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Hola, {userName}</Text>
          <Text style={styles.headerSubtitle}>Descubre ofertas y novedades</Text>
        </View>

        {!isLoading && feedItems.length > 0 && (
          <View style={styles.filtrosContainer}>
            <View style={styles.filtroGrupo}>
              <TouchableOpacity
                style={[styles.filtroOpcion, filtroTipo === 'todo' && styles.filtroActivo]}
                onPress={() => setFiltroTipo('todo')}
              >
                <Text style={[styles.filtroTexto, filtroTipo === 'todo' && styles.filtroTextoActivo]}>
                  Todo
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.filtroOpcion, filtroTipo === 'ofertas' && styles.filtroActivo]}
                onPress={() => setFiltroTipo('ofertas')}
              >
                <Text style={[styles.filtroTexto, filtroTipo === 'ofertas' && styles.filtroTextoActivo]}>
                  Ofertas
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.filtroOpcion, filtroTipo === 'publicaciones' && styles.filtroActivo]}
                onPress={() => setFiltroTipo('publicaciones')}
              >
                <Text style={[styles.filtroTexto, filtroTipo === 'publicaciones' && styles.filtroTextoActivo]}>
                  Publicaciones
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.filtroGrupo}>
              <TouchableOpacity
                style={[styles.filtroOpcion, filtroNegocio === null && styles.filtroActivo]}
                onPress={() => setFiltroNegocio(null)}
              >
                <Text style={[styles.filtroTexto, filtroNegocio === null && styles.filtroTextoActivo]}>
                  Todo
                </Text>
              </TouchableOpacity>
              {negociosUnicos.map(negocio => (
                <TouchableOpacity
                  key={negocio.id}
                  style={[styles.filtroOpcion, filtroNegocio === negocio.id && styles.filtroActivo]}
                  onPress={() => setFiltroNegocio(negocio.id)}
                >
                  <Text style={[styles.filtroTexto, filtroNegocio === negocio.id && styles.filtroTextoActivo]}>
                    {negocio.nombre}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {isLoading ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color="#2563eb" />
          </View>
        ) : (
          <FlatList
            data={itemsFiltrados}
            keyExtractor={(item) => item.id}
            renderItem={renderFeedItem}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons name="storefront-outline" size={48} color="#cbd5e1" />
                <Text style={styles.emptyText}>
                  {feedItems.length === 0
                    ? 'No hay publicaciones aún.'
                    : 'No hay items que coincidan con los filtros.'}
                </Text>
                {feedItems.length === 0 && (
                  <Text style={styles.emptySubtext}>Afíliate a negocios para ver su contenido.</Text>
                )}
              </View>
            }
          />
        )}

        <TouchableOpacity
          style={styles.fab}
          onPress={() => router.push('/buscarNegocios')}
          activeOpacity={0.8}
        >
          <Ionicons name="storefront" size={24} color="#ffffff" />
        </TouchableOpacity>
      </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 20, backgroundColor: 'rgba(255, 255, 255, 0.95)' },
  headerTitle: { fontSize: 24, fontWeight: 'bold', color: '#0f172a' },
  headerSubtitle: { fontSize: 13, color: '#64748b', marginTop: 4 },
  listContent: { padding: 16, paddingBottom: 100 },
  card: { backgroundColor: '#ffffff', borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#f1f5f9', elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  negocioNombre: { fontSize: 13, fontWeight: '700', color: '#0ea5e9' },
  fecha: { fontSize: 11, color: '#94a3b8' },
  badge: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, gap: 4, marginBottom: 8 },
  badgeOferta: { backgroundColor: '#f59e0b' },
  badgePublicacion: { backgroundColor: '#16a34a' },
  badgeText: { fontSize: 10, fontWeight: '800', color: '#ffffff', letterSpacing: 0.5 },
  titulo: { fontSize: 16, fontWeight: '700', color: '#1e293b', marginBottom: 6 },
  descripcion: { fontSize: 13, color: '#64748b', lineHeight: 18 },
  footer: { flexDirection: 'row', alignItems: 'center', marginTop: 12, gap: 8, flexWrap: 'wrap' },
  vipBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fdf6e3', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, gap: 3 },
  vipText: { fontSize: 10, fontWeight: '800', color: '#d4af37', letterSpacing: 0.5 },
  costo: { fontSize: 12, fontWeight: '700', color: '#2563eb', backgroundColor: '#eff6ff', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  gratis: { fontSize: 12, fontWeight: '700', color: '#16a34a', backgroundColor: '#ecfdf5', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  premio: { fontSize: 12, fontWeight: '700', color: '#d4af37', backgroundColor: '#fdf6e3', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyContainer: { alignItems: 'center', paddingTop: 60, gap: 8 },
  emptyText: { fontSize: 15, fontWeight: '600', color: '#64748b' },
  emptySubtext: { fontSize: 12, color: '#94a3b8', textAlign: 'center' },
  fab: { position: 'absolute', bottom: 80, right: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: '#2563eb', justifyContent: 'center', alignItems: 'center', elevation: 6, shadowColor: '#2563eb', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 6 },
  filtrosContainer: { paddingHorizontal: 16, marginBottom: 8, gap: 8 },
  filtroGrupo: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, padding: 8, backgroundColor: '#ffffff' },
  filtroOpcion: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#f8fafc' },
  filtroActivo: { backgroundColor: '#2563eb' },
  filtroTexto: { fontSize: 13, fontWeight: '600', color: '#64748b' },
  filtroTextoActivo: { color: '#ffffff' },
});

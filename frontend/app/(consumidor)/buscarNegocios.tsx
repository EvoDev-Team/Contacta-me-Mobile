import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TextInput, FlatList, TouchableOpacity, ActivityIndicator, Alert, Modal, Pressable } from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { consumidorService, NegocioBusqueda, NegocioDetalle } from '../../features/consumidor/consumidorService';

export default function BuscarNegocios() {
  const [query, setQuery] = useState('');
  const [negocios, setNegocios] = useState<NegocioBusqueda[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [modalSucursalVisible, setModalSucursalVisible] = useState(false);
  const [detalleNegocio, setDetalleNegocio] = useState<NegocioDetalle | null>(null);
  const [sucursalSeleccionada, setSucursalSeleccionada] = useState<number | null>(null);
  const [todasSeleccionadas, setTodasSeleccionadas] = useState(true);
  const [afiliando, setAfiliando] = useState(false);

  const cargarNegocios = async (searchQuery: string) => {
    try {
      setIsLoading(true);
      const data = await consumidorService.buscarNegocios(searchQuery);
      setNegocios(data);
    } catch (error) {
      console.error('Error buscando negocios:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      cargarNegocios(query);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  useFocusEffect(
    useCallback(() => {
      cargarNegocios('');
    }, [])
  );

  const handleNegocioPress = async (idNegocio: number) => {
    try {
      const detalle = await consumidorService.obtenerDetalleNegocio(idNegocio);
      if (detalle.sucursales.length === 1) {
        await afiliarse(idNegocio, [detalle.sucursales[0].id]);
      } else {
        setDetalleNegocio(detalle);
        setSucursalSeleccionada(null);
        setTodasSeleccionadas(true);
        setModalSucursalVisible(true);
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo cargar el negocio.');
    }
  };

  const afiliarse = async (idNegocio: number, idsSucursales: number[]) => {
    try {
      setAfiliando(true);
      const result = await consumidorService.afiliarseNegocio(idNegocio, idsSucursales);
      Alert.alert('Éxito', result.mensaje, [
        { text: 'OK', onPress: () => {
          setModalSucursalVisible(false);
          router.back();
        }},
      ]);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudo completar la afiliación.');
    } finally {
      setAfiliando(false);
    }
  };

  const confirmarAfiliacion = () => {
    if (!detalleNegocio) return;
    const ids = todasSeleccionadas ? [] : (sucursalSeleccionada ? [sucursalSeleccionada] : []);
    if (!todasSeleccionadas && !sucursalSeleccionada) {
      Alert.alert('Selecciona', 'Elige una sucursal o "Todas".');
      return;
    }
    afiliarse(detalleNegocio.id, ids);
  };

  const renderNegocio = ({ item }: { item: NegocioBusqueda }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => handleNegocioPress(item.id)}
      activeOpacity={0.8}
    >
      <View style={styles.cardRow}>
        <View style={styles.iconBox}>
          <Ionicons name="storefront" size={24} color="#0ea5e9" />
        </View>
        <View style={styles.cardInfo}>
          <Text style={styles.nombre}>{item.nombre}</Text>
          {item.descripcion && (
            <Text style={styles.descripcion} numberOfLines={1}>{item.descripcion}</Text>
          )}
          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Ionicons name="location-outline" size={12} color="#64748b" />
              <Text style={styles.metaText}>{item.total_sucursales} sucursales</Text>
            </View>
            {item.calificacion_promedio !== null && (
              <View style={styles.metaItem}>
                <Ionicons name="star" size={12} color="#f59e0b" />
                <Text style={styles.metaText}>{item.calificacion_promedio.toFixed(1)}</Text>
              </View>
            )}
          </View>
        </View>
        <Ionicons name="chevron-forward" size={20} color="#cbd5e1" />
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton} activeOpacity={0.7}>
            <Ionicons name="arrow-back" size={24} color="#1e293b" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Buscar Negocios</Text>
        </View>

        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color="#94a3b8" />
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar por nombre..."
            placeholderTextColor="#94a3b8"
            autoFocus
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={18} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>

        {isLoading ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color="#2563eb" />
          </View>
        ) : (
          <FlatList
            data={negocios}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderNegocio}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons name="search-outline" size={48} color="#cbd5e1" />
                <Text style={styles.emptyText}>Sin resultados</Text>
              </View>
            }
          />
        )}

        <Modal
          visible={modalSucursalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setModalSucursalVisible(false)}
        >
          <Pressable style={styles.modalBackdrop} onPress={() => setModalSucursalVisible(false)}>
            <Pressable style={styles.modalContent} onPress={() => {}}>
              {detalleNegocio && (
                <>
                  <Text style={styles.modalTitle}>{detalleNegocio.nombre}</Text>
                  <Text style={styles.modalSubtitle}>Selecciona una sucursal</Text>

                  <TouchableOpacity
                    style={[styles.sucursalItem, todasSeleccionadas && styles.sucursalItemActive]}
                    onPress={() => { setTodasSeleccionadas(true); setSucursalSeleccionada(null); }}
                  >
                    <Ionicons name="business-outline" size={18} color={todasSeleccionadas ? '#fff' : '#0ea5e9'} />
                    <Text style={[styles.sucursalText, todasSeleccionadas && styles.sucursalTextActive]}>
                      Todas ({detalleNegocio.sucursales.length})
                    </Text>
                    {todasSeleccionadas && <Ionicons name="checkmark-circle" size={20} color="#fff" />}
                  </TouchableOpacity>

                  {detalleNegocio.sucursales.map(s => (
                    <TouchableOpacity
                      key={s.id}
                      style={[styles.sucursalItem, sucursalSeleccionada === s.id && styles.sucursalItemActive]}
                      onPress={() => { setTodasSeleccionadas(false); setSucursalSeleccionada(s.id); }}
                    >
                      <Ionicons name="location-outline" size={18} color={sucursalSeleccionada === s.id ? '#fff' : '#0ea5e9'} />
                      <Text style={[styles.sucursalText, sucursalSeleccionada === s.id && styles.sucursalTextActive]}>
                        {s.nombre}
                      </Text>
                      {sucursalSeleccionada === s.id && <Ionicons name="checkmark-circle" size={20} color="#fff" />}
                    </TouchableOpacity>
                  ))}

                  <TouchableOpacity
                    style={[styles.confirmButton, afiliando && { opacity: 0.6 }]}
                    onPress={confirmarAfiliacion}
                    disabled={afiliando}
                  >
                    {afiliando ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={styles.confirmButtonText}>Afiliarme</Text>
                    )}
                  </TouchableOpacity>
                </>
              )}
            </Pressable>
          </Pressable>
        </Modal>
      </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 60, paddingBottom: 16, backgroundColor: 'rgba(255, 255, 255, 0.95)' },
  backButton: { padding: 8, borderRadius: 12, backgroundColor: '#f1f5f9', marginRight: 12 },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#0f172a' },
  searchBox: { flexDirection: 'row', alignItems: 'center', margin: 16, backgroundColor: '#ffffff', borderRadius: 12, paddingHorizontal: 12, borderWidth: 1, borderColor: '#e2e8f0', gap: 8 },
  searchInput: { flex: 1, fontSize: 14, color: '#334155', paddingVertical: 12 },
  listContent: { paddingHorizontal: 16, paddingBottom: 100 },
  card: { backgroundColor: '#ffffff', borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#f1f5f9', elevation: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 2 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#f0f9ff', justifyContent: 'center', alignItems: 'center' },
  cardInfo: { flex: 1 },
  nombre: { fontSize: 15, fontWeight: '700', color: '#1e293b' },
  descripcion: { fontSize: 12, color: '#64748b', marginTop: 2 },
  metaRow: { flexDirection: 'row', gap: 12, marginTop: 6 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, color: '#64748b', fontWeight: '500' },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyContainer: { alignItems: 'center', paddingTop: 60, gap: 8 },
  emptyText: { fontSize: 15, fontWeight: '600', color: '#64748b' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: '#ffffff', borderRadius: 20, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
  modalSubtitle: { fontSize: 13, color: '#64748b', marginTop: 4, marginBottom: 16 },
  sucursalItem: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10, gap: 10, marginBottom: 6, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0' },
  sucursalItemActive: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  sucursalText: { fontSize: 14, fontWeight: '600', color: '#1e293b', flex: 1 },
  sucursalTextActive: { color: '#ffffff' },
  confirmButton: { backgroundColor: '#16a34a', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 12 },
  confirmButtonText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
});

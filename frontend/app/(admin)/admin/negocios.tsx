import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Alert, ActivityIndicator, TouchableOpacity } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { FondoManager } from '../../../ui/Fondo';
import AdminHeader from '../../../components/Admin/AdminHeader';
import NegocioCard from '../../../components/Admin/NegocioCard';
import { useAuthStore } from '../../../store/useAuthStore';
import { adminService, NegocioAdmin, SucursalAdmin } from '../../../features/admin/adminService';

export default function AdminNegociosScreen() {
  const { setContextoAdmin } = useAuthStore();
  const [negocios, setNegocios] = useState<NegocioAdmin[]>([]);
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const cargar = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await adminService.obtenerNegocios();
      setNegocios(data);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudieron cargar los negocios.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar])
  );

  const filtrados = negocios.filter((negocio) => {
    const texto = query.trim().toLowerCase();
    if (!texto) return true;
    return (
      negocio.nombre.toLowerCase().includes(texto) ||
      negocio.dueno.nombre.toLowerCase().includes(texto) ||
      negocio.dueno.correo.toLowerCase().includes(texto)
    );
  });

  const handleUsarContexto = (negocio: NegocioAdmin, sucursal: SucursalAdmin | null) => {
    if (!sucursal) {
      Alert.alert('Sin sucursal', 'Este negocio no tiene sucursales registradas.');
      return;
    }
    setContextoAdmin(negocio.id, negocio.nombre, sucursal.id, sucursal.nombre);
    Alert.alert('Contexto actualizado', `Administrando: ${negocio.nombre} · ${sucursal.nombre}`);
  };

  const handleSoluciones = (negocio: NegocioAdmin, sucursal: SucursalAdmin | null) => {
    if (!sucursal) {
      Alert.alert('Sin sucursal', 'Este negocio no tiene sucursales registradas.');
      return;
    }
    setContextoAdmin(negocio.id, negocio.nombre, sucursal.id, sucursal.nombre);
    router.push('/admin/herramientas');
  };

  return (
    <FondoManager tipoFondo="pattern-dark">
      <View style={styles.container}>
        <AdminHeader title="Negocios" subtitle={`${negocios.length} negocios registrados`} />

        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color="#94a3b8" />
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar por negocio o dueño..."
            placeholderTextColor="#94a3b8"
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={18} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>

        {isLoading ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color="#3b82f6" />
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
            {filtrados.length === 0 ? (
              <Text style={styles.emptyText}>No hay negocios que coincidan con la búsqueda.</Text>
            ) : (
              filtrados.map((negocio) => (
                <NegocioCard
                  key={negocio.id}
                  negocio={negocio}
                  onUsarContexto={handleUsarContexto}
                  onSoluciones={handleSoluciones}
                />
              ))
            )}
          </ScrollView>
        )}
      </View>
    </FondoManager>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#f8fafc',
    paddingVertical: 12,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 60,
  },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    textAlign: 'center',
    color: '#94a3b8',
    marginTop: 40,
    fontStyle: 'italic',
  },
});

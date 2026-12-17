import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { FondoManager } from '../../../ui/Fondo';
import AdminHeader from '../../../components/Admin/AdminHeader';
import UsuarioCard from '../../../components/Admin/UsuarioCard';
import { adminService, UsuarioAdmin } from '../../../features/admin/adminService';

export default function AdminUsuariosScreen() {
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const cargar = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await adminService.obtenerUsuarios();
      setUsuarios(data);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudieron cargar los usuarios.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar])
  );

  return (
    <FondoManager tipoFondo="pattern-dark">
      <View style={styles.container}>
        <AdminHeader title="Usuarios" subtitle={`${usuarios.length} usuarios en Circle`} />

        {isLoading ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color="#3b82f6" />
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
            {usuarios.map((usuario) => (
              <UsuarioCard key={usuario.id} usuario={usuario} />
            ))}
          </ScrollView>
        )}
      </View>
    </FondoManager>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingHorizontal: 20, paddingBottom: 60 },
});

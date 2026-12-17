import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { FondoManager } from '../../../ui/Fondo';
import { RadialMenuHome } from '../../../ui/RadialMenu';
import ContextSelector from '../../../components/Admin/ContextSelector';
import { useAuthStore } from '../../../store/useAuthStore';
import { adminService, NegocioAdmin } from '../../../features/admin/adminService';
import { homeService } from '../../../features/home/homeService';

export default function AdminIndexScreen() {
  const { userName, setContextoAdmin } = useAuthStore();
  const [negocios, setNegocios] = useState<NegocioAdmin[]>([]);

  useFocusEffect(
    useCallback(() => {
      let activo = true;
      const cargar = async () => {
        try {
          const data = await adminService.obtenerNegocios();
          if (!activo) return;
          setNegocios(data);

          if (!useAuthStore.getState().negocioId) {
            const dashboard = await homeService.getDashboardInfo();
            if (
              activo &&
              dashboard.id_negocio &&
              dashboard.id_sucursal &&
              !useAuthStore.getState().negocioId
            ) {
              setContextoAdmin(
                dashboard.id_negocio,
                dashboard.nombre_negocio,
                dashboard.id_sucursal,
                dashboard.nombre_sucursal
              );
            }
          }
        } catch (error) {
          console.error('Error al cargar el panel de administración:', error);
        }
      };
      cargar();
      return () => {
        activo = false;
      };
    }, [setContextoAdmin])
  );

  const adminMenuItems = [
    {
      icon: 'library-outline',
      onPress: () => router.push('/biblioteca-ui')
    },
    {
      icon: 'people-outline',
      onPress: () => router.push('/admin/usuarios')
    },
    {
      icon: 'business-outline',
      onPress: () => router.push('/admin/negocios')
    },
    {
      icon: 'build-outline',
      onPress: () => router.push('/admin/herramientas')
    },
    {
      icon: 'settings-outline',
      onPress: () => router.push('/admin/configuracion')
    }
  ];

  return (
    <FondoManager tipoFondo="pattern-dark">
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.container}>

          <View style={styles.header}>
            <Text style={styles.title}>Panel de Administración Global</Text>
            <Text style={styles.subtitle}>Bienvenido {userName}</Text>
          </View>

          <ContextSelector negocios={negocios} />

          <View style={styles.menuContainer}>
            <View style={styles.menuBackgroundCircle} />
            <RadialMenuHome items={adminMenuItems} />
          </View>

        </View>
      </ScrollView>
    </FondoManager>
  );
}

const styles = StyleSheet.create({
  scrollContent: { flexGrow: 1 },
  container: { flex: 1, alignItems: 'center', justifyContent: 'flex-start', paddingTop: 50, paddingBottom: 80, minHeight: 700 },
  header: { alignItems: 'center', paddingVertical: 15, paddingHorizontal: 30, borderRadius: 20, backgroundColor: 'rgba(255, 255, 255, 0.05)', elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, marginBottom: 10 },
  title: { fontSize: 24, fontWeight: 'bold', letterSpacing: 1, color: '#f8fafc', textAlign: 'center' },
  subtitle: { fontSize: 14, marginTop: 5, textAlign: 'center', color: '#94a3b8' },
  menuContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', width: '100%', minHeight: 420, position: 'relative' },
  menuBackgroundCircle: { position: 'absolute', backgroundColor: '#e6e6e6', width: 130, height: 130, borderRadius: 65, shadowColor: '#00e5ff', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.15, shadowRadius: 15, elevation: 2 },
});

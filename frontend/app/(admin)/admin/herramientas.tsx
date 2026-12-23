import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, ActivityIndicator, TouchableOpacity } from 'react-native';
import { router, useFocusEffect, Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { FondoManager } from '../../../ui/Fondo';
import { ButtonCleanUI } from '../../../ui/Button';
import AdminHeader from '../../../components/Admin/AdminHeader';
import { useAuthStore } from '../../../store/useAuthStore';
import { solucionesService } from '../../../features/soluciones/solucionesService';
import { esRutaSoportada } from '../../../utils/soluciones';

interface SolucionCatalogo {
  id: number;
  nombre: string;
  descripcion: string | null;
  ruta_frontend: string | null;
  es_premium_exclusiva: boolean;
}

export default function AdminHerramientasScreen() {
  const { negocioId, negocioName, sucursalName } = useAuthStore();
  const [catalogo, setCatalogo] = useState<SolucionCatalogo[]>([]);
  const [instaladas, setInstaladas] = useState<number[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [procesandoId, setProcesandoId] = useState<number | null>(null);

  const cargar = useCallback(async () => {
    if (!negocioId) {
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      const [catalogoData, solucionesNegocio] = await Promise.all([
        solucionesService.obtenerCatalogoSoluciones(),
        solucionesService.obtenerSoluciones(negocioId),
      ]);
      setCatalogo(catalogoData);
      setInstaladas(solucionesNegocio.map((item: any) => item.id_solucion));
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudieron cargar las herramientas.');
    } finally {
      setIsLoading(false);
    }
  }, [negocioId]);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar])
  );

  const instalar = async (solucion: SolucionCatalogo) => {
    if (!negocioId) return;
    try {
      setProcesandoId(solucion.id);
      const res = await solucionesService.instalarSolucion(negocioId, solucion.id);
      Alert.alert('Éxito', res.mensaje);
      await cargar();
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudo instalar la solución.');
    } finally {
      setProcesandoId(null);
    }
  };

  const desinstalar = async (solucion: SolucionCatalogo) => {
    if (!negocioId) return;
    Alert.alert(
      'Desinstalar Solución',
      `¿Estás seguro que deseas desinstalar ${solucion.nombre} de ${negocioName}?\n\nLos datos históricos se mantendrán a salvo.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Desinstalar',
          style: 'destructive',
          onPress: async () => {
            try {
              setProcesandoId(solucion.id);
              const res = await solucionesService.desinstalarSolucion(negocioId, solucion.id);
              Alert.alert('Éxito', res.mensaje || 'Solución desinstalada.');
              await cargar();
            } catch (error: any) {
              Alert.alert('Error', error.message || 'No se pudo desinstalar la solución.');
            } finally {
              setProcesandoId(null);
            }
          }
        }
      ]
    );
  };

  const puedeAbrir = (solucion: SolucionCatalogo): boolean => {
    return esRutaSoportada(solucion.ruta_frontend);
  };

  return (
    <FondoManager tipoFondo="pattern-dark">
      <View style={styles.container}>
        <AdminHeader
          title="Herramientas"
          subtitle={negocioId ? `${negocioName || 'Negocio'} · ${sucursalName || 'Sin sucursal'}` : 'Sin negocio seleccionado'}
        />

        {!negocioId ? (
          <View style={styles.emptyState}>
            <Ionicons name="business-outline" size={48} color="#475569" />
            <Text style={styles.emptyText}>Selecciona un negocio y una sucursal para gestionar sus herramientas.</Text>
            <ButtonCleanUI
              title="Ir a Negocios"
              iconLeft={<Ionicons name="arrow-forward" size={18} color="#fff" />}
              mainColor="#2563eb"
              onPress={() => router.push('/admin/negocios')}
            />
          </View>
        ) : isLoading ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color="#3b82f6" />
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
            {catalogo.map((solucion) => {
              const estaInstalada = instaladas.includes(solucion.id);
              const cargando = procesandoId === solucion.id;
              return (
                <View key={solucion.id} style={styles.card}>
                  <View style={styles.cardHeader}>
                    <View style={styles.iconBox}>
                      <Ionicons
                        name={solucion.nombre.toLowerCase() === 'agenda' ? 'calendar' : solucion.nombre.toLowerCase() === 'lealtad' ? 'star' : 'apps'}
                        size={22}
                        color="#93c5fd"
                      />
                    </View>
                    <View style={styles.cardInfo}>
                      <Text style={styles.nombre}>{solucion.nombre}</Text>
                      {solucion.descripcion ? (
                        <Text style={styles.descripcion}>{solucion.descripcion}</Text>
                      ) : null}
                    </View>
                    <View style={[styles.estadoBadge, estaInstalada ? styles.estadoInstalada : styles.estadoNoInstalada]}>
                      <Text style={[styles.estadoText, estaInstalada ? styles.estadoTextInstalada : styles.estadoTextNoInstalada]}>
                        {estaInstalada ? 'Instalada' : 'No instalada'}
                      </Text>
                    </View>
                  </View>

                  {cargando ? (
                    <ActivityIndicator color="#3b82f6" style={{ marginVertical: 10 }} />
                  ) : estaInstalada ? (
                    <>
                      {puedeAbrir(solucion) && solucion.ruta_frontend ? (
                        <ButtonCleanUI
                          title={`Abrir ${solucion.nombre}`}
                          iconLeft={<Ionicons name="open-outline" size={18} color="#fff" />}
                          mainColor="#0ea5e9"
                          onPress={() => router.push(solucion.ruta_frontend as Href)}
                        />
                      ) : null}
                      <ButtonCleanUI
                        title="Desinstalar"
                        iconLeft={<Ionicons name="trash-outline" size={18} color="#fff" />}
                        mainColor="#dc2626"
                        onPress={() => desinstalar(solucion)}
                      />
                    </>
                  ) : (
                    <ButtonCleanUI
                      title="Instalar"
                      iconLeft={<Ionicons name="download-outline" size={18} color="#fff" />}
                      mainColor="#16a34a"
                      onPress={() => instalar(solucion)}
                    />
                  )}
                </View>
              );
            })}
          </ScrollView>
        )}
      </View>
    </FondoManager>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 30, gap: 16 },
  emptyText: { color: '#94a3b8', textAlign: 'center', fontSize: 14, lineHeight: 20 },
  listContent: { paddingHorizontal: 20, paddingBottom: 60 },
  card: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 6,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(37, 99, 235, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardInfo: { flex: 1 },
  nombre: { fontSize: 16, fontWeight: '700', color: '#f8fafc' },
  descripcion: { fontSize: 12, color: '#94a3b8', marginTop: 2 },
  estadoBadge: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
  },
  estadoInstalada: {
    backgroundColor: 'rgba(22, 163, 74, 0.18)',
    borderColor: 'rgba(34, 197, 94, 0.6)',
  },
  estadoNoInstalada: {
    backgroundColor: 'rgba(148, 163, 184, 0.12)',
    borderColor: 'rgba(148, 163, 184, 0.4)',
  },
  estadoText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  estadoTextInstalada: { color: '#4ade80' },
  estadoTextNoInstalada: { color: '#94a3b8' },
});

import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, ScrollView, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useAuthStore } from '../../store/useAuthStore';
import { NegocioAdmin } from '../../features/admin/adminService';

interface ContextSelectorProps {
  negocios: NegocioAdmin[];
}

export default function ContextSelector({ negocios }: ContextSelectorProps) {
  const { negocioId, negocioName, sucursalName, setContextoAdmin } = useAuthStore();
  const [modalVisible, setModalVisible] = useState(false);

  const seleccionarSucursal = (negocio: NegocioAdmin, sucursalId: number, sucursalNombre: string) => {
    setContextoAdmin(negocio.id, negocio.nombre, sucursalId, sucursalNombre);
    setModalVisible(false);
  };

  return (
    <>
      <TouchableOpacity
        style={styles.chip}
        onPress={() => setModalVisible(true)}
        activeOpacity={0.8}
      >
        <Ionicons name="business-outline" size={16} color="#93c5fd" />
        <Text style={styles.chipText} numberOfLines={1}>
          {negocioId && negocioName
            ? `Administrando: ${negocioName} · ${sucursalName || 'Sin sucursal'}`
            : 'Seleccionar negocio y sucursal'}
        </Text>
        <Ionicons name="chevron-down" size={16} color="#93c5fd" />
      </TouchableOpacity>

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setModalVisible(false)}>
          <Pressable style={styles.modalContent} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seleccionar contexto</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {negocios.length === 0 ? (
                <Text style={styles.emptyText}>No hay negocios disponibles.</Text>
              ) : (
                negocios.map((negocio) => (
                  <View key={negocio.id} style={styles.negocioBloque}>
                    <Text style={styles.negocioNombre}>{negocio.nombre}</Text>
                    {negocio.sucursales.map((sucursal) => {
                      const activa = negocioId === negocio.id && sucursalName === sucursal.nombre;
                      return (
                        <TouchableOpacity
                          key={sucursal.id}
                          style={[styles.sucursalItem, activa && styles.sucursalItemActiva]}
                          onPress={() => seleccionarSucursal(negocio, sucursal.id, sucursal.nombre)}
                        >
                          <Ionicons
                            name="location-outline"
                            size={16}
                            color={activa ? '#ffffff' : '#64748b'}
                          />
                          <Text style={[styles.sucursalText, activa && styles.sucursalTextActiva]}>
                            {sucursal.nombre}
                          </Text>
                          {activa && <Ionicons name="checkmark-circle" size={18} color="#ffffff" />}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ))
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(37, 99, 235, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(147, 197, 253, 0.4)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginHorizontal: 20,
    marginTop: 8,
  },
  chipText: {
    flex: 1,
    color: '#e2e8f0',
    fontSize: 13,
    fontWeight: '600',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    maxHeight: '75%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0f172a',
  },
  emptyText: {
    color: '#94a3b8',
    fontStyle: 'italic',
    textAlign: 'center',
    paddingVertical: 20,
  },
  negocioBloque: {
    marginBottom: 16,
  },
  negocioNombre: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 8,
  },
  sucursalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 6,
  },
  sucursalItemActiva: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  sucursalText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#1e293b',
  },
  sucursalTextActiva: {
    color: '#ffffff',
  },
});

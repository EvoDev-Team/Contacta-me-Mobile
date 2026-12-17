import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { UsuarioAdmin } from '../../features/admin/adminService';

interface UsuarioCardProps {
  usuario: UsuarioAdmin;
}

const colorPorRol = (rol: string): string => {
  switch (rol) {
    case 'admin': return '#d4af37';
    case 'dueno': return '#3b82f6';
    case 'empleado': return '#22c55e';
    default: return '#a855f7';
  }
};

export default function UsuarioCard({ usuario }: UsuarioCardProps) {
  const color = colorPorRol(usuario.rol);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{usuario.nombre.charAt(0)}</Text>
        </View>
        <View style={styles.info}>
          <Text style={styles.nombre}>{usuario.nombre}</Text>
          <Text style={styles.correo}>{usuario.correo}</Text>
        </View>
        <View style={[styles.rolBadge, { borderColor: color }]}>
          <Text style={[styles.rolText, { color }]}>{usuario.rol.toUpperCase()}</Text>
        </View>
      </View>

      {(usuario.nombre_negocio || usuario.nombre_sucursal) && (
        <View style={styles.contextoRow}>
          <Ionicons name="business-outline" size={14} color="#94a3b8" />
          <Text style={styles.contextoText}>
            {usuario.nombre_negocio || 'Sin negocio'}
            {usuario.nombre_sucursal ? ` · ${usuario.nombre_sucursal}` : ''}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(37, 99, 235, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#93c5fd',
  },
  info: {
    flex: 1,
  },
  nombre: {
    fontSize: 15,
    fontWeight: '700',
    color: '#f8fafc',
  },
  correo: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
  },
  rolBadge: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  rolText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  contextoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  contextoText: {
    fontSize: 12,
    color: '#cbd5e1',
    flex: 1,
  },
});

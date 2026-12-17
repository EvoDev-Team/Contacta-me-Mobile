import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ButtonCleanUI } from '../../ui/Button';
import { NegocioAdmin, SucursalAdmin } from '../../features/admin/adminService';

interface NegocioCardProps {
  negocio: NegocioAdmin;
  onUsarContexto: (negocio: NegocioAdmin, sucursal: SucursalAdmin | null) => void;
  onSoluciones: (negocio: NegocioAdmin, sucursal: SucursalAdmin | null) => void;
}

export default function NegocioCard({ negocio, onUsarContexto, onSoluciones }: NegocioCardProps) {
  const [sucursalSeleccionada, setSucursalSeleccionada] = useState<SucursalAdmin | null>(
    negocio.sucursales.length > 0 ? negocio.sucursales[0] : null
  );

  useEffect(() => {
    setSucursalSeleccionada(negocio.sucursales.length > 0 ? negocio.sucursales[0] : null);
  }, [negocio.id]);

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.iconBox}>
          <Ionicons name="storefront" size={22} color="#93c5fd" />
        </View>
        <View style={styles.cardInfo}>
          <Text style={styles.nombre}>{negocio.nombre}</Text>
          <Text style={styles.dueno}>{negocio.dueno.nombre} · {negocio.dueno.correo}</Text>
        </View>
        <View style={styles.planBadge}>
          <Text style={styles.planText}>{negocio.plan.nombre_plan}</Text>
        </View>
      </View>

      {negocio.descripcion ? (
        <Text style={styles.descripcion}>{negocio.descripcion}</Text>
      ) : null}

      <Text style={styles.label}>Sucursal</Text>
      <View style={styles.sucursalesRow}>
        {negocio.sucursales.map((sucursal) => {
          const activa = sucursalSeleccionada?.id === sucursal.id;
          return (
            <TouchableOpacity
              key={sucursal.id}
              style={[styles.sucursalChip, activa && styles.sucursalChipActiva]}
              onPress={() => setSucursalSeleccionada(sucursal)}
            >
              <Ionicons
                name="location-outline"
                size={13}
                color={activa ? '#ffffff' : '#cbd5e1'}
              />
              <Text style={[styles.sucursalText, activa && styles.sucursalTextActiva]}>
                {sucursal.nombre}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.actions}>
        <ButtonCleanUI
          title="Usar contexto"
          iconLeft={<Ionicons name="checkmark-circle-outline" size={18} color="#fff" />}
          mainColor="#2563eb"
          onPress={() => onUsarContexto(negocio, sucursalSeleccionada)}
        />
        <ButtonCleanUI
          title="Soluciones"
          iconLeft={<Ionicons name="apps-outline" size={18} color="#fff" />}
          mainColor="#7c3aed"
          onPress={() => onSoluciones(negocio, sucursalSeleccionada)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
    marginBottom: 10,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(37, 99, 235, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardInfo: {
    flex: 1,
  },
  nombre: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f8fafc',
  },
  dueno: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
  },
  planBadge: {
    backgroundColor: 'rgba(212, 175, 55, 0.2)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  planText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#facc15',
    textTransform: 'uppercase',
  },
  descripcion: {
    fontSize: 13,
    color: '#cbd5e1',
    marginBottom: 10,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94a3b8',
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  sucursalesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 6,
  },
  sucursalChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  sucursalChipActiva: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  sucursalText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#cbd5e1',
  },
  sucursalTextActiva: {
    color: '#ffffff',
  },
  actions: {
    marginTop: 4,
  },
});

import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import DetalleFeed from '../../../components/Consumidor/DetalleFeed';

export default function PublicacionDetalleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <DetalleFeed id={Number(id)} tipo="publicacion" />;
}

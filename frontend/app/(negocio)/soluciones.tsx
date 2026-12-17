import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { router, Redirect, Href, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { ButtonCardSolucion, ButtonCleanUI } from '../../ui/Button';
import { BannerTemp } from '../../components/Catalogo/BannerTemp';
import { useAuthStore } from '../../store/useAuthStore';
import { puede } from '../../utils/roles';
import { solucionesService } from '../../features/soluciones/solucionesService';

interface TarjetaSolucion {
  id: number;
  nombre: string;
  ruta: string;
  icono: string;
}

export default function SolucionesScreen() {
  const { addHerramienta, removeHerramienta, setHerramientas, negocioId, rol } = useAuthStore();
  const [solucionEnProceso, setSolucionEnProceso] = useState<TarjetaSolucion | null>(null);
  const [instaladas, setInstaladas] = useState<number[]>([]);
  const [procesandoId, setProcesandoId] = useState<number | null>(null);

  const cargarInstaladas = useCallback(async () => {
    if (!negocioId) {
      setInstaladas([]);
      setHerramientas([]);
      return;
    }
    try {
      const solucionesDb = await solucionesService.obtenerSoluciones(negocioId);

      const herramientasFormateadas = solucionesDb.map((item: any) => {
        let iconoAsignado = 'apps-outline';
        if (item.solucion.nombre.toLowerCase() === 'agenda') iconoAsignado = 'calendar';
        if (item.solucion.nombre.toLowerCase() === 'lealtad') iconoAsignado = 'star';

        return {
          id: item.solucion.id,
          nombre: item.solucion.nombre,
          ruta: item.solucion.ruta_frontend || `/${item.solucion.nombre.toLowerCase()}`,
          icono: iconoAsignado
        };
      });

      setHerramientas(herramientasFormateadas);
      setInstaladas(solucionesDb.map((item: any) => item.solucion.id));
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudieron cargar las soluciones instaladas.');
    }
  }, [negocioId, setHerramientas]);

  useFocusEffect(
    useCallback(() => {
      if (!puede(rol, 'instalar_soluciones')) return;
      cargarInstaladas();
    }, [cargarInstaladas, rol])
  );

  if (!puede(rol, 'instalar_soluciones')) {
    return <Redirect href="/inicio" />;
  }

  const handleStartInstall = (id: number, nombre: string, ruta: string, icono: string) => {
    setSolucionEnProceso({ id, nombre, ruta, icono });
  };

  const handleCancelInstall = () => {
    setSolucionEnProceso(null);
  };

  const handleCompleteInstall = async () => {
    if (solucionEnProceso) {
      try {
        if (!negocioId) {
          Alert.alert("Error", "No se encontró tu ID de negocio. Inicia sesión nuevamente.");
          setSolucionEnProceso(null);
          return;
        }

        await solucionesService.instalarSolucion(negocioId, solucionEnProceso.id);

        addHerramienta({
          id: solucionEnProceso.id,
          nombre: solucionEnProceso.nombre,
          ruta: solucionEnProceso.ruta,
          icono: solucionEnProceso.icono
        });

        const rutaDestino = solucionEnProceso.ruta;

        setSolucionEnProceso(null);
        router.push(rutaDestino as Href);

      } catch (error: any) {
        Alert.alert("No se pudo instalar", error.message);
        setSolucionEnProceso(null);
      }
    }
  };

  const handleDesinstalar = (tarjeta: TarjetaSolucion) => {
    Alert.alert(
      "Desinstalar Solución",
      `¿Estás seguro que deseas eliminar ${tarjeta.nombre} de tu negocio?\n\nNo te preocupes, los datos históricos de tus clientes se mantendrán a salvo.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Desinstalar",
          style: "destructive",
          onPress: async () => {
            if (!negocioId) {
              Alert.alert("Error", "No se encontró tu ID de negocio. Inicia sesión nuevamente.");
              return;
            }
            try {
              setProcesandoId(tarjeta.id);
              await solucionesService.desinstalarSolucion(negocioId, tarjeta.id);
              removeHerramienta(tarjeta.id);
              await cargarInstaladas();
              Alert.alert("Éxito", `${tarjeta.nombre} se removió correctamente.`);
            } catch (error: any) {
              Alert.alert("Error", error.message);
            } finally {
              setProcesandoId(null);
            }
          }
        }
      ]
    );
  };

  const tarjetas: TarjetaSolucion[] = [
    { id: 1, nombre: 'Agenda', ruta: '/agenda', icono: 'calendar' },
    { id: 2, nombre: 'Lealtad', ruta: '/lealtad', icono: 'star' },
  ];

  const renderBotonDesinstalar = (tarjeta: TarjetaSolucion) => {
    if (procesandoId === tarjeta.id) {
      return <ActivityIndicator color="#dc2626" style={styles.procesando} />;
    }
    return (
      <ButtonCleanUI
        title="Desinstalar"
        iconLeft={<Ionicons name="trash-outline" size={18} color="#fff" />}
        mainColor="#dc2626"
        onPress={() => handleDesinstalar(tarjeta)}
      />
    );
  };

  const agendaInstalada = instaladas.includes(tarjetas[0].id);
  const lealtadInstalada = instaladas.includes(tarjetas[1].id);

  return (
    <View style={styles.container}>

      <View style={styles.header}>
        <Text style={styles.title}>Catálogo de Soluciones</Text>
        <Text style={styles.subtitle}>Potencia tu negocio con nuevas herramientas digitales de alto nivel.</Text>
      </View>

      <ScrollView style={styles.catalogContainer} showsVerticalScrollIndicator={false}>

        <ButtonCardSolucion
          title="Agenda"
          description={agendaInstalada ? "Instalada · Toca para abrir la herramienta." : "Gestión inteligente de citas y reservas en tiempo real."}
          iconName="calendar"
          watermarkIconName="calendar-outline"
          gradientColors={['#1e3a8a', '#3b82f6', '#00d4ff']}
          shadowColor="#3b82f6"
          onPress={() => agendaInstalada
            ? router.push(tarjetas[0].ruta as Href)
            : handleStartInstall(tarjetas[0].id, tarjetas[0].nombre, tarjetas[0].ruta, tarjetas[0].icono)}
        />
        {agendaInstalada ? renderBotonDesinstalar(tarjetas[0]) : null}

        <ButtonCardSolucion
          title="Lealtad"
          description={lealtadInstalada ? "Instalada · Toca para abrir la herramienta." : "Fideliza a tus clientes con puntos, sellos y ofertas dinámicas."}
          iconName="star"
          watermarkIconName="star-outline"
          gradientColors={['#4c1d95', '#8b5cf6', '#d946ef']}
          shadowColor="#8b5cf6"
          onPress={() => lealtadInstalada
            ? router.push(tarjetas[1].ruta as Href)
            : handleStartInstall(tarjetas[1].id, tarjetas[1].nombre, tarjetas[1].ruta, tarjetas[1].icono)}
        />
        {lealtadInstalada ? renderBotonDesinstalar(tarjetas[1]) : null}

      </ScrollView>

      <BannerTemp
        isVisible={solucionEnProceso !== null}
        solucionNombre={solucionEnProceso?.nombre || ''}
        onCancel={handleCancelInstall}
        onComplete={handleCompleteInstall}
      />

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 20, paddingTop: 50 },
  header: { marginBottom: 40, marginTop: 10 },
  title: { fontSize: 34, fontWeight: '800', color: '#0f172a', letterSpacing: 0.5, textShadowColor: 'rgba(0, 0, 0, 0.05)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 4 },
  subtitle: { fontSize: 16, color: '#475569', marginTop: 10, lineHeight: 24, fontWeight: '400', letterSpacing: 0.3 },
  catalogContainer: { flex: 1, width: '100%' },
  procesando: { marginVertical: 10 }
});

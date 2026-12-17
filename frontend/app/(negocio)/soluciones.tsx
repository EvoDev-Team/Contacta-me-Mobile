import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { router, Redirect, Href, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { ButtonCardSolucion, ButtonCleanUI } from '../../ui/Button';
import { BannerTemp } from '../../components/Catalogo/BannerTemp';
import { useAuthStore } from '../../store/useAuthStore';
import { puede } from '../../utils/roles';
import { solucionesService } from '../../features/soluciones/solucionesService';

type RutaSolucion = '/agenda' | '/lealtad';

const UI_SOLUCIONES: Record<RutaSolucion, {
  iconName: string;
  watermarkIconName: string;
  gradientColors: readonly [string, string, ...string[]];
  shadowColor: string;
  descripcion: string;
  icono: string;
}> = {
  '/agenda': {
    iconName: 'calendar',
    watermarkIconName: 'calendar-outline',
    gradientColors: ['#1e3a8a', '#3b82f6', '#00d4ff'],
    shadowColor: '#3b82f6',
    descripcion: 'Gestión inteligente de citas y reservas en tiempo real.',
    icono: 'calendar',
  },
  '/lealtad': {
    iconName: 'star',
    watermarkIconName: 'star-outline',
    gradientColors: ['#4c1d95', '#8b5cf6', '#d946ef'],
    shadowColor: '#8b5cf6',
    descripcion: 'Fideliza a tus clientes con puntos, sellos y ofertas dinámicas.',
    icono: 'star',
  },
};

const esRutaConocida = (ruta: string | null | undefined): ruta is RutaSolucion =>
  ruta === '/agenda' || ruta === '/lealtad';

interface TarjetaSolucion {
  id: number;
  nombre: string;
  ruta: RutaSolucion;
  iconName: string;
  watermarkIconName: string;
  gradientColors: readonly [string, string, ...string[]];
  shadowColor: string;
  descripcion: string;
  icono: string;
}

interface SolucionCatalogo {
  id: number;
  nombre: string;
  descripcion: string | null;
  ruta_frontend: string | null;
  es_premium_exclusiva: boolean;
}

interface SolucionEnProceso {
  id: number;
  nombre: string;
  ruta: string;
  icono: string;
}

export default function SolucionesScreen() {
  const { addHerramienta, removeHerramienta, setHerramientas, negocioId, rol } = useAuthStore();
  const [solucionEnProceso, setSolucionEnProceso] = useState<SolucionEnProceso | null>(null);
  const [tarjetas, setTarjetas] = useState<TarjetaSolucion[]>([]);
  const [instaladas, setInstaladas] = useState<number[]>([]);
  const [procesandoId, setProcesandoId] = useState<number | null>(null);

  const cargarSoluciones = useCallback(async () => {
    if (!negocioId) {
      setTarjetas([]);
      setInstaladas([]);
      setHerramientas([]);
      return;
    }
    try {
      const [catalogoData, solucionesDb] = await Promise.all([
        solucionesService.obtenerCatalogoSoluciones(),
        solucionesService.obtenerSoluciones(negocioId),
      ]);

      const tarjetasCatalogo = (catalogoData as SolucionCatalogo[]).reduce<TarjetaSolucion[]>((acc, solucion) => {
        const ruta = solucion.ruta_frontend;
        if (!esRutaConocida(ruta)) return acc;
        const ui = UI_SOLUCIONES[ruta];
        acc.push({
          id: solucion.id,
          nombre: solucion.nombre,
          ruta,
          iconName: ui.iconName,
          watermarkIconName: ui.watermarkIconName,
          gradientColors: ui.gradientColors,
          shadowColor: ui.shadowColor,
          descripcion: ui.descripcion,
          icono: ui.icono,
        });
        return acc;
      }, []);

      const herramientasFormateadas = solucionesDb.map((item: any) => {
        const ruta = item.solucion.ruta_frontend || `/${item.solucion.nombre.toLowerCase()}`;
        const iconoAsignado = esRutaConocida(ruta) ? UI_SOLUCIONES[ruta].icono : 'apps-outline';

        return {
          id: item.solucion.id,
          nombre: item.solucion.nombre,
          ruta,
          icono: iconoAsignado,
        };
      });

      setTarjetas(tarjetasCatalogo);
      setHerramientas(herramientasFormateadas);
      setInstaladas(solucionesDb.map((item: any) => item.solucion.id));
    } catch (error: any) {
      setTarjetas([]);
      Alert.alert('Error', error.message || 'No se pudieron cargar las soluciones.');
    }
  }, [negocioId, setHerramientas]);

  useFocusEffect(
    useCallback(() => {
      if (!puede(rol, 'instalar_soluciones')) return;
      cargarSoluciones();
    }, [cargarSoluciones, rol])
  );

  if (!puede(rol, 'instalar_soluciones')) {
    return <Redirect href="/inicio" />;
  }

  const handleStartInstall = (tarjeta: TarjetaSolucion) => {
    setSolucionEnProceso({
      id: tarjeta.id,
      nombre: tarjeta.nombre,
      ruta: tarjeta.ruta,
      icono: tarjeta.icono,
    });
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
              await cargarSoluciones();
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

  const renderBotonDesinstalar = (tarjeta: TarjetaSolucion) => {
    if (procesandoId === tarjeta.id) {
      return <ActivityIndicator color="#dc2626" />;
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

  return (
    <View style={styles.container}>

      <View style={styles.header}>
        <Text style={styles.title}>Catálogo de Soluciones</Text>
        <Text style={styles.subtitle}>Potencia tu negocio con nuevas herramientas digitales de alto nivel.</Text>
      </View>

      <ScrollView
        style={styles.catalogContainer}
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {tarjetas.map((tarjeta) => {
          const estaInstalada = instaladas.includes(tarjeta.id);
          return (
            <React.Fragment key={tarjeta.id}>
              <ButtonCardSolucion
                title={tarjeta.nombre}
                description={estaInstalada ? "Instalada · Toca para abrir la herramienta." : tarjeta.descripcion}
                iconName={tarjeta.iconName}
                watermarkIconName={tarjeta.watermarkIconName}
                gradientColors={tarjeta.gradientColors}
                shadowColor={tarjeta.shadowColor}
                onPress={() => estaInstalada
                  ? router.push(tarjeta.ruta as Href)
                  : handleStartInstall(tarjeta)}
              />
              {estaInstalada ? (
                <View style={styles.accionesTarjeta}>
                  {renderBotonDesinstalar(tarjeta)}
                </View>
              ) : null}
            </React.Fragment>
          );
        })}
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
  accionesTarjeta: { marginTop: 8, marginBottom: 24, width: '100%' }
});

import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet, TouchableOpacity,
  RefreshControl, ActivityIndicator, Alert, Platform,
} from 'react-native';
import { SafeAreaView }  from 'react-native-safe-area-context';
import { Ionicons }      from '@expo/vector-icons';
import MapView, { Marker, Callout } from 'react-native-maps';
import { useFocusEffect } from '@react-navigation/native';

import { supabase }   from '../lib/supabase';
import { useAuth }    from '../context/AuthContext';
import MaterialCard   from '../components/MaterialCard';

const C = {
  primary:    '#00C853',
  bg:         '#F0F4F8',
  card:       '#FFFFFF',
  text:       '#1A2332',
  textLight:  '#6B7280',
};

// ─── Estadísticas estáticas para la demo ─────────────────────────────
const STATS = [
  { label: 'KG Recuperados', value: '12,847', icon: 'scale-outline',     color: '#00C853' },
  { label: 'Materiales',     value: '342',    icon: 'cube-outline',       color: '#3B82F6' },
  { label: 'Usuarios',       value: '1,209',  icon: 'people-outline',     color: '#8B5CF6' },
];

const CATEGORIAS = ['Todas', 'Madera', 'Cartón', 'Plástico', 'Metal', 'Vidrio', 'Electrónico', 'Textil', 'Orgánico'];

export default function HomeScreen({ navigation }) {
  const { user } = useAuth();

  const [materiales,    setMateriales]    = useState([]);
  const [filtrados,     setFiltrados]     = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [refreshing,    setRefreshing]    = useState(false);
  const [vistaActiva,   setVistaActiva]   = useState('lista');    // 'lista' | 'mapa'
  const [catActiva,     setCatActiva]     = useState('Todas');

  // ─── Fetch materiales ─────────────────────────────────────────────
  const fetchMateriales = async () => {
    try {
      const { data, error } = await supabase
        .from('materiales_disponibles')
        .select('*')
        .eq('estado', 'Disponible')
        .order('fecha_publicacion', { ascending: false });

      if (error) throw error;
      setMateriales(data ?? []);
      setFiltrados(data ?? []);
    } catch (e) {
      Alert.alert('Error', 'No se pudieron cargar los materiales: ' + e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Recarga al enfocar la pantalla
  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      fetchMateriales();
    }, [])
  );

  // ─── Filtro por categoría ─────────────────────────────────────────
  useEffect(() => {
    if (catActiva === 'Todas') {
      setFiltrados(materiales);
    } else {
      setFiltrados(materiales.filter(m => m.categoria === catActiva));
    }
  }, [catActiva, materiales]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchMateriales();
  };

  // ─── Región inicial del mapa (San Luis Río Colorado, Sonora) ──────
  const mapRegion = {
    latitude:       32.4561,
    longitude:     -114.7744,
    latitudeDelta:  0.09,
    longitudeDelta: 0.09,
  };

  // ─── Componente Header ────────────────────────────────────────────
  const ListHeader = () => (
    <>
      {/* Stats Dashboard */}
      <View style={styles.statsRow}>
        {STATS.map(s => (
          <View key={s.label} style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: s.color + '20' }]}>
              <Ionicons name={s.icon} size={18} color={s.color} />
            </View>
            <Text style={styles.statValue}>{s.value}</Text>
            <Text style={styles.statLabel}>{s.label}</Text>
          </View>
        ))}
      </View>

      {/* Switch lista / mapa */}
      <View style={styles.switchRow}>
        <TouchableOpacity
          style={[styles.switchBtn, vistaActiva === 'lista' && styles.switchActive]}
          onPress={() => setVistaActiva('lista')}
        >
          <Ionicons name="list" size={16} color={vistaActiva === 'lista' ? '#FFF' : C.textLight} />
          <Text style={[styles.switchTxt, vistaActiva === 'lista' && { color: '#FFF' }]}>Lista</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.switchBtn, vistaActiva === 'mapa' && styles.switchActive]}
          onPress={() => setVistaActiva('mapa')}
        >
          <Ionicons name="map" size={16} color={vistaActiva === 'mapa' ? '#FFF' : C.textLight} />
          <Text style={[styles.switchTxt, vistaActiva === 'mapa' && { color: '#FFF' }]}>Mapa</Text>
        </TouchableOpacity>
      </View>

      {/* Filtros de categoría */}
      {vistaActiva === 'lista' && (
        <FlatList
          data={CATEGORIAS}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={i => i}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.chip, catActiva === item && styles.chipActive]}
              onPress={() => setCatActiva(item)}
            >
              <Text style={[styles.chipTxt, catActiva === item && styles.chipTxtActive]}>
                {item}
              </Text>
            </TouchableOpacity>
          )}
        />
      )}
    </>
  );

  // ─── Vista de Mapa ────────────────────────────────────────────────
  const MapaView = () => (
    <View style={styles.mapContainer}>
      <MapView style={styles.map} initialRegion={mapRegion}>
        {filtrados
          .filter(m => m.ubicacion_lat && m.ubicacion_lng)
          .map(m => (
            <Marker
              key={m.id}
              coordinate={{ latitude: m.ubicacion_lat, longitude: m.ubicacion_lng }}
              title={m.titulo}
              description={m.categoria}
              pinColor={C.primary}
            >
              <View style={styles.markerBubble}>
                <Ionicons name="leaf" size={14} color="#FFF" />
              </View>
              <Callout onPress={() => navigation.navigate('Detalle', { material: m })}>
                <View style={styles.callout}>
                  <Text style={styles.calloutTitle} numberOfLines={2}>{m.titulo}</Text>
                  <Text style={styles.calloutCat}>{m.categoria}</Text>
                  <Text style={styles.calloutAction}>Toca para ver detalle →</Text>
                </View>
              </Callout>
            </Marker>
          ))
        }
      </MapView>

      {filtrados.filter(m => m.ubicacion_lat).length === 0 && (
        <View style={styles.mapEmpty}>
          <Text style={styles.mapEmptyTxt}>No hay materiales con ubicación</Text>
        </View>
      )}
    </View>
  );

  // ─── Render principal ─────────────────────────────────────────────
  if (loading) {
    return (
      <SafeAreaView style={styles.center} edges={['top']}>
        <ActivityIndicator size="large" color={C.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <View>
          <Text style={styles.greeting}>♻️  Ecotrueque</Text>
          <Text style={styles.subtitle}>Economía circular urbana</Text>
        </View>
        <TouchableOpacity
          style={styles.notifBtn}
          onPress={() => navigation.navigate('Notificaciones')}
        >
          <Ionicons name="notifications-outline" size={22} color={C.text} />
        </TouchableOpacity>
      </View>

      {vistaActiva === 'mapa' ? (
        <>
          <ListHeader />
          <MapaView />
        </>
      ) : (
        <FlatList
          data={filtrados}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <MaterialCard
              item={item}
              onPress={() => navigation.navigate('Detalle', { material: item })}
            />
          )}
          ListHeaderComponent={<ListHeader />}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[C.primary]} />
          }
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Ionicons name="cube-outline" size={54} color="#D1D5DB" />
              <Text style={styles.emptyTxt}>No hay materiales disponibles</Text>
              <Text style={styles.emptySubtxt}>¡Sé el primero en publicar!</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root:    { flex: 1, backgroundColor: C.bg },
  center:  { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: C.bg },
  topBar:  {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 14,
    backgroundColor: C.card,
    shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 2 }, shadowRadius: 8, elevation: 3,
  },
  greeting:    { fontSize: 20, fontWeight: '800', color: C.text },
  subtitle:    { fontSize: 12, color: C.textLight, marginTop: 1 },
  notifBtn:    {
    width: 40, height: 40, borderRadius: 20, backgroundColor: C.bg,
    alignItems: 'center', justifyContent: 'center',
  },
  // Stats
  statsRow:    { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 16, gap: 10 },
  statCard:    {
    flex: 1, backgroundColor: C.card, borderRadius: 16, padding: 12, alignItems: 'center',
    shadowColor: '#000', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 3 }, shadowRadius: 8, elevation: 3,
  },
  statIcon:    { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  statValue:   { fontSize: 16, fontWeight: '800', color: C.text },
  statLabel:   { fontSize: 9, color: C.textLight, textAlign: 'center', marginTop: 2 },
  // Switch
  switchRow:   {
    flexDirection: 'row', marginHorizontal: 16, marginBottom: 12,
    backgroundColor: '#E5E7EB', borderRadius: 12, padding: 3,
  },
  switchBtn:   { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 8, borderRadius: 10, gap: 5 },
  switchActive:{ backgroundColor: C.primary, shadowColor: C.primary, shadowOpacity: 0.35, shadowOffset: { width: 0, height: 3 }, shadowRadius: 6, elevation: 4 },
  switchTxt:   { fontSize: 14, fontWeight: '600', color: C.textLight },
  // Chips
  chip:        {
    paddingHorizontal: 14, paddingVertical: 7, marginRight: 8,
    backgroundColor: C.card, borderRadius: 20, borderWidth: 1.5, borderColor: '#E5E7EB',
  },
  chipActive:  { backgroundColor: C.primary, borderColor: C.primary },
  chipTxt:     { fontSize: 13, fontWeight: '600', color: C.textLight },
  chipTxtActive: { color: '#FFF' },
  // List
  listContent: { paddingHorizontal: 16, paddingBottom: 24 },
  emptyWrap:   { alignItems: 'center', paddingTop: 40 },
  emptyTxt:    { fontSize: 17, fontWeight: '700', color: '#9CA3AF', marginTop: 12 },
  emptySubtxt: { fontSize: 13, color: '#D1D5DB', marginTop: 4 },
  // Map
  mapContainer:{ flex: 1, marginHorizontal: 16, borderRadius: 18, overflow: 'hidden', marginBottom: 12 },
  map:         { flex: 1, minHeight: 420 },
  markerBubble:{
    width: 32, height: 32, borderRadius: 16, backgroundColor: C.primary,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#FFF',
    shadowColor: '#000', shadowOpacity: 0.3, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4, elevation: 5,
  },
  callout:     { width: 180, padding: 8 },
  calloutTitle:{ fontSize: 14, fontWeight: '700', color: C.text },
  calloutCat:  { fontSize: 12, color: C.textLight, marginTop: 2 },
  calloutAction: { fontSize: 11, color: C.primary, marginTop: 6, fontWeight: '600' },
  mapEmpty:    {
    position: 'absolute', top: '45%', alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10,
  },
  mapEmptyTxt: { color: '#FFF', fontSize: 14, fontWeight: '600' },
});

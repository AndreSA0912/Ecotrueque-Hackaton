import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, FlatList,
  Alert, ActivityIndicator, ScrollView,
} from 'react-native';
import { SafeAreaView }   from 'react-native-safe-area-context';
import { Ionicons }       from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { supabase } from '../lib/supabase';
import { useAuth }  from '../context/AuthContext';
import { CATEGORY_COLORS, timeAgo } from '../components/MaterialCard';

const C = {
  primary:    '#00C853',
  bg:         '#F0F4F8',
  card:       '#FFFFFF',
  text:       '#1A2332',
  textLight:  '#6B7280',
  error:      '#EF4444',
};

export default function PerfilScreen({ navigation }) {
  const { user, perfil, signOut, fetchPerfil } = useAuth();

  const [misMateriales, setMisMateriales] = useState([]);
  const [stats,         setStats]         = useState({ total: 0, reclamados: 0, pendientes: 0 });
  const [loading,       setLoading]       = useState(true);

  // ─── Carga datos del perfil ────────────────────────────────────────
  const fetchData = async () => {
    try {
      const { data, error } = await supabase
        .from('materiales_disponibles')
        .select('*')
        .eq('usuario_id', user.id)
        .order('fecha_publicacion', { ascending: false });

      if (error) throw error;

      const lista = data ?? [];
      setMisMateriales(lista);
      setStats({
        total:      lista.length,
        reclamados: lista.filter(m => m.estado === 'Reclamado').length,
        pendientes: lista.filter(m => m.estado === 'Disponible').length,
      });
      if (fetchPerfil) fetchPerfil(user.id);
    } catch (e) {
      Alert.alert('Error', 'No se pudieron cargar tus materiales: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      fetchData();
    }, [])
  );

  // ─── Eliminar material ─────────────────────────────────────────────
  const handleEliminar = (id) => {
    Alert.alert(
      '¿Eliminar material?',
      'Esta acción es irreversible.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar', style: 'destructive', onPress: async () => {
            try {
              const { error } = await supabase
                .from('materiales_disponibles')
                .delete()
                .eq('id', id);
              if (error) throw error;
              fetchData();
            } catch (e) {
              Alert.alert('Error al eliminar', e.message);
            }
          },
        },
      ]
    );
  };

  // ─── Logout ────────────────────────────────────────────────────────
  const handleLogout = () => {
    Alert.alert('Cerrar sesión', '¿Estás seguro?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Salir', style: 'destructive', onPress: signOut },
    ]);
  };

  const ESTAT_CONFIG = {
    Disponible: { bg: '#DCFCE7', text: '#15803D' },
    Reclamado:  { bg: '#FEE2E2', text: '#DC2626' },
    Reservado:  { bg: '#FEF3C7', text: '#92400E' },
  };

  const MiMaterialItem = ({ item }) => {
    const pal   = CATEGORY_COLORS[item.categoria] ?? { bg: '#E5E7EB', text: '#374151' };
    const estat = ESTAT_CONFIG[item.estado] ?? ESTAT_CONFIG.Disponible;
    return (
      <TouchableOpacity
        style={styles.myCard}
        onPress={() => navigation.navigate('Detalle', { material: item })}
        activeOpacity={0.85}
      >
        <View style={[styles.myCardLeft, { backgroundColor: pal.bg }]}>
          <Ionicons name="cube-outline" size={22} color={pal.text} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.myCardTitle} numberOfLines={1}>{item.titulo}</Text>
          <View style={styles.myCardMeta}>
            <Text style={[styles.myCardCat, { color: pal.text }]}>{item.categoria}</Text>
            <View style={[styles.myCardEstado, { backgroundColor: estat.bg }]}>
              <Text style={[styles.myCardEstadoTxt, { color: estat.text }]}>{item.estado}</Text>
            </View>
          </View>
          <Text style={styles.myCardTime}>🕐 {timeAgo(item.fecha_publicacion)}</Text>
        </View>
        <TouchableOpacity
          style={styles.deleteBtn}
          onPress={() => handleEliminar(item.id)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="trash-outline" size={18} color={C.error} />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={C.primary} />
        </View>
      ) : (
        <FlatList
          data={misMateriales}
          keyExtractor={i => i.id}
          renderItem={({ item }) => <MiMaterialItem item={item} />}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <>
              {/* Avatar + nombre */}
              <View style={styles.profileHeader}>
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarLetter}>
                    {perfil?.nombre?.charAt(0)?.toUpperCase() ?? user?.email?.charAt(0)?.toUpperCase() ?? '?'}
                  </Text>
                </View>
                <Text style={styles.profileName}>{perfil?.nombre ?? 'Usuario'}</Text>
                <Text style={styles.profileEmail}>{user?.email}</Text>
                {perfil?.telefono ? (
                  <View style={styles.phoneRow}>
                    <Ionicons name="call-outline" size={13} color={C.textLight} />
                    <Text style={styles.phoneText}>{perfil.telefono}</Text>
                  </View>
                ) : null}
              </View>

              {/* Stats */}
              <View style={styles.statsRow}>
                {[
                  { label: 'Publicados', value: stats.total,     color: '#3B82F6', icon: 'cube-outline'           },
                  { label: 'Activos',    value: stats.pendientes, color: C.primary,  icon: 'checkmark-circle-outline' },
                  { label: 'Reclamados', value: stats.reclamados, color: '#EF4444', icon: 'archive-outline'        },
                ].map(s => (
                  <View key={s.label} style={styles.statCard}>
                    <View style={[styles.statIcon, { backgroundColor: s.color + '20' }]}>
                      <Ionicons name={s.icon} size={18} color={s.color} />
                    </View>
                    <Text style={[styles.statValue, { color: s.color }]}>{s.value}</Text>
                    <Text style={styles.statLabel}>{s.label}</Text>
                  </View>
                ))}
              </View>

              <Text style={styles.sectionTitle}>Mis publicaciones</Text>
            </>
          }
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Ionicons name="cube-outline" size={54} color="#D1D5DB" />
              <Text style={styles.emptyTxt}>Aún no tienes publicaciones</Text>
              <TouchableOpacity
                style={styles.btnPublicar}
                onPress={() => navigation.navigate('Publicar')}
              >
                <Ionicons name="add-circle-outline" size={18} color="#FFF" />
                <Text style={styles.btnPublicarTxt}>Publicar material</Text>
              </TouchableOpacity>
            </View>
          }
          ListFooterComponent={
            <TouchableOpacity style={styles.btnLogout} onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={20} color={C.error} />
              <Text style={styles.btnLogoutTxt}>Cerrar sesión</Text>
            </TouchableOpacity>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root:   { flex: 1, backgroundColor: C.bg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list:   { paddingBottom: 40 },
  // Profile Header
  profileHeader: {
    alignItems: 'center', paddingVertical: 28,
    backgroundColor: C.card,
    shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 3 }, shadowRadius: 8, elevation: 3,
    marginBottom: 4,
  },
  avatarCircle: {
    width: 86, height: 86, borderRadius: 43,
    backgroundColor: C.primary,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: C.primary, shadowOpacity: 0.4, shadowOffset: { width: 0, height: 6 }, shadowRadius: 14, elevation: 10,
    marginBottom: 12,
  },
  avatarLetter:   { fontSize: 38, fontWeight: '800', color: '#FFF' },
  profileName:    { fontSize: 22, fontWeight: '800', color: C.text },
  profileEmail:   { fontSize: 14, color: C.textLight, marginTop: 2 },
  phoneRow:       { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  phoneText:      { fontSize: 13, color: C.textLight },
  // Stats
  statsRow: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 16, gap: 10 },
  statCard: {
    flex: 1, backgroundColor: C.card, borderRadius: 16, padding: 12, alignItems: 'center',
    shadowColor: '#000', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 3 }, shadowRadius: 8, elevation: 3,
  },
  statIcon:  { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  statValue: { fontSize: 20, fontWeight: '800' },
  statLabel: { fontSize: 10, color: C.textLight, marginTop: 2 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: C.text, paddingHorizontal: 16, marginBottom: 10 },
  // My Material Item
  myCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: C.card, marginHorizontal: 16, marginBottom: 10,
    borderRadius: 16, padding: 14,
    shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 3 }, shadowRadius: 8, elevation: 3,
  },
  myCardLeft:    { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  myCardTitle:   { fontSize: 15, fontWeight: '700', color: C.text },
  myCardMeta:    { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3 },
  myCardCat:     { fontSize: 12, fontWeight: '700' },
  myCardEstado:  { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  myCardEstadoTxt: { fontSize: 11, fontWeight: '700' },
  myCardTime:    { fontSize: 11, color: C.textLight, marginTop: 3 },
  deleteBtn:     { padding: 4 },
  // Empty
  emptyWrap:     { alignItems: 'center', paddingTop: 30, paddingHorizontal: 20 },
  emptyTxt:      { fontSize: 16, fontWeight: '700', color: '#9CA3AF', marginTop: 12, marginBottom: 20 },
  btnPublicar:   {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: C.primary, borderRadius: 14,
    paddingHorizontal: 20, paddingVertical: 12,
    shadowColor: C.primary, shadowOpacity: 0.35, shadowOffset: { width: 0, height: 4 }, shadowRadius: 10, elevation: 6,
  },
  btnPublicarTxt: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  // Logout
  btnLogout: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    marginHorizontal: 16, marginTop: 20,
    borderWidth: 2, borderColor: C.error, borderRadius: 16, paddingVertical: 14,
  },
  btnLogoutTxt: { color: C.error, fontSize: 16, fontWeight: '700' },
});

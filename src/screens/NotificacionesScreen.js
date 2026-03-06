import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View, Text, FlatList, StyleSheet, TouchableOpacity,
  ActivityIndicator, Alert, RefreshControl,
} from 'react-native';
import { SafeAreaView }   from 'react-native-safe-area-context';
import { Ionicons }       from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { supabase } from '../lib/supabase';
import { useAuth }  from '../context/AuthContext';

const C = {
  primary:    '#00C853',
  bg:         '#F0F4F8',
  card:       '#FFFFFF',
  text:       '#1A2332',
  textLight:  '#6B7280',
  border:     '#E5E7EB',
  error:      '#EF4444',
  warning:    '#F59E0B',
};

const ESTADO_BADGE = {
  Pendiente: { bg: '#FEF3C7', text: '#92400E', icon: 'time-outline'          },
  Aceptada:  { bg: '#DCFCE7', text: '#15803D', icon: 'checkmark-circle-outline' },
  Rechazada: { bg: '#FEE2E2', text: '#DC2626', icon: 'close-circle-outline'  },
};

export default function NotificacionesScreen({ navigation }) {
  const { user, setPendingCount, fetchPendingCount } = useAuth();

  const [tab,        setTab]        = useState('recibidas');   // 'recibidas' | 'enviadas'
  const [recibidas,  setRecibidas]  = useState([]);
  const [enviadas,   setEnviadas]   = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [acting,     setActing]     = useState(null);   // id de la solicitud en proceso
  const channelRef = useRef(null);

  // ─── Carga solicitudes recibidas (material mío) ──────────────────────
  const fetchRecibidas = async () => {
    try {
      // 1. Mis materiales
      const { data: mats } = await supabase
        .from('materiales_disponibles')
        .select('id')
        .eq('usuario_id', user.id);

      if (!mats || mats.length === 0) { setRecibidas([]); return; }

      // 2. Solicitudes sobre mis materiales
      const { data, error } = await supabase
        .from('solicitudes_reclamo')
        .select('id, estado, fecha_solicitud, material_id, solicitante_id, materiales_disponibles ( id, titulo, categoria, estado )')
        .in('material_id', mats.map(m => m.id))
        .order('fecha_solicitud', { ascending: false });

      if (error) throw error;

      // 3. Perfiles de los solicitantes (consulta separada)
      const ids = [...new Set((data ?? []).map(s => s.solicitante_id))];
      let perfilesMap = {};
      if (ids.length > 0) {
        const { data: pData } = await supabase
          .from('perfiles').select('id, nombre, telefono').in('id', ids);
        (pData ?? []).forEach(p => { perfilesMap[p.id] = p; });
      }

      setRecibidas((data ?? []).map(s => ({ ...s, perfiles: perfilesMap[s.solicitante_id] ?? null })));
    } catch (e) {
      Alert.alert('Error', 'No se pudieron cargar las solicitudes recibidas: ' + e.message);
    }
  };

  // ─── Carga solicitudes que yo envié ────────────────────────────────
  const fetchEnviadas = async () => {
    try {
      // 1. Solicitudes enviadas por mí
      const { data, error } = await supabase
        .from('solicitudes_reclamo')
        .select('id, estado, fecha_solicitud, materiales_disponibles ( id, titulo, categoria, usuario_id )')
        .eq('solicitante_id', user.id)
        .order('fecha_solicitud', { ascending: false });

      if (error) throw error;

      // 2. Perfiles de los dueños de los materiales (consulta separada)
      const duenIds = [...new Set((data ?? []).map(s => s.materiales_disponibles?.usuario_id).filter(Boolean))];
      let duenMap = {};
      if (duenIds.length > 0) {
        const { data: pData } = await supabase
          .from('perfiles').select('id, nombre').in('id', duenIds);
        (pData ?? []).forEach(p => { duenMap[p.id] = p; });
      }

      setEnviadas((data ?? []).map(s => ({
        ...s,
        materiales_disponibles: s.materiales_disponibles
          ? { ...s.materiales_disponibles, perfiles: duenMap[s.materiales_disponibles.usuario_id] ?? null }
          : null,
      })));
    } catch (e) {
      Alert.alert('Error', 'No se pudieron cargar tus solicitudes enviadas: ' + e.message);
    }
  };

  const fetchAll = async (silent = false) => {
    if (!silent) setLoading(true);
    await Promise.all([fetchRecibidas(), fetchEnviadas()]);
    setLoading(false);
    setRefreshing(false);
    // Al abrir la pantalla, resetear el badge
    setPendingCount(0);
  };

  // ─── Al enfocar: cargar datos y limpiar badge ───────────────────────
  useFocusEffect(
    useCallback(() => {
      fetchAll();

      // Suscripción realtime mientras esta pantalla está activa
      channelRef.current = supabase
        .channel(`notif-screen-${user.id}-${Date.now()}`)
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table:  'solicitudes_reclamo',
        }, (payload) => {
          // Si la nueva solicitud es para uno de mis materiales, recargar
          fetchAll(true);
        })
        .on('postgres_changes', {
          event: 'UPDATE',
          schema: 'public',
          table:  'solicitudes_reclamo',
        }, () => {
          fetchAll(true);
        })
        .subscribe();

      return () => {
        if (channelRef.current) {
          supabase.removeChannel(channelRef.current);
          channelRef.current = null;
        }
      };
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchAll(true);  // silent=true: no muestra el spinner grande, solo el pull-to-refresh
  };

  // ─── Aceptar solicitud ────────────────────────────────────────────
  const handleAceptar = (solicitud) => {
    Alert.alert(
      '¿Aceptar solicitud?',
      `Aceptarás la solicitud de ${solicitud.perfiles?.nombre ?? 'Usuario'}.\nEl material pasará a estado "Reclamado".`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Aceptar', onPress: async () => {
            setActing(solicitud.id);
            try {
              // 1. Actualizar solicitud a "Aceptada"
              const { error: e1 } = await supabase
                .from('solicitudes_reclamo')
                .update({ estado: 'Aceptada' })
                .eq('id', solicitud.id);
              if (e1) throw e1;

              // 2. Marcar el material como "Reclamado"
              const { error: e2 } = await supabase
                .from('materiales_disponibles')
                .update({ estado: 'Reclamado' })
                .eq('id', solicitud.material_id);
              if (e2) throw e2;

              // 3. Rechazar las demás solicitudes pendientes del mismo material
              await supabase
                .from('solicitudes_reclamo')
                .update({ estado: 'Rechazada' })
                .eq('material_id', solicitud.material_id)
                .eq('estado', 'Pendiente')
                .neq('id', solicitud.id);

              Alert.alert('✅ Aceptada', 'El material fue marcado como reclamado y se notificó al solicitante.');
              fetchAll();
            } catch (e) {
              Alert.alert('Error', e.message);
            } finally {
              setActing(null);
            }
          },
        },
      ]
    );
  };

  // ─── Rechazar solicitud ───────────────────────────────────────────
  const handleRechazar = async (solicitud) => {
    Alert.alert(
      '¿Rechazar solicitud?',
      'El solicitante verá su solicitud como rechazada.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Rechazar', style: 'destructive', onPress: async () => {
            setActing(solicitud.id);
            try {
              const { error } = await supabase
                .from('solicitudes_reclamo')
                .update({ estado: 'Rechazada' })
                .eq('id', solicitud.id);
              if (error) throw error;
              fetchAll();
            } catch (e) {
              Alert.alert('Error', e.message);
            } finally {
              setActing(null);
            }
          },
        },
      ]
    );
  };

  // ─── Tarjeta Recibida ─────────────────────────────────────────────
  const RecibidaItem = ({ item }) => {
    const badge   = ESTADO_BADGE[item.estado] ?? ESTADO_BADGE.Pendiente;
    const isPending = item.estado === 'Pendiente';
    const isActing  = acting === item.id;
    const material  = item.materiales_disponibles;

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={20} color={C.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardName}>{item.perfiles?.nombre ?? 'Usuario'}</Text>
            {item.perfiles?.telefono
              ? <Text style={styles.cardSub}>{item.perfiles.telefono}</Text>
              : null
            }
          </View>
          <View style={[styles.estadoBadge, { backgroundColor: badge.bg }]}>
            <Ionicons name={badge.icon} size={12} color={badge.text} />
            <Text style={[styles.estadoTxt, { color: badge.text }]}>{item.estado}</Text>
          </View>
        </View>

        <View style={styles.materialInfo}>
          <Ionicons name="cube-outline" size={14} color={C.textLight} />
          <Text style={styles.materialTxt} numberOfLines={1}>
            {material?.titulo ?? 'Material eliminado'}
          </Text>
          <Text style={styles.catPill}>{material?.categoria}</Text>
        </View>

        {isPending && material?.estado === 'Disponible' && (
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.btnAceptar}
              onPress={() => handleAceptar(item)}
              disabled={isActing}
            >
              {isActing
                ? <ActivityIndicator size="small" color="#FFF" />
                : <>
                    <Ionicons name="checkmark" size={16} color="#FFF" />
                    <Text style={styles.btnAceptarTxt}>Aceptar</Text>
                  </>
              }
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.btnRechazar}
              onPress={() => handleRechazar(item)}
              disabled={isActing}
            >
              <Ionicons name="close" size={16} color={C.error} />
              <Text style={styles.btnRechazarTxt}>Rechazar</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  // ─── Tarjeta Enviada ──────────────────────────────────────────────
  const EnviadaItem = ({ item }) => {
    const badge    = ESTADO_BADGE[item.estado] ?? ESTADO_BADGE.Pendiente;
    const material = item.materiales_disponibles;
    const dueno    = material?.perfiles;

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={[styles.avatar, { backgroundColor: '#DBEAFE' }]}>
            <Ionicons name="cube-outline" size={20} color="#3B82F6" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardName} numberOfLines={1}>{material?.titulo ?? 'Material eliminado'}</Text>
            <Text style={styles.cardSub}>Por {dueno?.nombre ?? 'Usuario'}</Text>
          </View>
          <View style={[styles.estadoBadge, { backgroundColor: badge.bg }]}>
            <Ionicons name={badge.icon} size={12} color={badge.text} />
            <Text style={[styles.estadoTxt, { color: badge.text }]}>{item.estado}</Text>
          </View>
        </View>

        {item.estado === 'Pendiente' && (
          <Text style={styles.pendingNote}>
            ⏳ Esperando respuesta del publicador
          </Text>
        )}
        {item.estado === 'Aceptada' && (
          <Text style={styles.acceptNote}>
            🎉 ¡Tu solicitud fue aceptada! Contacta al publicador para coordinar.
          </Text>
        )}
        {item.estado === 'Rechazada' && (
          <Text style={styles.rejectNote}>
            No fue posible esta vez. Revisa otros materiales disponibles.
          </Text>
        )}
      </View>
    );
  };

  const activeData = tab === 'recibidas' ? recibidas : enviadas;
  const emptyMsg   = tab === 'recibidas'
    ? 'Nadie ha solicitado tus materiales aún'
    : 'No has enviado ninguna solicitud';

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Notificaciones</Text>
      </View>

      {/* Tabs */}
      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'recibidas' && styles.tabActive]}
          onPress={() => setTab('recibidas')}
        >
          <Ionicons name="arrow-down-circle-outline" size={16} color={tab === 'recibidas' ? '#FFF' : C.textLight} />
          <Text style={[styles.tabTxt, tab === 'recibidas' && { color: '#FFF' }]}>
            Recibidas {recibidas.length > 0 ? `(${recibidas.length})` : ''}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'enviadas' && styles.tabActive]}
          onPress={() => setTab('enviadas')}
        >
          <Ionicons name="arrow-up-circle-outline" size={16} color={tab === 'enviadas' ? '#FFF' : C.textLight} />
          <Text style={[styles.tabTxt, tab === 'enviadas' && { color: '#FFF' }]}>
            Enviadas {enviadas.length > 0 ? `(${enviadas.length})` : ''}
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={C.primary} />
        </View>
      ) : (
        <FlatList
          data={activeData}
          keyExtractor={i => i.id}
          renderItem={({ item }) =>
            tab === 'recibidas'
              ? <RecibidaItem item={item} />
              : <EnviadaItem  item={item} />
          }
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[C.primary]} />
          }
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Ionicons name="notifications-off-outline" size={54} color="#D1D5DB" />
              <Text style={styles.emptyTxt}>{emptyMsg}</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root:   { flex: 1, backgroundColor: C.bg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    paddingHorizontal: 20, paddingVertical: 16,
    backgroundColor: C.card,
    shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 2 }, shadowRadius: 6, elevation: 2,
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: C.text },
  // Tabs
  tabRow: {
    flexDirection: 'row', marginHorizontal: 16, marginTop: 14, marginBottom: 10,
    backgroundColor: '#E5E7EB', borderRadius: 12, padding: 3,
  },
  tabBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 9, borderRadius: 10, gap: 5,
  },
  tabActive: {
    backgroundColor: C.primary,
    shadowColor: C.primary, shadowOpacity: 0.35, shadowOffset: { width: 0, height: 3 }, shadowRadius: 6, elevation: 4,
  },
  tabTxt: { fontSize: 13, fontWeight: '600', color: C.textLight },
  // List
  list: { paddingHorizontal: 16, paddingBottom: 30 },
  // Card
  card: {
    backgroundColor: C.card, borderRadius: 18, padding: 14, marginBottom: 12,
    shadowColor: '#000', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 3 }, shadowRadius: 8, elevation: 4,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  avatar: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: '#DCFCE7', alignItems: 'center', justifyContent: 'center',
  },
  cardName:     { fontSize: 15, fontWeight: '700', color: C.text },
  cardSub:      { fontSize: 12, color: C.textLight, marginTop: 1 },
  estadoBadge:  { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  estadoTxt:    { fontSize: 11, fontWeight: '700' },
  materialInfo: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  materialTxt:  { flex: 1, fontSize: 13, color: C.text, fontWeight: '600' },
  catPill:      {
    backgroundColor: '#F3F4F6', paddingHorizontal: 8, paddingVertical: 2,
    borderRadius: 10, fontSize: 11, color: C.textLight, fontWeight: '600',
  },
  actionRow:    { flexDirection: 'row', gap: 10 },
  btnAceptar:   {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: C.primary, borderRadius: 12, paddingVertical: 10,
    shadowColor: C.primary, shadowOpacity: 0.3, shadowOffset: { width: 0, height: 3 }, shadowRadius: 6, elevation: 4,
  },
  btnAceptarTxt: { color: '#FFF', fontWeight: '700', fontSize: 14 },
  btnRechazar:  {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    borderWidth: 2, borderColor: C.error, borderRadius: 12, paddingVertical: 10,
  },
  btnRechazarTxt: { color: C.error, fontWeight: '700', fontSize: 14 },
  pendingNote:  { fontSize: 12, color: '#92400E', backgroundColor: '#FEF3C7', borderRadius: 10, padding: 8 },
  acceptNote:   { fontSize: 12, color: '#15803D', backgroundColor: '#DCFCE7', borderRadius: 10, padding: 8 },
  rejectNote:   { fontSize: 12, color: '#DC2626', backgroundColor: '#FEE2E2', borderRadius: 10, padding: 8 },
  emptyWrap:    { alignItems: 'center', paddingTop: 60 },
  emptyTxt:     { fontSize: 16, fontWeight: '700', color: '#9CA3AF', marginTop: 12, textAlign: 'center' },
});

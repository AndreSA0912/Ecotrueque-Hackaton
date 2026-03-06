import React, { useState, useEffect } from 'react';
import {
  View, Text, Image, ScrollView, TouchableOpacity,
  StyleSheet, ActivityIndicator, Alert, Dimensions,
} from 'react-native';
import { Ionicons }    from '@expo/vector-icons';
import MapView, { Marker } from 'react-native-maps';

import { supabase } from '../lib/supabase';
import { useAuth }  from '../context/AuthContext';
import { CATEGORY_COLORS, timeAgo } from '../components/MaterialCard';

const { width } = Dimensions.get('window');

const C = {
  primary:    '#00C853',
  bg:         '#F0F4F8',
  card:       '#FFFFFF',
  text:       '#1A2332',
  textLight:  '#6B7280',
};

const ESTADO_CONFIG = {
  Disponible: { color: '#00C853', bg: '#DCFCE7', label: 'Disponible' },
  Reclamado:  { color: '#EF4444', bg: '#FEE2E2', label: 'Reclamado'  },
  Reservado:  { color: '#F59E0B', bg: '#FEF3C7', label: 'Reservado'  },
};

export default function DetalleScreen({ route, navigation }) {
  const { material } = route.params;
  const { user }     = useAuth();

  const [dueno,         setDueno]         = useState(null);
  const [yasolicitado,  setYaSolicitado]  = useState(false);
  const [loadingCheck,  setLoadingCheck]  = useState(true);
  const [loadingAction, setLoadingAction] = useState(false);

  const esMio = user?.id === material.usuario_id;
  const palette = CATEGORY_COLORS[material.categoria] ?? { bg: '#E5E7EB', text: '#374151' };
  const estadoConf = ESTADO_CONFIG[material.estado] ?? ESTADO_CONFIG.Disponible;

  // ─── Carga datos del dueño ────────────────────────────────────────────
  useEffect(() => {
    const fetchDueno = async () => {
      try {
        const { data } = await supabase
          .from('perfiles')
          .select('nombre, telefono')
          .eq('id', material.usuario_id)
          .single();
        setDueno(data);
      } catch (_) {}
    };

    const checkSolicitud = async () => {
      if (!user || esMio) { setLoadingCheck(false); return; }
      try {
        const { data } = await supabase
          .from('solicitudes_reclamo')
          .select('id, estado')
          .eq('material_id', material.id)
          .eq('solicitante_id', user.id)
          .maybeSingle();
        setYaSolicitado(!!data);
      } catch (_) {}
      finally { setLoadingCheck(false); }
    };

    fetchDueno();
    checkSolicitud();
  }, []);

  // ─── Solicitar material ───────────────────────────────────────────────
  const handleSolicitar = async () => {
    Alert.alert(
      '¿Solicitar este material?',
      `Enviarás una solicitud por "${material.titulo}" al publicador.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sí, solicitar', onPress: async () => {
            setLoadingAction(true);
            try {
              const { error } = await supabase.from('solicitudes_reclamo').insert({
                material_id:    material.id,
                solicitante_id: user.id,
              });
              if (error) throw error;
              setYaSolicitado(true);
              Alert.alert('✅ Solicitud enviada', 'El publicador recibirá tu solicitud y podrá aceptarla o rechazarla.');
            } catch (e) {
              Alert.alert('Error', e.message);
            } finally {
              setLoadingAction(false);
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false}>
      {/* Imagen principal */}
      {material.imagen_url ? (
        <Image source={{ uri: material.imagen_url }} style={styles.hero} />
      ) : (
        <View style={[styles.heroPlaceholder, { backgroundColor: palette.bg }]}>
          <Ionicons name="cube-outline" size={64} color={palette.text} />
        </View>
      )}

      {/* Badge estado */}
      <View style={[styles.estadoBadge, { backgroundColor: estadoConf.bg }]}>
        <View style={[styles.estadoDot, { backgroundColor: estadoConf.color }]} />
        <Text style={[styles.estadoTxt, { color: estadoConf.color }]}>{estadoConf.label}</Text>
      </View>

      <View style={styles.body}>
        {/* Título y categoría */}
        <View style={styles.titleRow}>
          <View style={[styles.catBadge, { backgroundColor: palette.bg }]}>
            <Text style={[styles.catBadgeTxt, { color: palette.text }]}>{material.categoria}</Text>
          </View>
          <Text style={styles.tiempo}>🕐 {timeAgo(material.fecha_publicacion)}</Text>
        </View>
        <Text style={styles.titulo}>{material.titulo}</Text>

        {material.descripcion ? (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Descripción</Text>
            <Text style={styles.descripcion}>{material.descripcion}</Text>
          </View>
        ) : null}

        {/* Publicador */}
        <View style={[styles.card, styles.duenoCard]}>
          <View style={styles.duenoIcon}>
            <Ionicons name="person" size={22} color={C.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardLabel}>Publicado por</Text>
            <Text style={styles.duenoNombre}>{dueno?.nombre ?? 'Usuario'}</Text>
            {dueno?.telefono ? (
              <View style={styles.phoneRow}>
                <Ionicons name="call-outline" size={13} color={C.textLight} />
                <Text style={styles.phoneTxt}>{dueno.telefono}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Mapa (si tiene coords) */}
        {material.ubicacion_lat && material.ubicacion_lng && (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>📍 Ubicación aproximada</Text>
            <View style={styles.mapWrap}>
              <MapView
                style={styles.map}
                scrollEnabled={false}
                zoomEnabled={false}
                initialRegion={{
                  latitude:       material.ubicacion_lat,
                  longitude:      material.ubicacion_lng,
                  latitudeDelta:  0.01,
                  longitudeDelta: 0.01,
                }}
              >
                <Marker
                  coordinate={{ latitude: material.ubicacion_lat, longitude: material.ubicacion_lng }}
                  title={material.titulo}
                />
              </MapView>
            </View>
          </View>
        )}

        {/* Botón de acción */}
        {!esMio && material.estado === 'Disponible' && (
          <View style={styles.actionArea}>
            {loadingCheck ? (
              <ActivityIndicator color={C.primary} />
            ) : yasolicitado ? (
              <View style={styles.btnSolicitado}>
                <Ionicons name="checkmark-circle" size={20} color={C.primary} />
                <Text style={styles.btnSolicitadoTxt}>Solicitud enviada</Text>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.btnSolicitar, loadingAction && { opacity: 0.7 }]}
                onPress={handleSolicitar}
                disabled={loadingAction}
              >
                {loadingAction
                  ? <ActivityIndicator color="#FFF" />
                  : <>
                      <Ionicons name="hand-left-outline" size={20} color="#FFF" />
                      <Text style={styles.btnSolicitarTxt}>Solicitar este material</Text>
                    </>
                }
              </TouchableOpacity>
            )}
          </View>
        )}

        {esMio && (
          <View style={styles.propioWrap}>
            <Ionicons name="star" size={16} color="#F59E0B" />
            <Text style={styles.propioTxt}>Este es tu material publicado</Text>
          </View>
        )}

        {material.estado === 'Reclamado' && !esMio && (
          <View style={styles.reclamadoWrap}>
            <Ionicons name="close-circle" size={16} color="#EF4444" />
            <Text style={styles.reclamadoTxt}>Este material ya fue reclamado</Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root:     { flex: 1, backgroundColor: C.bg },
  hero:     { width, height: 260, resizeMode: 'cover' },
  heroPlaceholder: {
    width, height: 220,
    alignItems: 'center', justifyContent: 'center',
  },
  estadoBadge: {
    position: 'absolute', top: 200, right: 16,
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 20,
    shadowColor: '#000', shadowOpacity: 0.1, shadowOffset: { width: 0, height: 2 }, shadowRadius: 6, elevation: 4,
  },
  estadoDot: { width: 8, height: 8, borderRadius: 4 },
  estadoTxt: { fontSize: 13, fontWeight: '700' },
  body:     { padding: 16, paddingBottom: 40 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  catBadge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 },
  catBadgeTxt: { fontSize: 12, fontWeight: '700' },
  tiempo:   { fontSize: 12, color: C.textLight },
  titulo:   { fontSize: 24, fontWeight: '800', color: C.text, lineHeight: 30, marginBottom: 14 },
  card:     {
    backgroundColor: C.card, borderRadius: 16, padding: 14, marginBottom: 12,
    shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 3 }, shadowRadius: 8, elevation: 3,
  },
  cardLabel:    { fontSize: 11, fontWeight: '700', color: C.textLight, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  descripcion:  { fontSize: 15, color: C.text, lineHeight: 22 },
  duenoCard:    { flexDirection: 'row', alignItems: 'center', gap: 12 },
  duenoIcon:    {
    width: 46, height: 46, borderRadius: 23,
    backgroundColor: '#DCFCE7', alignItems: 'center', justifyContent: 'center',
  },
  duenoNombre:  { fontSize: 16, fontWeight: '700', color: C.text },
  phoneRow:     { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  phoneTxt:     { fontSize: 12, color: C.textLight },
  mapWrap:      { borderRadius: 12, overflow: 'hidden', marginTop: 8, height: 160 },
  map:          { flex: 1 },
  actionArea:   { marginTop: 6, marginBottom: 12 },
  btnSolicitar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: C.primary, borderRadius: 16, height: 56,
    shadowColor: C.primary, shadowOpacity: 0.4, shadowOffset: { width: 0, height: 6 }, shadowRadius: 14, elevation: 8,
  },
  btnSolicitarTxt: { color: '#FFF', fontSize: 17, fontWeight: '700' },
  btnSolicitado: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    borderWidth: 2, borderColor: C.primary, borderRadius: 16, height: 56,
  },
  btnSolicitadoTxt: { color: C.primary, fontSize: 17, fontWeight: '700' },
  propioWrap: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#FEF3C7', borderRadius: 14, paddingVertical: 12, marginTop: 6,
  },
  propioTxt:   { color: '#92400E', fontWeight: '600', fontSize: 14 },
  reclamadoWrap: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#FEE2E2', borderRadius: 14, paddingVertical: 12, marginTop: 6,
  },
  reclamadoTxt: { color: '#EF4444', fontWeight: '600', fontSize: 14 },
});

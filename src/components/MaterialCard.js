import React from 'react';
import {
  View, Text, Image, TouchableOpacity, StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// ─── Paleta de colores por categoría ─────────────────────────────────
export const CATEGORY_COLORS = {
  Madera:       { bg: '#FEF3C7', text: '#92400E', icon: 'leaf'             },
  Cartón:       { bg: '#FDE8D8', text: '#9A3412', icon: 'cube-outline'     },
  Plástico:     { bg: '#DBEAFE', text: '#1E40AF', icon: 'water-outline'    },
  Metal:        { bg: '#F3F4F6', text: '#374151', icon: 'construct-outline' },
  Vidrio:       { bg: '#D1FAE5', text: '#065F46', icon: 'flask-outline'    },
  Electrónico:  { bg: '#EDE9FE', text: '#5B21B6', icon: 'hardware-chip-outline' },
  Textil:       { bg: '#FCE7F3', text: '#9D174D', icon: 'shirt-outline'    },
  Orgánico:     { bg: '#FEF9C3', text: '#713F12', icon: 'nutrition-outline'},
};

const DEFAULT_COLOR = { bg: '#E5E7EB', text: '#374151', icon: 'grid-outline' };

// ─── Formatea la fecha relativa ───────────────────────────────────────
export const timeAgo = (dateStr) => {
  const diff = Math.floor((Date.now() - new Date(dateStr)) / 1000);
  if (diff < 60)          return 'Ahora';
  if (diff < 3600)        return `${Math.floor(diff / 60)}m`;
  if (diff < 86400)       return `${Math.floor(diff / 3600)}h`;
  return `${Math.floor(diff / 86400)}d`;
};

// ─── MaterialCard ─────────────────────────────────────────────────────
export default function MaterialCard({ item, onPress }) {
  const palette  = CATEGORY_COLORS[item.categoria] ?? DEFAULT_COLOR;
  const ago      = timeAgo(item.fecha_publicacion);

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.88} style={styles.card}>
      {/* Imagen */}
      <View style={styles.imageWrap}>
        {item.imagen_url ? (
          <Image source={{ uri: item.imagen_url }} style={styles.image} />
        ) : (
          <View style={[styles.imagePlaceholder, { backgroundColor: palette.bg }]}>
            <Ionicons name={palette.icon} size={36} color={palette.text} />
          </View>
        )}
        {/* Badge categoría */}
        <View style={[styles.badge, { backgroundColor: palette.bg }]}>
          <Text style={[styles.badgeTxt, { color: palette.text }]}>{item.categoria}</Text>
        </View>
      </View>

      {/* Contenido */}
      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={2}>{item.titulo}</Text>
        {item.descripcion ? (
          <Text style={styles.desc} numberOfLines={1}>{item.descripcion}</Text>
        ) : null}

        <View style={styles.footer}>
          <View style={styles.footerLeft}>
            <Ionicons name="location-outline" size={12} color="#6B7280" />
            <Text style={styles.footerTxt}>
              {item.ubicacion_lat ? 'Con ubicación' : 'Sin ubicación'}
            </Text>
          </View>
          <View style={styles.timeWrap}>
            <Ionicons name="time-outline" size={12} color="#9CA3AF" />
            <Text style={styles.timeTxt}>{ago}</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    marginBottom: 14,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 5,
    flexDirection: 'row',
    height: 110,
  },
  imageWrap:        { width: 110, position: 'relative' },
  image:            { width: 110, height: '100%', resizeMode: 'cover' },
  imagePlaceholder: {
    width: 110, height: '100%',
    alignItems: 'center', justifyContent: 'center',
  },
  badge: {
    position: 'absolute', bottom: 6, left: 6,
    paddingHorizontal: 7, paddingVertical: 2,
    borderRadius: 8,
  },
  badgeTxt: { fontSize: 10, fontWeight: '700' },
  content:  { flex: 1, padding: 12, justifyContent: 'space-between' },
  title:    { fontSize: 15, fontWeight: '700', color: '#1A2332', lineHeight: 20 },
  desc:     { fontSize: 12, color: '#6B7280', marginTop: 2 },
  footer:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  footerLeft: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  footerTxt:  { fontSize: 11, color: '#6B7280' },
  timeWrap:   { flexDirection: 'row', alignItems: 'center', gap: 3 },
  timeTxt:    { fontSize: 11, color: '#9CA3AF' },
});

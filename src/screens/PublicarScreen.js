import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator,
  Alert, Image,
} from 'react-native';
import { SafeAreaView }  from 'react-native-safe-area-context';
import { Ionicons }      from '@expo/vector-icons';
import * as ImagePicker  from 'expo-image-picker';
import * as Location     from 'expo-location';
import { decode }        from 'base64-arraybuffer';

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
};

const CATEGORIAS = ['Madera', 'Cartón', 'Plástico', 'Metal', 'Vidrio', 'Electrónico', 'Textil', 'Orgánico'];

export default function PublicarScreen({ navigation }) {
  const { user } = useAuth();

  const [titulo,      setTitulo]      = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [categoria,   setCategoria]   = useState('');
  const [imageUri,    setImageUri]    = useState(null);
  const [imageBase64, setImageBase64] = useState(null);
  const [coords,      setCoords]      = useState(null);
  const [loading,     setLoading]     = useState(false);
  const [loadingGeo,  setLoadingGeo]  = useState(false);
  const [errors,      setErrors]      = useState({});

  // ─── Seleccionar imagen ─────────────────────────────────────────
  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permiso requerido', 'Necesitamos acceso a tu galería.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.7,
        base64: true,
      });
      if (!result.canceled && result.assets?.length > 0) {
        setImageUri(result.assets[0].uri);
        setImageBase64(result.assets[0].base64);
      }
    } catch (e) {
      Alert.alert('Error', 'No se pudo seleccionar la imagen: ' + e.message);
    }
  };

  // ─── Tomar foto con cámara ──────────────────────────────────────
  const takePhoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permiso requerido', 'Necesitamos acceso a tu cámara.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.7,
        base64: true,
      });
      if (!result.canceled && result.assets?.length > 0) {
        setImageUri(result.assets[0].uri);
        setImageBase64(result.assets[0].base64);
      }
    } catch (e) {
      Alert.alert('Error', 'No se pudo tomar la foto: ' + e.message);
    }
  };

  // ─── Capturar ubicación actual ──────────────────────────────────
  const captureLocation = async () => {
    try {
      setLoadingGeo(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permiso requerido', 'Necesitamos acceso a tu ubicación.');
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setCoords({ lat: loc.coords.latitude, lng: loc.coords.longitude });
      Alert.alert('✅ Ubicación capturada', `Lat: ${loc.coords.latitude.toFixed(5)}, Lng: ${loc.coords.longitude.toFixed(5)}`);
    } catch (e) {
      Alert.alert('Error', 'No se pudo obtener la ubicación: ' + e.message);
    } finally {
      setLoadingGeo(false);
    }
  };

  // ─── Validación ─────────────────────────────────────────────────
  const validate = () => {
    const e = {};
    if (!titulo.trim())   e.titulo    = 'El título es requerido';
    if (!categoria)       e.categoria = 'Selecciona una categoría';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  // ─── Subir imagen a Supabase Storage ───────────────────────────
  const uploadImage = async () => {
    if (!imageBase64) return null;
    try {
      const fileName = `${user.id}_${Date.now()}.jpg`;
      const { data, error } = await supabase.storage
        .from('materiales')
        .upload(fileName, decode(imageBase64), {
          contentType: 'image/jpeg',
          upsert: false,
        });
      if (error) throw error;
      const { data: urlData } = supabase.storage.from('materiales').getPublicUrl(data.path);
      return urlData.publicUrl;
    } catch (e) {
      throw new Error('Error al subir imagen: ' + e.message);
    }
  };

  // ─── Guardar publicación ────────────────────────────────────────
  const handlePublicar = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      let imagen_url = null;
      if (imageBase64) {
        imagen_url = await uploadImage();
      }

      const { error } = await supabase.from('materiales_disponibles').insert({
        usuario_id:       user.id,
        titulo:           titulo.trim(),
        descripcion:      descripcion.trim() || null,
        categoria,
        imagen_url,
        ubicacion_lat:    coords?.lat ?? null,
        ubicacion_lng:    coords?.lng ?? null,
      });

      if (error) throw error;

      Alert.alert('✅ ¡Publicado!', 'Tu material ya está visible en el feed.', [
        { text: 'Ver Feed', onPress: () => navigation.navigate('Inicio') },
      ]);

      // Limpiar formulario
      setTitulo('');
      setDescripcion('');
      setCategoria('');
      setImageUri(null);
      setImageBase64(null);
      setCoords(null);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Publicar material</Text>
            <Text style={styles.headerSub}>Agrega un residuo al circuito</Text>
          </View>

          {/* Imagen */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>📷 Fotografía</Text>
            {imageUri ? (
              <View style={styles.imagePreviewWrap}>
                <Image source={{ uri: imageUri }} style={styles.imagePreview} />
                <TouchableOpacity style={styles.removeImage} onPress={() => { setImageUri(null); setImageBase64(null); }}>
                  <Ionicons name="close-circle" size={28} color="#EF4444" />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.imageRow}>
                <TouchableOpacity style={styles.imageBtn} onPress={takePhoto}>
                  <Ionicons name="camera-outline" size={26} color={C.primary} />
                  <Text style={styles.imageBtnTxt}>Cámara</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.imageBtn} onPress={pickImage}>
                  <Ionicons name="images-outline" size={26} color={C.primary} />
                  <Text style={styles.imageBtnTxt}>Galería</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Título */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>📝 Información</Text>
            <Text style={styles.label}>Título <Text style={{ color: C.error }}>*</Text></Text>
            <View style={[styles.inputWrap, errors.titulo && styles.inputError]}>
              <Ionicons name="pricetag-outline" size={17} color={C.textLight} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="Ej: Tablas de madera para reutilizar"
                placeholderTextColor={C.textLight}
                value={titulo}
                onChangeText={setTitulo}
                maxLength={100}
              />
            </View>
            {errors.titulo && <Text style={styles.errorTxt}>{errors.titulo}</Text>}

            {/* Descripción */}
            <Text style={styles.label}>Descripción</Text>
            <View style={[styles.inputWrap, { height: 90, alignItems: 'flex-start', paddingTop: 12 }]}>
              <Ionicons name="document-text-outline" size={17} color={C.textLight} style={[styles.inputIcon, { marginTop: 2 }]} />
              <TextInput
                style={[styles.input, { height: 70 }]}
                placeholder="Cantidad, estado, dimensiones..."
                placeholderTextColor={C.textLight}
                value={descripcion}
                onChangeText={setDescripcion}
                multiline
                maxLength={300}
              />
            </View>
          </View>

          {/* Categoría */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>🏷️ Categoría <Text style={{ color: C.error }}>*</Text></Text>
            <View style={styles.catGrid}>
              {CATEGORIAS.map(cat => (
                <TouchableOpacity
                  key={cat}
                  style={[styles.catChip, categoria === cat && styles.catChipActive]}
                  onPress={() => setCategoria(cat)}
                >
                  <Text style={[styles.catTxt, categoria === cat && styles.catTxtActive]}>{cat}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {errors.categoria && <Text style={styles.errorTxt}>{errors.categoria}</Text>}
          </View>

          {/* Ubicación */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>📍 Ubicación</Text>
            <TouchableOpacity
              style={[styles.locationBtn, coords && styles.locationBtnActive]}
              onPress={captureLocation}
              disabled={loadingGeo}
            >
              {loadingGeo
                ? <ActivityIndicator color={coords ? '#FFF' : C.primary} />
                : <Ionicons name={coords ? 'location' : 'location-outline'} size={20} color={coords ? '#FFF' : C.primary} />
              }
              <Text style={[styles.locationTxt, coords && { color: '#FFF' }]}>
                {coords
                  ? `Capturado · ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`
                  : 'Capturar mi ubicación actual'
                }
              </Text>
            </TouchableOpacity>
          </View>

          {/* Botón publicar */}
          <TouchableOpacity
            style={[styles.btnPublish, loading && { opacity: 0.7 }]}
            onPress={handlePublicar}
            disabled={loading}
          >
            {loading
              ? <ActivityIndicator color="#FFF" />
              : <>
                  <Ionicons name="cloud-upload-outline" size={20} color="#FFF" />
                  <Text style={styles.btnPublishTxt}>Publicar material</Text>
                </>
            }
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root:   { flex: 1, backgroundColor: C.bg },
  scroll: { paddingBottom: 40 },
  header: {
    paddingHorizontal: 20, paddingTop: 18, paddingBottom: 14,
    backgroundColor: C.card,
    shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 2 }, shadowRadius: 6, elevation: 2,
    marginBottom: 4,
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: C.text },
  headerSub:   { fontSize: 13, color: C.textLight, marginTop: 2 },
  section:     {
    backgroundColor: C.card, marginHorizontal: 16, marginTop: 12,
    borderRadius: 18, padding: 16,
    shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 2 }, shadowRadius: 8, elevation: 3,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: C.text, marginBottom: 12 },
  label:        { fontSize: 13, fontWeight: '600', color: C.text, marginBottom: 6, marginTop: 8 },
  inputWrap:    {
    flexDirection: 'row', alignItems: 'center', backgroundColor: C.bg,
    borderRadius: 12, borderWidth: 1.5, borderColor: C.border, paddingHorizontal: 12,
  },
  inputError:   { borderColor: C.error },
  inputIcon:    { marginRight: 8 },
  input:        { flex: 1, height: 48, fontSize: 14, color: C.text },
  errorTxt:     { color: C.error, fontSize: 12, marginTop: 4 },
  // Imagen
  imageRow:     { flexDirection: 'row', gap: 12 },
  imageBtn:     {
    flex: 1, height: 90, borderRadius: 14, backgroundColor: C.bg,
    borderWidth: 2, borderColor: C.primary, borderStyle: 'dashed',
    alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  imageBtnTxt:  { color: C.primary, fontWeight: '600', fontSize: 13 },
  imagePreviewWrap: { position: 'relative' },
  imagePreview: { width: '100%', height: 180, borderRadius: 14, resizeMode: 'cover' },
  removeImage:  { position: 'absolute', top: 8, right: 8 },
  // Categorías
  catGrid:      { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip:      {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    backgroundColor: C.bg, borderWidth: 1.5, borderColor: C.border,
  },
  catChipActive:{ backgroundColor: C.primary, borderColor: C.primary },
  catTxt:       { fontSize: 13, fontWeight: '600', color: C.textLight },
  catTxtActive: { color: '#FFF' },
  // Ubicación
  locationBtn:  {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    borderWidth: 2, borderColor: C.primary, borderRadius: 14,
    paddingHorizontal: 16, paddingVertical: 14,
  },
  locationBtnActive: { backgroundColor: C.primary },
  locationTxt:  { fontSize: 14, fontWeight: '600', color: C.primary, flex: 1 },
  // Botón publicar
  btnPublish:   {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    marginHorizontal: 16, marginTop: 20,
    backgroundColor: C.primary, borderRadius: 16, height: 56,
    shadowColor: C.primary, shadowOpacity: 0.4, shadowOffset: { width: 0, height: 6 }, shadowRadius: 14, elevation: 8,
  },
  btnPublishTxt: { color: '#FFF', fontSize: 17, fontWeight: '700' },
});

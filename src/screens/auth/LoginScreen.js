import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
  ScrollView, ActivityIndicator, Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth }  from '../../context/AuthContext';

const C = {
  primary:    '#00C853',
  primaryDark:'#00A040',
  bg:         '#F0F4F8',
  card:       '#FFFFFF',
  text:       '#1A2332',
  textLight:  '#6B7280',
  border:     '#E5E7EB',
  error:      '#EF4444',
};

export default function LoginScreen({ navigation }) {
  const { signIn } = useAuth();

  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [showPw,   setShowPw]   = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [errors,   setErrors]   = useState({});

  const validate = () => {
    const e = {};
    if (!email.trim())         e.email    = 'El correo es requerido';
    else if (!/\S+@\S+\.\S+/.test(email)) e.email = 'Correo inválido';
    if (!password)             e.password = 'La contraseña es requerida';
    else if (password.length < 6) e.password = 'Mínimo 6 caracteres';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleLogin = async () => {
    if (!validate()) return;
    setLoading(true);
    await signIn(email.trim(), password);
    setLoading(false);
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoCircle}>
            <Ionicons name="leaf" size={44} color="#FFFFFF" />
          </View>
          <Text style={styles.appName}>Ecotrueque</Text>
          <Text style={styles.tagline}>Trueque circular para tu ciudad</Text>
        </View>

        {/* Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Iniciar Sesión</Text>

          {/* Email */}
          <Text style={styles.label}>Correo electrónico</Text>
          <View style={[styles.inputWrap, errors.email && styles.inputError]}>
            <Ionicons name="mail-outline" size={18} color={C.textLight} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="tu@correo.com"
              placeholderTextColor={C.textLight}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>
          {errors.email && <Text style={styles.errorTxt}>{errors.email}</Text>}

          {/* Password */}
          <Text style={styles.label}>Contraseña</Text>
          <View style={[styles.inputWrap, errors.password && styles.inputError]}>
            <Ionicons name="lock-closed-outline" size={18} color={C.textLight} style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="••••••••"
              placeholderTextColor={C.textLight}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPw}
            />
            <TouchableOpacity onPress={() => setShowPw(!showPw)} style={styles.eyeBtn}>
              <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={18} color={C.textLight} />
            </TouchableOpacity>
          </View>
          {errors.password && <Text style={styles.errorTxt}>{errors.password}</Text>}

          {/* Botón Login */}
          <TouchableOpacity
            style={[styles.btnPrimary, loading && { opacity: 0.7 }]}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading
              ? <ActivityIndicator color="#FFF" />
              : <Text style={styles.btnPrimaryTxt}>Entrar</Text>
            }
          </TouchableOpacity>

          {/* Divider */}
          <View style={styles.divider}>
            <View style={styles.divLine} />
            <Text style={styles.divTxt}>¿No tienes cuenta?</Text>
            <View style={styles.divLine} />
          </View>

          {/* Ir a Registro */}
          <TouchableOpacity
            style={styles.btnSecondary}
            onPress={() => navigation.navigate('Register')}
          >
            <Text style={styles.btnSecondaryTxt}>Crear cuenta gratis</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.footer}>♻️  Ecotrueque · Smart City Hackathon 2026</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root:        { flex: 1, backgroundColor: C.bg },
  scroll:      { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 40 },
  header:      { alignItems: 'center', paddingTop: 70, marginBottom: 32 },
  logoCircle:  {
    width: 90, height: 90, borderRadius: 45,
    backgroundColor: C.primary,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: C.primary, shadowOpacity: 0.45,
    shadowOffset: { width: 0, height: 8 }, shadowRadius: 16,
    elevation: 10,
  },
  appName:     { fontSize: 34, fontWeight: '800', color: C.text, marginTop: 16, letterSpacing: -0.5 },
  tagline:     { fontSize: 14, color: C.textLight, marginTop: 4 },
  card:        {
    backgroundColor: C.card, borderRadius: 20,
    padding: 24,
    shadowColor: '#000', shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 4 }, shadowRadius: 16,
    elevation: 6,
  },
  cardTitle:   { fontSize: 22, fontWeight: '700', color: C.text, marginBottom: 20 },
  label:       { fontSize: 13, fontWeight: '600', color: C.text, marginBottom: 6, marginTop: 14 },
  inputWrap:   {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.bg, borderRadius: 12,
    borderWidth: 1.5, borderColor: C.border,
    paddingHorizontal: 12,
  },
  inputError:  { borderColor: C.error },
  inputIcon:   { marginRight: 8 },
  input:       { flex: 1, height: 48, fontSize: 15, color: C.text },
  eyeBtn:      { padding: 6 },
  errorTxt:    { color: C.error, fontSize: 12, marginTop: 4 },
  btnPrimary:  {
    backgroundColor: C.primary, borderRadius: 14,
    height: 52, alignItems: 'center', justifyContent: 'center',
    marginTop: 24,
    shadowColor: C.primary, shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 6 }, shadowRadius: 12,
    elevation: 8,
  },
  btnPrimaryTxt: { color: '#FFF', fontSize: 17, fontWeight: '700' },
  divider:     { flexDirection: 'row', alignItems: 'center', marginVertical: 20 },
  divLine:     { flex: 1, height: 1, backgroundColor: C.border },
  divTxt:      { marginHorizontal: 12, fontSize: 13, color: C.textLight },
  btnSecondary:{
    borderWidth: 2, borderColor: C.primary, borderRadius: 14,
    height: 52, alignItems: 'center', justifyContent: 'center',
  },
  btnSecondaryTxt: { color: C.primary, fontSize: 16, fontWeight: '700' },
  footer:      { textAlign: 'center', color: C.textLight, fontSize: 12, marginTop: 30 },
});

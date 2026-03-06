import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
  ScrollView, ActivityIndicator,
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

export default function RegisterScreen({ navigation }) {
  const { signUp } = useAuth();

  const [nombre,   setNombre]   = useState('');
  const [telefono, setTelefono] = useState('');
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [confirm,  setConfirm]  = useState('');
  const [showPw,   setShowPw]   = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [errors,   setErrors]   = useState({});

  const validate = () => {
    const e = {};
    if (!nombre.trim())    e.nombre   = 'El nombre es requerido';
    if (telefono && telefono.replace(/\D/g, '').length !== 10)
      e.telefono = 'El teléfono debe tener exactamente 10 dígitos';
    if (!email.trim())     e.email    = 'El correo es requerido';
    else if (!/\S+@\S+\.\S+/.test(email)) e.email = 'Correo inválido';
    if (!password)         e.password = 'La contraseña es requerida';
    else if (password.length < 6) e.password = 'Mínimo 6 caracteres';
    if (password !== confirm) e.confirm = 'Las contraseñas no coinciden';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleRegister = async () => {
    if (!validate()) return;
    setLoading(true);
    const result = await signUp(email.trim(), password, nombre.trim(), telefono.trim());
    setLoading(false);
    // Si success: true, el AuthContext ya inició sesión y el navigator redirige solo.
    // Si needsConfirmation: el Alert ya fue mostrado en el contexto.
    if (!result.success && !result.needsConfirmation) {
      // El Alert de error ya fue mostrado en signUp
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color={C.primary} />
          </TouchableOpacity>
          <View style={styles.logoCircle}>
            <Ionicons name="leaf" size={38} color="#FFF" />
          </View>
          <Text style={styles.appName}>Crear cuenta</Text>
          <Text style={styles.tagline}>Únete al movimiento circular</Text>
        </View>

        {/* Card */}
        <View style={styles.card}>
          {/* Nombre */}
          <Text style={styles.label}>Nombre completo</Text>
          <View style={[styles.inputWrap, errors.nombre && styles.inputError]}>
            <Ionicons name="person-outline" size={18} color={C.textLight} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Juan Pérez"
              placeholderTextColor={C.textLight}
              value={nombre}
              onChangeText={setNombre}
              autoCapitalize="words"
            />
          </View>
          {errors.nombre ? <Text style={styles.errorTxt}>{errors.nombre}</Text> : null}

          {/* Teléfono */}
          <Text style={styles.label}>Teléfono (opcional)</Text>
          <View style={[styles.inputWrap, errors.telefono && styles.inputError]}>
            <Ionicons name="call-outline" size={18} color={C.textLight} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="6620000000"
              placeholderTextColor={C.textLight}
              value={telefono}
              onChangeText={(txt) => setTelefono(txt.replace(/\D/g, '').slice(0, 10))}
              keyboardType="phone-pad"
              autoCapitalize="none"
              maxLength={10}
            />
            <Text style={[
              styles.counterTxt,
              telefono.length === 10 && { color: C.primary },
            ]}>{telefono.length}/10</Text>
          </View>
          {errors.telefono ? <Text style={styles.errorTxt}>{errors.telefono}</Text> : null}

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
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>
          {errors.email ? <Text style={styles.errorTxt}>{errors.email}</Text> : null}

          {/* Contraseña */}
          <Text style={styles.label}>Contraseña</Text>
          <View style={[styles.inputWrap, errors.password && styles.inputError]}>
            <Ionicons name="lock-closed-outline" size={18} color={C.textLight} style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Mínimo 6 caracteres"
              placeholderTextColor={C.textLight}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPw}
              autoCapitalize="none"
            />
            <TouchableOpacity onPress={() => setShowPw(!showPw)} style={styles.eyeBtn}>
              <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={18} color={C.textLight} />
            </TouchableOpacity>
          </View>
          {errors.password ? <Text style={styles.errorTxt}>{errors.password}</Text> : null}

          {/* Confirmar contraseña */}
          <Text style={styles.label}>Confirmar contraseña</Text>
          <View style={[styles.inputWrap, errors.confirm && styles.inputError]}>
            <Ionicons name="shield-checkmark-outline" size={18} color={C.textLight} style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Repite tu contraseña"
              placeholderTextColor={C.textLight}
              value={confirm}
              onChangeText={setConfirm}
              secureTextEntry={!showPw}
              autoCapitalize="none"
            />
          </View>
          {errors.confirm ? <Text style={styles.errorTxt}>{errors.confirm}</Text> : null}

          {/* Botón */}
          <TouchableOpacity
            style={[styles.btnPrimary, loading && { opacity: 0.7 }]}
            onPress={handleRegister}
            disabled={loading}
          >
            {loading
              ? <ActivityIndicator color="#FFF" />
              : <Text style={styles.btnPrimaryTxt}>Registrarme</Text>
            }
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.linkBtn}
            onPress={() => navigation.navigate('Login')}
          >
            <Text style={styles.linkTxt}>¿Ya tienes cuenta? <Text style={{ color: C.primary }}>Inicia sesión</Text></Text>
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
  header:      { alignItems: 'center', paddingTop: 60, marginBottom: 28 },
  backBtn:     {
    position: 'absolute', left: 0, top: 68,
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: C.card, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.08, shadowOffset: { width: 0, height: 2 }, shadowRadius: 6, elevation: 4,
  },
  logoCircle:  {
    width: 76, height: 76, borderRadius: 38,
    backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center',
    shadowColor: C.primary, shadowOpacity: 0.4, shadowOffset: { width: 0, height: 6 }, shadowRadius: 14, elevation: 10,
  },
  appName:     { fontSize: 26, fontWeight: '800', color: C.text, marginTop: 14, letterSpacing: -0.5 },
  tagline:     { fontSize: 14, color: C.textLight, marginTop: 4 },
  card:        {
    backgroundColor: C.card, borderRadius: 20, padding: 24,
    shadowColor: '#000', shadowOpacity: 0.08, shadowOffset: { width: 0, height: 4 }, shadowRadius: 16, elevation: 6,
  },
  label:       { fontSize: 13, fontWeight: '600', color: C.text, marginBottom: 6, marginTop: 14 },
  inputWrap:   {
    flexDirection: 'row', alignItems: 'center', backgroundColor: C.bg,
    borderRadius: 12, borderWidth: 1.5, borderColor: C.border, paddingHorizontal: 12,
  },
  inputError:  { borderColor: C.error },
  inputIcon:   { marginRight: 8 },
  input:       { flex: 1, height: 48, fontSize: 15, color: C.text },
  eyeBtn:      { padding: 6 },
  errorTxt:    { color: C.error, fontSize: 12, marginTop: 4 },
  counterTxt:  { fontSize: 11, color: C.textLight, marginLeft: 4 },
  btnPrimary:  {
    backgroundColor: C.primary, borderRadius: 14, height: 52,
    alignItems: 'center', justifyContent: 'center', marginTop: 24,
    shadowColor: C.primary, shadowOpacity: 0.4, shadowOffset: { width: 0, height: 6 }, shadowRadius: 12, elevation: 8,
  },
  btnPrimaryTxt: { color: '#FFF', fontSize: 17, fontWeight: '700' },
  linkBtn:     { alignItems: 'center', marginTop: 16 },
  linkTxt:     { fontSize: 14, color: C.textLight },
  footer:      { textAlign: 'center', color: C.textLight, fontSize: 12, marginTop: 30 },
});

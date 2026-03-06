import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { supabase } from '../lib/supabase';

const AuthContext = createContext({});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser]           = useState(null);
  const [perfil, setPerfil]       = useState(null);
  const [loading, setLoading]     = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const realtimeChannel = useRef(null);

  // ─── Carga el perfil extendido del usuario ───
  const fetchPerfil = async (userId) => {
    try {
      const { data, error } = await supabase
        .from('perfiles')
        .select('*')
        .eq('id', userId)
        .single();
      if (error) throw error;
      setPerfil(data);
    } catch (e) {
      console.warn('fetchPerfil:', e.message);
    }
  };

  // ─── Cuenta solicitudes pendientes recibidas ───
  const fetchPendingCount = async (userId) => {
    try {
      // IDs de mis materiales
      const { data: mats } = await supabase
        .from('materiales_disponibles')
        .select('id')
        .eq('usuario_id', userId);

      if (!mats || mats.length === 0) { setPendingCount(0); return; }

      const { count } = await supabase
        .from('solicitudes_reclamo')
        .select('id', { count: 'exact', head: true })
        .in('material_id', mats.map(m => m.id))
        .eq('estado', 'Pendiente');

      setPendingCount(count ?? 0);
    } catch (_) {}
  };

  // ─── Suscripción realtime para el badge de notificaciones ───
  const subscribeRealtime = (userId) => {
    // Cancela canal previo si existe
    if (realtimeChannel.current) {
      supabase.removeChannel(realtimeChannel.current);
    }

    realtimeChannel.current = supabase
      .channel(`notif-badge-${userId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table:  'solicitudes_reclamo',
      }, () => fetchPendingCount(userId))
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table:  'solicitudes_reclamo',
      }, () => fetchPendingCount(userId))
      .subscribe();
  };

  // ─── Escucha cambios de sesión ───
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchPerfil(session.user.id);
        fetchPendingCount(session.user.id);
        subscribeRealtime(session.user.id);
      }
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchPerfil(session.user.id);
        fetchPendingCount(session.user.id);
        subscribeRealtime(session.user.id);
      } else {
        setPerfil(null);
        setPendingCount(0);
        if (realtimeChannel.current) {
          supabase.removeChannel(realtimeChannel.current);
          realtimeChannel.current = null;
        }
      }
    });

    return () => {
      listener.subscription.unsubscribe();
      if (realtimeChannel.current) supabase.removeChannel(realtimeChannel.current);
    };
  }, []);

  // ─── Registro ───
  const signUp = async (email, password, nombre, telefono) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { nombre } },
      });
      if (error) throw error;

      // Actualiza el perfil con teléfono si el trigger ya lo creó
      if (data.user) {
        await supabase
          .from('perfiles')
          .upsert({ id: data.user.id, nombre, telefono: telefono || null });
      }

      // Auto-login inmediato (funciona si email confirmation está desactivado)
      const { error: loginError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (loginError) {
        // Si Supabase exige confirmar email, avisamos al usuario con mensaje claro
        if (loginError.message.toLowerCase().includes('email not confirmed') ||
            loginError.message.toLowerCase().includes('not confirmed')) {
          Alert.alert(
            '✉️ Confirma tu correo',
            'Te enviamos un link de verificación a ' + email + '.\n\nSi estás en modo demo, ve a Supabase → Authentication → Providers → Email y desactiva "Confirm email".',
          );
          return { success: false, needsConfirmation: true };
        }
        throw loginError;
      }

      return { success: true };
    } catch (e) {
      Alert.alert('Error al registrarse', e.message);
      return { success: false };
    }
  };

  // ─── Login ───
  const signIn = async (email, password) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        if (error.message.toLowerCase().includes('email not confirmed') ||
            error.message.toLowerCase().includes('not confirmed')) {
          Alert.alert(
            '✉️ Correo no confirmado',
            'Para el demo: ve a tu proyecto Supabase → Authentication → Providers → Email → desactiva "Confirm email" y guarda.\n\nO revisa tu bandeja de entrada y confirma el correo.',
          );
          return { success: false };
        }
        if (error.message.toLowerCase().includes('invalid login credentials') ||
            error.message.toLowerCase().includes('invalid credentials')) {
          Alert.alert('Credenciales incorrectas', 'El correo o la contraseña no son válidos.');
          return { success: false };
        }
        throw error;
      }
      return { success: true };
    } catch (e) {
      Alert.alert('Error al iniciar sesión', e.message);
      return { success: false };
    }
  };

  // ─── Logout ───
  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (e) {
      Alert.alert('Error', e.message);
    }
  };

  return (
    <AuthContext.Provider value={{ user, perfil, loading, pendingCount, setPendingCount, fetchPendingCount, signUp, signIn, signOut, fetchPerfil }}>
      {children}
    </AuthContext.Provider>
  );
};

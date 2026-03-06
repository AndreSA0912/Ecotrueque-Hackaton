import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { NavigationContainer }                from '@react-navigation/native';
import { createNativeStackNavigator }         from '@react-navigation/native-stack';
import { createBottomTabNavigator }           from '@react-navigation/bottom-tabs';
import { Ionicons }                           from '@expo/vector-icons';

import { useAuth }              from '../context/AuthContext';
import LoginScreen              from '../screens/auth/LoginScreen';
import RegisterScreen           from '../screens/auth/RegisterScreen';
import HomeScreen               from '../screens/HomeScreen';
import PublicarScreen           from '../screens/PublicarScreen';
import NotificacionesScreen     from '../screens/NotificacionesScreen';
import PerfilScreen             from '../screens/PerfilScreen';
import DetalleScreen            from '../screens/DetalleScreen';

const Stack = createNativeStackNavigator();
const Tab   = createBottomTabNavigator();

const COLORS = {
  primary:    '#00C853',
  inactive:   '#9E9E9E',
  background: '#FFFFFF',
};

// ─── Bottom Tab Navigator ───────────────────────────────────────────
function MainTabs() {
  const { pendingCount } = useAuth();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor:   COLORS.primary,
        tabBarInactiveTintColor: COLORS.inactive,
        tabBarStyle: {
          backgroundColor: COLORS.background,
          borderTopWidth:  0,
          elevation:       12,
          shadowColor:     '#000',
          shadowOpacity:   0.08,
          shadowOffset:    { width: 0, height: -2 },
          shadowRadius:    8,
          height:          62,
          paddingBottom:   8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarIcon: ({ color, size, focused }) => {
          const icons = {
            Inicio:          focused ? 'leaf'               : 'leaf-outline',
            Publicar:        focused ? 'add-circle'         : 'add-circle-outline',
            Notificaciones:  focused ? 'notifications'      : 'notifications-outline',
            Perfil:          focused ? 'person-circle'      : 'person-circle-outline',
          };
          return <Ionicons name={icons[route.name]} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Inicio"         component={HomeScreen} />
      <Tab.Screen name="Publicar"       component={PublicarScreen} />
      <Tab.Screen
        name="Notificaciones"
        component={NotificacionesScreen}
        options={{
          tabBarBadge: pendingCount > 0 ? pendingCount : undefined,
          tabBarBadgeStyle: { backgroundColor: '#EF4444', fontSize: 10, minWidth: 18, height: 18, borderRadius: 9 },
        }}
      />
      <Tab.Screen name="Perfil"         component={PerfilScreen} />
    </Tab.Navigator>
  );
}

// ─── Root Navigator ─────────────────────────────────────────────────
export default function AppNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {user ? (
          <>
            <Stack.Screen name="Main"    component={MainTabs} />
            <Stack.Screen
              name="Detalle"
              component={DetalleScreen}
              options={{
                headerShown:      true,
                title:            'Detalle del material',
                headerTintColor:  '#FFFFFF',
                headerStyle:      { backgroundColor: COLORS.primary },
                headerTitleStyle: { fontWeight: '700' },
              }}
            />
          </>
        ) : (
          <>
            <Stack.Screen name="Login"    component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems:     'center',
    backgroundColor: '#F0F4F8',
  },
});

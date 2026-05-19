import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export default function SplashScreen({ navigation, onGuest }) {
  return (
    <View style={styles.container}>
      <View style={styles.logoBox}>
        <Text style={styles.logo}>KAG's</Text>
        <Text style={styles.sub}>Coffee & Bagels</Text>
      </View>
      <Text style={styles.tagline}>Your neighborhood coffee & bagel spot</Text>

      <TouchableOpacity style={styles.btnPrimary} onPress={() => navigation.navigate('SignIn')}>
        <Text style={styles.btnPrimaryText}>Sign In</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.btnSecondary} onPress={() => navigation.navigate('CreateAccount')}>
        <Text style={styles.btnSecondaryText}>Create Account</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.btnGuest} onPress={onGuest}>
        <Text style={styles.btnGuestText}>Continue as Guest</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#5C3317', alignItems: 'center', justifyContent: 'center', padding: 32 },
  logoBox: { alignItems: 'center', marginBottom: 12 },
  logo: { fontSize: 48, color: '#F5DEB3', fontWeight: 'bold', fontStyle: 'italic' },
  sub: { fontSize: 18, color: '#DEB887', letterSpacing: 2 },
  tagline: { fontSize: 14, color: 'rgba(245,222,179,0.7)', marginBottom: 48, textAlign: 'center' },
  btnPrimary: { width: '100%', backgroundColor: '#F5DEB3', borderRadius: 12, padding: 16, alignItems: 'center', marginBottom: 12 },
  btnPrimaryText: { color: '#5C3317', fontWeight: 'bold', fontSize: 16 },
  btnSecondary: { width: '100%', borderWidth: 1.5, borderColor: '#F5DEB3', borderRadius: 12, padding: 16, alignItems: 'center', marginBottom: 12 },
  btnSecondaryText: { color: '#F5DEB3', fontWeight: 'bold', fontSize: 16 },
  btnGuest: { marginTop: 8 },
  btnGuestText: { color: 'rgba(245,222,179,0.6)', fontSize: 14, textDecorationLine: 'underline' },
});
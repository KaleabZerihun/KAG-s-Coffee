import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { supabase } from '../../supabase';

export default function SignInScreen({
  navigation,
  onGuest,
  onSignedIn,
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const ensureProfile = async (user) => {
    if (!user) return;

    const name =
      user.user_metadata?.name ||
      user.email?.split('@')[0] ||
      'User';

    const { error } = await supabase.from('profiles').upsert({
      id: user.id,
      name,
      email: user.email,
      avatar_url: user.user_metadata?.avatar_url || '',
      bio: '',
      rewards_points: 0,
    });

    if (error) {
      console.log('Profile upsert error:', error.message);
    }
  };

  const handleSignIn = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Missing fields', 'Please enter your email and password.');
      return;
    }

    setLoading(true);

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: password.trim(),
    });

    if (error) {
      setLoading(false);
      Alert.alert('Sign In Failed', error.message);
      return;
    }

    if (!data?.session || !data?.user) {
      setLoading(false);
      Alert.alert(
        'Sign In Failed',
        'No session was returned. Make sure your email is confirmed.'
      );
      return;
    }

    // Switch to the app immediately.
    if (onSignedIn) {
      onSignedIn(data.session);
    }

    navigation.reset({
      index: 0,
      routes: [{ name: 'Main' }],
    });

    setLoading(false);

    // Create/update profile after navigation.
    ensureProfile(data.user);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome back!</Text>
      <Text style={styles.sub}>Sign in to your community</Text>

      <TextInput
        style={styles.input}
        placeholder="Email"
        placeholderTextColor="#aaa"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
      />

      <TextInput
        style={styles.input}
        placeholder="Password"
        placeholderTextColor="#aaa"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="password"
        textContentType="password"
      />

      <TouchableOpacity
        style={[styles.btn, loading && styles.btnDisabled]}
        onPress={handleSignIn}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.btnText}>Sign In</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity onPress={() => navigation.navigate('CreateAccount')}>
        <Text style={styles.link}>
          Don't have an account? <Text style={{ color: '#8B4513' }}>Sign Up</Text>
        </Text>
      </TouchableOpacity>

      {onGuest && (
        <TouchableOpacity onPress={onGuest} style={{ marginTop: 16 }}>
          <Text style={styles.guestLink}>Continue as Guest</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FDF8F2',
    padding: 28,
    justifyContent: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#5C3317',
    marginBottom: 4,
  },
  sub: {
    fontSize: 14,
    color: '#aaa',
    marginBottom: 32,
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#DEB887',
    borderRadius: 10,
    padding: 14,
    marginBottom: 14,
    fontSize: 15,
    color: '#333',
  },
  btn: {
    backgroundColor: '#8B4513',
    borderRadius: 10,
    padding: 16,
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 4,
  },
  btnDisabled: {
    opacity: 0.7,
  },
  btnText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  link: {
    textAlign: 'center',
    marginTop: 20,
    color: '#aaa',
    fontSize: 14,
  },
  guestLink: {
    textAlign: 'center',
    color: '#aaa',
    fontSize: 13,
    textDecorationLine: 'underline',
  },
});
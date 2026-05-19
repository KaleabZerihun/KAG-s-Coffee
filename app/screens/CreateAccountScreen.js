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

export default function CreateAccountScreen({ navigation, onGuest, onExitGuest }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const createProfile = async (user) => {
    if (!user) return;

    await supabase.from('profiles').upsert({
      id: user.id,
      name: name.trim(),
      email: user.email,
      avatar_url: '',
      bio: '',
      rewards_points: 0,
    });
  };

  const handleCreate = async () => {
    if (!name.trim() || !email.trim() || !password.trim()) {
      return Alert.alert('Missing fields', 'Please fill in all fields.');
    }

    if (password.length < 6) {
      return Alert.alert('Weak password', 'Password must be at least 6 characters.');
    }

    setLoading(true);

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password: password.trim(),
      options: {
        data: {
          name: name.trim(),
        },
      },
    });

    if (error) {
      setLoading(false);
      return Alert.alert('Error', error.message);
    }

    await createProfile(data?.user);

    if (data?.session) {
      if (onExitGuest) {
        onExitGuest();
      }

      const routeNames = navigation.getState()?.routeNames || [];

      if (routeNames.includes('Main')) {
        navigation.reset({
          index: 0,
          routes: [{ name: 'Main' }],
        });
      }
    } else {
      Alert.alert(
        'Success',
        'Account created. Check your email to confirm your account, then sign in.'
      );

      navigation.navigate('SignIn');
    }

    setLoading(false);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Create Account</Text>
      <Text style={styles.sub}>Join your community</Text>

      <TextInput
        style={styles.input}
        placeholder="Full Name"
        placeholderTextColor="#aaa"
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
      />

      <TextInput
        style={styles.input}
        placeholder="Email"
        placeholderTextColor="#aaa"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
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
      />

      <TouchableOpacity style={styles.btn} onPress={handleCreate} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Sign Up</Text>}
      </TouchableOpacity>

      <TouchableOpacity onPress={() => navigation.navigate('SignIn')}>
        <Text style={styles.link}>
          Already have an account? <Text style={{ color: '#8B4513' }}>Sign In</Text>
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
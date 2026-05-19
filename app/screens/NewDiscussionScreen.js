import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Image,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import { supabase } from '../../supabase';

export default function NewDiscussionScreen({ navigation }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [image, setImage] = useState(null);
  const [uploading, setUploading] = useState(false);

  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert('Permission needed', 'Please allow photo access to upload an image.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
      base64: true,
    });

    if (!result.canceled) {
      setImage(result.assets[0]);
    }
  };

  const handleSubmit = async () => {
    if (!title.trim() || !body.trim()) {
      Alert.alert('Missing fields', 'Please fill in the title and body.');
      return;
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      Alert.alert('Sign in required', 'Please sign in to create a discussion.');
      return;
    }

    setUploading(true);

    try {
      let imageUrl = '';

      if (image?.base64) {
        const fileName = `${session.user.id}-${Date.now()}.jpg`;

        const { error: uploadError } = await supabase.storage
          .from('posts')
          .upload(fileName, decode(image.base64), {
            contentType: 'image/jpeg',
          });

        if (uploadError) {
          throw uploadError;
        }

        const { data: urlData } = supabase.storage.from('posts').getPublicUrl(fileName);

        imageUrl = urlData.publicUrl;
      }

      const { error } = await supabase.from('posts').insert({
        body: `**${title.trim()}**\n\n${body.trim()}`,
        image_url: imageUrl,
        author_id: session.user.id,
        author_name:
          session.user.user_metadata?.name ||
          session.user.email?.split('@')[0] ||
          'User',
        author_avatar: session.user.user_metadata?.avatar_url || '',
        type: 'discussion',
      });

      if (error) {
        throw error;
      }

      Alert.alert('Posted!', 'Your discussion has been shared.');

      setTitle('');
      setBody('');
      setImage(null);

      navigation.goBack();
    } catch (e) {
      Alert.alert('Discussion failed', e.message);
    }

    setUploading(false);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 24 }}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.screenTitle}>New Discussion</Text>

        <View style={{ width: 50 }} />
      </View>

      <Text style={styles.label}>Title</Text>

      <TextInput
        style={styles.input}
        placeholder="What do you want to discuss?"
        placeholderTextColor="#aaa"
        value={title}
        onChangeText={setTitle}
        maxLength={80}
      />

      <Text style={styles.charCount}>{title.length}/80</Text>

      <Text style={styles.label}>Details</Text>

      <TextInput
        style={[styles.input, styles.textArea]}
        placeholder="Share more details, ask a question, or start a conversation..."
        placeholderTextColor="#aaa"
        multiline
        value={body}
        onChangeText={setBody}
      />

      <Text style={styles.label}>Photo optional</Text>

      {image ? (
        <View style={{ marginBottom: 12 }}>
          <Image source={{ uri: image.uri }} style={styles.previewImg} />

          <TouchableOpacity onPress={() => setImage(null)} style={styles.removePhoto}>
            <Text style={styles.removePhotoText}>Remove photo</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity style={styles.photoBtn} onPress={pickImage}>
          <Text style={styles.photoBtnText}>📷 Add a photo</Text>
        </TouchableOpacity>
      )}

      <View style={styles.tipBox}>
        <Text style={styles.tipText}>
          💡 Tip: Be specific in your title so others can engage.
        </Text>
      </View>

      {uploading ? (
        <ActivityIndicator color="#8B4513" style={{ marginTop: 20 }} />
      ) : (
        <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit}>
          <Text style={styles.submitText}>Post Discussion</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FDF8F2',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
    paddingTop: 12,
  },
  back: {
    color: '#8B4513',
    fontSize: 15,
  },
  screenTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#5C3317',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#5C3317',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#DEB887',
    borderRadius: 10,
    padding: 14,
    fontSize: 14,
    color: '#333',
    marginBottom: 4,
  },
  textArea: {
    minHeight: 120,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  charCount: {
    fontSize: 11,
    color: '#aaa',
    textAlign: 'right',
    marginBottom: 16,
  },
  previewImg: {
    width: '100%',
    height: 180,
    borderRadius: 10,
    marginBottom: 8,
  },
  removePhoto: {
    alignItems: 'center',
  },
  removePhotoText: {
    color: '#aaa',
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  photoBtn: {
    borderWidth: 1,
    borderColor: '#DEB887',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    marginBottom: 16,
    borderStyle: 'dashed',
  },
  photoBtnText: {
    color: '#8B4513',
    fontSize: 14,
  },
  tipBox: {
    backgroundColor: '#FFF8EE',
    borderRadius: 10,
    padding: 12,
    borderWidth: 0.5,
    borderColor: '#DEB887',
    marginBottom: 20,
  },
  tipText: {
    fontSize: 12,
    color: '#aaa',
    lineHeight: 18,
  },
  submitBtn: {
    backgroundColor: '#8B4513',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 40,
  },
  submitText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
});
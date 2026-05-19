import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  TextInput,
  Modal,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../supabase';
import PostCard from '../components/PostCard';

const addLikeData = async (posts, userId) => {
  if (!posts?.length) return [];

  const postIds = posts.map((post) => post.id);

  const { data: likes } = await supabase
    .from('likes')
    .select('post_id, user_id')
    .in('post_id', postIds);

  return posts.map((post) => {
    const postLikes = likes?.filter((like) => like.post_id === post.id) || [];

    return {
      ...post,
      like_count: postLikes.length,
      user_liked: userId ? postLikes.some((like) => like.user_id === userId) : false,
    };
  });
};

export default function CommunityScreen({ navigation }) {
  const [posts, setPosts] = useState([]);
  const [session, setSession] = useState(undefined);
  const [modalVisible, setModalVisible] = useState(false);
  const [body, setBody] = useState('');
  const [image, setImage] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [loadingPosts, setLoadingPosts] = useState(true);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      loadScreen();
    });

    loadScreen();

    return unsubscribe;
  }, [navigation]);

  useEffect(() => {
    const channel = supabase
      .channel('community-posts-channel')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'posts' },
        () => fetchPosts(session?.user?.id)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'likes' },
        () => fetchPosts(session?.user?.id)
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [session?.user?.id]);

  const loadScreen = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    setSession(session || null);

    await fetchPosts(session?.user?.id || null);
  };

  const fetchPosts = async (userId = session?.user?.id) => {
    setLoadingPosts(true);

    const { data, error } = await supabase
      .from('posts')
      .select('*')
      .neq('type', 'staff')
      .order('created_at', { ascending: false });

    if (error) {
      Alert.alert('Error loading posts', error.message);
      setLoadingPosts(false);
      return;
    }

    const postsWithLikes = await addLikeData(data || [], userId);

    setPosts(postsWithLikes);
    setLoadingPosts(false);
  };

  const openCreatePost = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      Alert.alert('Sign in required', 'Please sign in before creating a post.');
      return;
    }

    setSession(session);
    setModalVisible(true);
  };

  const closeModal = () => {
    if (uploading) return;

    setModalVisible(false);
    setBody('');
    setImage(null);
  };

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
      quality: 0.75,
      base64: true,
    });

    if (!result.canceled && result.assets?.length > 0) {
      setImage(result.assets[0]);
    }
  };

  const uploadPostImage = async (userId) => {
    if (!image?.base64) {
      return '';
    }

    const fileName = `${userId}/${Date.now()}.jpg`;

    const { error: uploadError } = await supabase.storage
      .from('posts')
      .upload(fileName, decode(image.base64), {
        contentType: 'image/jpeg',
        upsert: false,
      });

    if (uploadError) {
      throw uploadError;
    }

    const { data: urlData } = supabase.storage.from('posts').getPublicUrl(fileName);

    return urlData.publicUrl;
  };

  const handlePost = async () => {
    if (!body.trim() && !image) {
      Alert.alert('Missing post', 'Please write something or add a photo first.');
      return;
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      Alert.alert('Sign in required', 'Please sign in to post.');
      return;
    }

    setUploading(true);

    try {
      const imageUrl = await uploadPostImage(session.user.id);

      const { error } = await supabase.from('posts').insert({
        body: body.trim(),
        image_url: imageUrl,
        author_id: session.user.id,
        author_name:
          session.user.user_metadata?.name ||
          session.user.email?.split('@')[0] ||
          'User',
        author_avatar: session.user.user_metadata?.avatar_url || '',
        type: 'customer',
      });

      if (error) {
        throw error;
      }

      setBody('');
      setImage(null);
      setModalVisible(false);

      await fetchPosts(session.user.id);
    } catch (e) {
      Alert.alert('Post failed', e.message);
    }

    setUploading(false);
  };

  const isGuest = session === null;

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <Text style={styles.header}>Community</Text>
        <Text style={styles.subHeader}>Share coffee moments, reviews, and campus café vibes.</Text>
      </View>

      {isGuest && (
        <View style={styles.guestBanner}>
          <Text style={styles.guestText}>
            Sign in to create posts, like, and reply.
          </Text>
        </View>
      )}

      {loadingPosts ? (
        <ActivityIndicator color="#8B4513" style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <PostCard
              post={item}
              currentUserId={session?.user?.id}
              onPress={() => navigation.navigate('PostDetail', { post: item })}
              onAuthorPress={() =>
                navigation.navigate('UserProfile', { userId: item.author_id })
              }
            />
          )}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <Text style={styles.empty}>No posts yet. Be the first!</Text>
          }
        />
      )}

      <TouchableOpacity
        style={styles.floatingPostBtn}
        activeOpacity={0.85}
        onPress={openCreatePost}
      >
        <Ionicons name="add" size={26} color="#fff" />
      </TouchableOpacity>

      <Modal visible={modalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create Post</Text>

              <TouchableOpacity onPress={closeModal} disabled={uploading}>
                <Ionicons name="close" size={24} color="#8B4513" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.textArea}
              placeholder="Share a coffee moment..."
              placeholderTextColor="#aaa"
              multiline
              value={body}
              onChangeText={setBody}
              editable={!uploading}
            />

            {image ? (
              <View style={styles.previewWrap}>
                <Image source={{ uri: image.uri }} style={styles.previewImg} />

                <TouchableOpacity
                  onPress={() => setImage(null)}
                  disabled={uploading}
                  style={styles.removeImageBtn}
                >
                  <Text style={styles.removeImageText}>Remove photo</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.photoBtn}
                onPress={pickImage}
                disabled={uploading}
              >
                <Ionicons name="image-outline" size={20} color="#8B4513" />
                <Text style={styles.photoBtnText}>Add Photo</Text>
              </TouchableOpacity>
            )}

            {uploading ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator color="#8B4513" />
                <Text style={styles.loadingText}>Posting...</Text>
              </View>
            ) : (
              <TouchableOpacity style={styles.submitBtn} onPress={handlePost}>
                <Text style={styles.submitText}>Post</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity onPress={closeModal} disabled={uploading} style={{ marginTop: 12 }}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FDF8F2',
  },
  topBar: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 10,
  },
  header: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#5C3317',
    marginBottom: 4,
  },
  subHeader: {
    fontSize: 13,
    color: '#aaa',
    lineHeight: 19,
  },
  guestBanner: {
    backgroundColor: '#FFF8EE',
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 6,
    borderRadius: 10,
    padding: 12,
    borderWidth: 0.5,
    borderColor: '#DEB887',
  },
  guestText: {
    fontSize: 13,
    color: '#aaa',
    textAlign: 'center',
  },
  listContent: {
    padding: 16,
    paddingBottom: 110,
  },
  empty: {
    textAlign: 'center',
    color: '#aaa',
    marginTop: 40,
    fontSize: 14,
  },
  floatingPostBtn: {
    position: 'absolute',
    right: 22,
    bottom: 90,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#8B4513',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    borderWidth: 2,
    borderColor: '#FDF8F2',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FDF8F2',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: Platform.OS === 'android' ? 24 : 34,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#5C3317',
  },
  textArea: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#DEB887',
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    color: '#333',
    minHeight: 120,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
  previewWrap: {
    marginBottom: 12,
  },
  previewImg: {
    width: '100%',
    height: 190,
    borderRadius: 12,
    marginBottom: 8,
    backgroundColor: '#F5E6D0',
  },
  removeImageBtn: {
    alignItems: 'center',
  },
  removeImageText: {
    color: '#8B4513',
    textAlign: 'center',
    marginBottom: 6,
    textDecorationLine: 'underline',
    fontWeight: '600',
  },
  photoBtn: {
    borderWidth: 1,
    borderColor: '#DEB887',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#FFF8EE',
  },
  photoBtnText: {
    color: '#8B4513',
    fontSize: 14,
    fontWeight: '600',
  },
  loadingBox: {
    alignItems: 'center',
    marginTop: 8,
  },
  loadingText: {
    marginTop: 8,
    color: '#8B4513',
    fontSize: 13,
  },
  submitBtn: {
    backgroundColor: '#8B4513',
    borderRadius: 12,
    padding: 15,
    alignItems: 'center',
    marginTop: 4,
  },
  submitText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  cancelText: {
    textAlign: 'center',
    color: '#aaa',
    fontSize: 14,
  },
});
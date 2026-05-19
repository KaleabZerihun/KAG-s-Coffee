import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Image,
  Modal,
  TextInput,
  Alert,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../supabase';

function BlogImage({ post }) {
  const [failed, setFailed] = useState(false);

  const imageUrl =
    typeof post.image_url === 'string' && post.image_url.trim().length > 0
      ? post.image_url.trim()
      : '';

  useEffect(() => {
    setFailed(false);
  }, [post.image_url]);

  if (!imageUrl || failed) {
    return null;
  }

  return (
    <Image
      source={{ uri: imageUrl }}
      style={styles.blogImage}
      resizeMode="cover"
      onError={() => setFailed(true)}
    />
  );
}

export default function BlogScreen({ navigation }) {
  const [blogPosts, setBlogPosts] = useState([]);
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const [modalVisible, setModalVisible] = useState(false);
  const [blogBody, setBlogBody] = useState('');
  const [image, setImage] = useState(null);
  const [posting, setPosting] = useState(false);

  const isStaff = profile?.is_staff === true;

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      loadBlogScreen();
    });

    loadBlogScreen();

    return unsubscribe;
  }, [navigation]);

  const loadBlogScreen = async () => {
    setLoading(true);

    const {
      data: { session },
    } = await supabase.auth.getSession();

    setSession(session || null);

    if (session?.user?.id) {
      await fetchProfile(session.user.id);
    } else {
      setProfile(null);
    }

    await fetchBlogPosts();

    setLoading(false);
  };

  const fetchProfile = async (userId) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (!error) {
      setProfile(data || null);
    }
  };

  const fetchBlogPosts = async () => {
    const { data, error } = await supabase
      .from('posts')
      .select('*')
      .eq('type', 'staff')
      .order('created_at', { ascending: false });

    if (error) {
      Alert.alert('Error loading blog posts', error.message);
      setBlogPosts([]);
      return;
    }

    setBlogPosts(data || []);
  };

  const cleanText = (text) => {
    if (!text) return '';

    return text
      .replace(/\*\*/g, '')
      .replace(/\n\n/g, '\n')
      .trim();
  };

  const formatDate = (date) => {
    if (!date) return '';

    return new Date(date).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const openCreateBlog = () => {
    if (!session) {
      Alert.alert('Sign in required', 'Please sign in first.');
      return;
    }

    if (!isStaff) {
      Alert.alert('Staff only', "Only KAG's staff can create blog posts.");
      return;
    }

    setModalVisible(true);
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

    if (!result.canceled) {
      setImage(result.assets[0]);
    }
  };

  const uploadImage = async () => {
    if (!image?.base64 || !session?.user?.id) {
      return '';
    }

    const fileExt = image.uri?.split('.').pop()?.toLowerCase() || 'jpg';
    const safeExt = ['jpg', 'jpeg', 'png', 'webp'].includes(fileExt) ? fileExt : 'jpg';
    const contentType = safeExt === 'png' ? 'image/png' : 'image/jpeg';
    const fileName = `blog-${session.user.id}-${Date.now()}.${safeExt}`;

    const { error: uploadError } = await supabase.storage
      .from('posts')
      .upload(fileName, decode(image.base64), {
        contentType,
        upsert: false,
      });

    if (uploadError) {
      throw uploadError;
    }

    const { data: publicUrlData } = supabase.storage
      .from('posts')
      .getPublicUrl(fileName);

    return publicUrlData.publicUrl;
  };

  const handleCreateBlogPost = async () => {
    const body = blogBody.trim();

    if (!body) {
      Alert.alert('Missing blog text', 'Please write something for the blog post.');
      return;
    }

    if (!session?.user?.id) {
      Alert.alert('Sign in required', 'Please sign in first.');
      return;
    }

    if (!isStaff) {
      Alert.alert('Staff only', "Only KAG's staff can create blog posts.");
      return;
    }

    setPosting(true);

    try {
      const imageUrl = await uploadImage();

      const { error } = await supabase.rpc('create_staff_blog_post', {
        blog_body: body,
        blog_image_url: imageUrl,
      });

      if (error) {
        throw error;
      }

      setBlogBody('');
      setImage(null);
      setModalVisible(false);

      await fetchBlogPosts();

      Alert.alert('Blog posted', 'Your blog post was published successfully.');
    } catch (error) {
      Alert.alert('Blog post failed', error.message);
    }

    setPosting(false);
  };

  const closeModal = () => {
    if (posting) return;

    setModalVisible(false);
    setBlogBody('');
    setImage(null);
  };

  return (
    <View style={styles.screen}>
      <ScrollView style={styles.container} contentContainerStyle={{ padding: 20 }}>
        <Text style={styles.header}>KAG's Coffee Blog</Text>

        <Text style={styles.subHeader}>
          Official updates, specials, and announcements from KAG's Coffee staff.
        </Text>

        {loading ? (
          <ActivityIndicator color="#8B4513" style={{ marginTop: 40 }} />
        ) : blogPosts.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No staff blog posts yet.</Text>
          </View>
        ) : (
          blogPosts.map((post) => (
            <TouchableOpacity
              key={post.id}
              style={styles.card}
              activeOpacity={0.85}
              onPress={() => navigation.navigate('PostDetail', { post })}
            >
              <BlogImage post={post} />

              <View style={styles.staffBadge}>
                <Text style={styles.staffBadgeText}>KAG's Staff</Text>
              </View>

              <Text style={styles.title}>{post.author_name || "KAG's Staff"}</Text>
              <Text style={styles.date}>{formatDate(post.created_at)}</Text>

              <Text style={styles.body}>{cleanText(post.body)}</Text>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {isStaff && (
        <TouchableOpacity style={styles.fab} onPress={openCreateBlog} activeOpacity={0.85}>
          <Ionicons name="add" size={28} color="#fff" />
        </TouchableOpacity>
      )}

      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Blog Post</Text>

              <TouchableOpacity onPress={closeModal} disabled={posting}>
                <Text style={styles.closeText}>Close</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Blog content</Text>

            <TextInput
              style={styles.textArea}
              placeholder="Write a KAG's Coffee update, special, or announcement..."
              placeholderTextColor="#aaa"
              multiline
              value={blogBody}
              onChangeText={setBlogBody}
              autoCorrect={false}
              spellCheck={false}
              autoComplete="off"
              textContentType="none"
              importantForAutofill="no"
            />

            <Text style={styles.label}>Photo</Text>

            {image ? (
              <View style={styles.previewWrap}>
                <Image source={{ uri: image.uri }} style={styles.previewImage} />

                <TouchableOpacity onPress={() => setImage(null)} disabled={posting}>
                  <Text style={styles.removeImageText}>Remove photo</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={styles.photoBtn} onPress={pickImage} disabled={posting}>
                <Ionicons name="image-outline" size={18} color="#8B4513" />
                <Text style={styles.photoBtnText}>Add photo from device</Text>
              </TouchableOpacity>
            )}

            {posting ? (
              <ActivityIndicator color="#8B4513" style={{ marginTop: 16 }} />
            ) : (
              <TouchableOpacity style={styles.submitBtn} onPress={handleCreateBlogPost}>
                <Text style={styles.submitText}>Publish Blog Post</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FDF8F2',
  },
  container: {
    flex: 1,
    backgroundColor: '#FDF8F2',
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#5C3317',
    marginBottom: 6,
  },
  subHeader: {
    fontSize: 13,
    color: '#777',
    lineHeight: 20,
    marginBottom: 20,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    borderWidth: 0.5,
    borderColor: '#DEB887',
    borderLeftWidth: 3,
    borderLeftColor: '#8B4513',
  },
  blogImage: {
    width: '100%',
    height: 180,
    borderRadius: 12,
    marginBottom: 12,
    backgroundColor: '#F5E6D0',
  },
  staffBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#FAF0E6',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 0.5,
    borderColor: '#DEB887',
    marginBottom: 10,
  },
  staffBadgeText: {
    color: '#8B4513',
    fontSize: 11,
    fontWeight: '700',
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#5C3317',
    marginBottom: 4,
  },
  date: {
    fontSize: 12,
    color: '#aaa',
    marginBottom: 10,
  },
  body: {
    fontSize: 14,
    color: '#555',
    lineHeight: 21,
  },
  emptyCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 18,
    borderWidth: 0.5,
    borderColor: '#DEB887',
  },
  emptyText: {
    textAlign: 'center',
    color: '#aaa',
    fontSize: 13,
  },
  fab: {
    position: 'absolute',
    right: 22,
    bottom: 28,
    backgroundColor: '#8B4513',
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FDF8F2',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 22,
    paddingBottom: Platform.OS === 'android' ? 24 : 34,
    borderWidth: 0.5,
    borderColor: '#DEB887',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#5C3317',
  },
  closeText: {
    color: '#8B4513',
    fontSize: 14,
    fontWeight: '600',
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#5C3317',
    marginBottom: 6,
  },
  textArea: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#DEB887',
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    color: '#333',
    minHeight: 130,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  photoBtn: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#DEB887',
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  photoBtnText: {
    color: '#8B4513',
    fontSize: 14,
    fontWeight: '600',
  },
  previewWrap: {
    marginBottom: 16,
  },
  previewImage: {
    width: '100%',
    height: 170,
    borderRadius: 12,
    marginBottom: 8,
    backgroundColor: '#F5E6D0',
  },
  removeImageText: {
    color: '#aaa',
    textAlign: 'center',
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  submitBtn: {
    backgroundColor: '#8B4513',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
  },
  submitText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 15,
  },
});
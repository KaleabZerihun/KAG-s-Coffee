import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { supabase } from '../../supabase';
import PostCard from '../components/PostCard';

const addPostData = async (posts, userId) => {
  if (!posts?.length) return [];

  const postIds = posts.map((post) => post.id);

  const [{ data: likes }, { data: replies }] = await Promise.all([
    supabase.from('likes').select('post_id, user_id').in('post_id', postIds),
    supabase.from('replies').select('post_id').in('post_id', postIds),
  ]);

  return posts.map((post) => {
    const postLikes = likes?.filter((like) => like.post_id === post.id) || [];
    const postReplies = replies?.filter((reply) => reply.post_id === post.id) || [];

    return {
      ...post,
      like_count: postLikes.length,
      reply_count: postReplies.length,
      user_liked: userId ? postLikes.some((like) => like.user_id === userId) : false,
    };
  });
};

export default function HomeScreen({ navigation }) {
  const [session, setSession] = useState(null);
  const [blogPosts, setBlogPosts] = useState([]);
  const [communityPosts, setCommunityPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadHomeData();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      loadHomeData();
    });

    return unsubscribe;
  }, [navigation]);

  const loadHomeData = async () => {
    setLoading(true);

    const {
      data: { session },
    } = await supabase.auth.getSession();

    setSession(session);

    const [blogResult, communityResult] = await Promise.all([
      supabase
        .from('posts')
        .select('*')
        .eq('type', 'staff')
        .order('created_at', { ascending: false }),

      supabase
        .from('posts')
        .select('*')
        .neq('type', 'staff')
        .order('created_at', { ascending: false }),
    ]);

    if (blogResult.error) {
      Alert.alert('Error loading blog posts', blogResult.error.message);
    } else {
      const blogWithData = await addPostData(blogResult.data || [], session?.user?.id);
      setBlogPosts(blogWithData);
    }

    if (communityResult.error) {
      Alert.alert('Error loading community posts', communityResult.error.message);
    } else {
      const communityWithData = await addPostData(
        communityResult.data || [],
        session?.user?.id
      );
      setCommunityPosts(communityWithData);
    }

    setLoading(false);
  };

  const isGuest = !session;
  const name = session?.user?.user_metadata?.name || 'Guest';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.greeting}>It's a great day</Text>
      <Text style={styles.highlight}>for coffee</Text>
      <Text style={styles.welcome}>
        Welcome{isGuest ? ', Guest' : `, ${name}`}!
      </Text>

      {isGuest && (
        <View style={styles.guestBanner}>
          <Text style={styles.guestText}>You're browsing as a guest.</Text>

          <TouchableOpacity onPress={() => navigation.navigate('SignIn')}>
            <Text style={styles.guestLink}>
              Sign in to like, comment, post, and message →
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {loading ? (
        <ActivityIndicator color="#8B4513" style={{ marginTop: 40 }} />
      ) : (
        <>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Coffee Shop Blog Posts</Text>
          </View>

          {blogPosts.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No coffee shop blog posts yet.</Text>
            </View>
          ) : (
            blogPosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUserId={session?.user?.id}
                onPress={() => navigation.navigate('PostDetail', { post })}
                onAuthorPress={() =>
                  navigation.navigate('UserProfile', { userId: post.author_id })
                }
              />
            ))
          )}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Community Feed</Text>
          </View>

          {communityPosts.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No community posts yet.</Text>
            </View>
          ) : (
            communityPosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUserId={session?.user?.id}
                onPress={() => navigation.navigate('PostDetail', { post })}
                onAuthorPress={() =>
                  navigation.navigate('UserProfile', { userId: post.author_id })
                }
              />
            ))
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FDF8F2',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  greeting: {
    fontSize: 28,
    color: '#5C3317',
    fontWeight: '300',
    marginTop: 8,
  },
  highlight: {
    fontSize: 30,
    color: '#8B4513',
    fontWeight: 'bold',
    marginBottom: 8,
  },
  welcome: {
    fontSize: 15,
    color: '#aaa',
    marginBottom: 18,
  },
  guestBanner: {
    backgroundColor: '#FFF8EE',
    borderRadius: 12,
    padding: 16,
    borderWidth: 0.5,
    borderColor: '#DEB887',
    marginBottom: 18,
  },
  guestText: {
    fontSize: 13,
    color: '#777',
    marginBottom: 6,
  },
  guestLink: {
    fontSize: 13,
    color: '#8B4513',
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 12,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 19,
    fontWeight: 'bold',
    color: '#5C3317',
  },
  sectionCount: {
    backgroundColor: '#FAF0E6',
    color: '#8B4513',
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    overflow: 'hidden',
  },
  emptyCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 18,
    borderWidth: 0.5,
    borderColor: '#DEB887',
    marginBottom: 14,
  },
  emptyText: {
    textAlign: 'center',
    color: '#aaa',
    fontSize: 13,
  },
});
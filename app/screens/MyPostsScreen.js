import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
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

export default function MyPostsScreen({ route, navigation }) {
  const { userId } = route.params;

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState(null);

  useEffect(() => {
    loadPosts();
  }, [userId]);

  const loadPosts = async () => {
    setLoading(true);

    const {
      data: { session },
    } = await supabase.auth.getSession();

    setCurrentUserId(session?.user?.id || null);

    await fetchPosts(session?.user?.id || null);

    setLoading(false);
  };

  const fetchPosts = async (loggedInUserId) => {
    const { data, error } = await supabase
      .from('posts')
      .select('*')
      .eq('author_id', userId)
      .order('created_at', { ascending: false });

    if (!error) {
      const postsWithLikes = await addLikeData(data || [], loggedInUserId);
      setPosts(postsWithLikes);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Posts</Text>

        <View style={{ width: 50 }} />
      </View>

      {loading ? (
        <ActivityIndicator color="#8B4513" style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <PostCard
              post={item}
              currentUserId={currentUserId}
              onPress={() => navigation.navigate('PostDetail', { post: item })}
              onAuthorPress={() => navigation.navigate('UserProfile', { userId: item.author_id })}
            />
          )}
          contentContainerStyle={{ padding: 16 }}
          ListEmptyComponent={<Text style={styles.empty}>No posts yet.</Text>}
        />
      )}
    </View>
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
    padding: 16,
    borderBottomWidth: 0.5,
    borderBottomColor: '#DEB887',
    paddingTop: 50,
  },
  back: {
    color: '#8B4513',
    fontSize: 15,
  },
  title: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#5C3317',
  },
  empty: {
    textAlign: 'center',
    color: '#aaa',
    marginTop: 40,
    fontSize: 14,
  },
});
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
import Avatar from '../components/Avatar';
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

export default function UserProfileScreen({ route, navigation }) {
  const { userId } = route.params;

  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [stats, setStats] = useState({
    followers: 0,
    following: 0,
    posts: 0,
  });
  const [isFollowing, setIsFollowing] = useState(false);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAll();
  }, [userId]);

  const fetchAll = async () => {
    setLoading(true);

    const {
      data: { session },
    } = await supabase.auth.getSession();

    const loggedInUserId = session?.user?.id || null;
    setCurrentUserId(loggedInUserId);

    await Promise.all([
      fetchProfile(),
      fetchPosts(loggedInUserId),
      fetchStats(loggedInUserId),
      fetchFollowStatus(loggedInUserId),
    ]);

    setLoading(false);
  };

  const fetchProfile = async () => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      Alert.alert('Profile error', error.message);
      setProfile(null);
      return;
    }

    setProfile(data);
  };

  const fetchPosts = async (loggedInUserId) => {
    const { data, error } = await supabase
      .from('posts')
      .select('*')
      .eq('author_id', userId)
      .order('created_at', { ascending: false })
      .limit(10);

    if (error) {
      Alert.alert('Posts error', error.message);
      setPosts([]);
      return;
    }

    const postsWithLikes = await addLikeData(data || [], loggedInUserId);
    setPosts(postsWithLikes);
  };

  const fetchStats = async () => {
    const [followersRes, followingRes, postsRes] = await Promise.all([
      supabase
        .from('follows')
        .select('id', { count: 'exact', head: true })
        .eq('following_id', userId),

      supabase
        .from('follows')
        .select('id', { count: 'exact', head: true })
        .eq('follower_id', userId),

      supabase
        .from('posts')
        .select('id', { count: 'exact', head: true })
        .eq('author_id', userId),
    ]);

    setStats({
      followers: followersRes.count || 0,
      following: followingRes.count || 0,
      posts: postsRes.count || 0,
    });
  };

  const fetchFollowStatus = async (loggedInUserId) => {
    if (!loggedInUserId || loggedInUserId === userId) {
      setIsFollowing(false);
      return;
    }

    const { data } = await supabase
      .from('follows')
      .select('id')
      .match({
        follower_id: loggedInUserId,
        following_id: userId,
      })
      .maybeSingle();

    setIsFollowing(!!data);
  };

  const handleToggleFollow = async () => {
    if (!currentUserId) {
      navigation.navigate('SignIn');
      return;
    }

    if (currentUserId === userId) return;

    if (isFollowing) {
      const { error } = await supabase
        .from('follows')
        .delete()
        .match({
          follower_id: currentUserId,
          following_id: userId,
        });

      if (error) {
        Alert.alert('Unfollow failed', error.message);
        return;
      }

      setIsFollowing(false);
      setStats((s) => ({
        ...s,
        followers: Math.max(0, s.followers - 1),
      }));
    } else {
      const { error } = await supabase.from('follows').insert({
        follower_id: currentUserId,
        following_id: userId,
      });

      if (error) {
        Alert.alert('Follow failed', error.message);
        return;
      }

      setIsFollowing(true);
      setStats((s) => ({
        ...s,
        followers: s.followers + 1,
      }));
    }
  };

  const getOrCreateConversation = async () => {
    if (!currentUserId) {
      navigation.navigate('SignIn');
      return null;
    }

    if (currentUserId === userId) {
      Alert.alert('Not available', 'You cannot message yourself.');
      return null;
    }

    const userOneId = currentUserId < userId ? currentUserId : userId;
    const userTwoId = currentUserId < userId ? userId : currentUserId;

    const { data: existingConversation, error: findError } = await supabase
      .from('conversations')
      .select('*')
      .eq('user_one_id', userOneId)
      .eq('user_two_id', userTwoId)
      .maybeSingle();

    if (findError) {
      Alert.alert('Chat error', findError.message);
      return null;
    }

    if (existingConversation) {
      return existingConversation.id;
    }

    const { data: newConversation, error: createError } = await supabase
      .from('conversations')
      .insert({
        user_one_id: userOneId,
        user_two_id: userTwoId,
      })
      .select()
      .single();

    if (createError) {
      Alert.alert('Chat error', createError.message);
      return null;
    }

    return newConversation.id;
  };

  const handleMessage = async () => {
    const conversationId = await getOrCreateConversation();

    if (!conversationId) return;

    navigation.navigate('Chat', {
      convoId: conversationId,
      name: profile?.name || 'Chat',
      otherUserId: userId,
    });
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#8B4513" />
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={styles.center}>
        <Text style={{ color: '#aaa' }}>User not found.</Text>
      </View>
    );
  }

  const isOwnProfile = currentUserId === userId;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.screenTitle}>Profile</Text>

        <View style={{ width: 50 }} />
      </View>

      <View style={styles.profileSection}>
        <Avatar name={profile.name} imageUrl={profile.avatar_url || ''} size={80} />
        <Text style={styles.name}>{profile.name}</Text>

        {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}

        {profile.is_staff && (
          <View style={styles.staffBadge}>
            <Text style={styles.staffBadgeText}>KAG's Staff</Text>
          </View>
        )}

        {!isOwnProfile && (
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.followBtn, isFollowing && styles.followBtnActive]}
              onPress={handleToggleFollow}
            >
              <Text style={[styles.followBtnText, isFollowing && styles.followBtnTextActive]}>
                {isFollowing ? 'Following' : 'Follow'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.messageBtn} onPress={handleMessage}>
              <Text style={styles.messageBtnText}>Message</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <Text style={styles.statNum}>{stats.posts}</Text>
          <Text style={styles.statLabel}>Posts</Text>
        </View>

        <View style={styles.statDivider} />

        <TouchableOpacity
          style={styles.stat}
          onPress={() => navigation.navigate('Followers', { userId })}
        >
          <Text style={styles.statNum}>{stats.followers}</Text>
          <Text style={styles.statLabel}>Followers</Text>
        </TouchableOpacity>

        <View style={styles.statDivider} />

        <TouchableOpacity
          style={styles.stat}
          onPress={() => navigation.navigate('Following', { userId })}
        >
          <Text style={styles.statNum}>{stats.following}</Text>
          <Text style={styles.statLabel}>Following</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.postsSection}>
        <Text style={styles.postsSectionTitle}>Recent Posts</Text>

        {posts.length === 0 ? (
          <Text style={styles.empty}>No posts yet.</Text>
        ) : (
          posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUserId={currentUserId}
              onPress={() => navigation.navigate('PostDetail', { post })}
              onAuthorPress={() => {}}
            />
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FDF8F2',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
  screenTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#5C3317',
  },
  profileSection: {
    alignItems: 'center',
    padding: 24,
    gap: 8,
  },
  name: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#5C3317',
    marginTop: 4,
  },
  bio: {
    fontSize: 14,
    color: '#888',
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
  staffBadge: {
    backgroundColor: '#FAF0E6',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderWidth: 0.5,
    borderColor: '#DEB887',
  },
  staffBadgeText: {
    fontSize: 12,
    color: '#8B4513',
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  followBtn: {
    borderWidth: 1.5,
    borderColor: '#8B4513',
    borderRadius: 20,
    paddingHorizontal: 28,
    paddingVertical: 10,
    minWidth: 110,
    alignItems: 'center',
  },
  followBtnActive: {
    backgroundColor: '#8B4513',
  },
  followBtnText: {
    color: '#8B4513',
    fontWeight: 'bold',
    fontSize: 14,
  },
  followBtnTextActive: {
    color: '#fff',
  },
  messageBtn: {
    backgroundColor: '#8B4513',
    borderRadius: 20,
    paddingHorizontal: 28,
    paddingVertical: 10,
    minWidth: 110,
    alignItems: 'center',
  },
  messageBtnText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    borderRadius: 14,
    padding: 16,
    borderWidth: 0.5,
    borderColor: '#DEB887',
    marginBottom: 20,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statNum: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#8B4513',
  },
  statLabel: {
    fontSize: 12,
    color: '#aaa',
    marginTop: 2,
  },
  statDivider: {
    width: 0.5,
    backgroundColor: '#DEB887',
  },
  postsSection: {
    paddingHorizontal: 16,
  },
  postsSectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#5C3317',
    marginBottom: 12,
  },
  empty: {
    textAlign: 'center',
    color: '#aaa',
    marginTop: 20,
    fontSize: 14,
  },
});
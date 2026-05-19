import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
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

const normalize = (value) => {
  return String(value || '').trim().toLowerCase();
};

const getUserDisplayNames = (user, profile) => {
  const metadataName = user?.user_metadata?.name || '';
  const profileName = profile?.name || '';
  const emailName = user?.email?.split('@')[0] || '';

  return [metadataName, profileName, emailName]
    .filter(Boolean)
    .map((name) => normalize(name));
};

const filterOnlyRealUserPosts = (posts, user, profile) => {
  const allowedNames = getUserDisplayNames(user, profile);

  return (posts || []).filter((post) => {
    const postAuthorName = normalize(post.author_name);

    return post.author_id === user.id && allowedNames.includes(postAuthorName);
  });
};

export default function ProfileScreen({ navigation }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [likedPosts, setLikedPosts] = useState([]);
  const [stats, setStats] = useState({
    followers: 0,
    following: 0,
    posts: 0,
  });
  const [activeTab, setActiveTab] = useState('posts');
  const [loading, setLoading] = useState(true);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      loadProfile();
    });

    loadProfile();

    return unsubscribe;
  }, [navigation]);

  const resetLocalProfileState = () => {
    setSession(null);
    setProfile(null);
    setPosts([]);
    setLikedPosts([]);
    setStats({
      followers: 0,
      following: 0,
      posts: 0,
    });
    setActiveTab('posts');
  };

  const loadProfile = async () => {
    setLoading(true);

    const {
      data: { session },
    } = await supabase.auth.getSession();

    setSession(session);

    if (!session) {
      resetLocalProfileState();
      setLoading(false);
      return;
    }

    const loadedProfile = await fetchProfile(session.user);

    await Promise.all([
      fetchPosts(session.user, loadedProfile),
      fetchLikedPosts(session.user.id),
      fetchStats(session.user, loadedProfile),
    ]);

    setLoading(false);
  };

  const fetchProfile = async (user) => {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (data) {
      setProfile(data);
      return data;
    }

    const fallbackProfile = {
      id: user.id,
      name: user.user_metadata?.name || user.email?.split('@')[0] || 'User',
      email: user.email,
      avatar_url: user.user_metadata?.avatar_url || '',
      bio: '',
      rewards_points: 0,
    };

    await supabase.from('profiles').upsert(fallbackProfile);

    setProfile(fallbackProfile);
    return fallbackProfile;
  };

  const fetchPosts = async (user, loadedProfile) => {
    const { data } = await supabase
      .from('posts')
      .select('*')
      .eq('author_id', user.id)
      .order('created_at', { ascending: false });

    const realUserPosts = filterOnlyRealUserPosts(data || [], user, loadedProfile);
    const postsWithLikes = await addLikeData(realUserPosts, user.id);

    setPosts(postsWithLikes);
  };

  const fetchLikedPosts = async (uid) => {
    const { data: likes, error: likesError } = await supabase
      .from('likes')
      .select('post_id')
      .eq('user_id', uid);

    if (likesError) {
      Alert.alert('Error loading liked posts', likesError.message);
      setLikedPosts([]);
      return;
    }

    const postIds = likes?.map((like) => like.post_id) || [];

    if (postIds.length === 0) {
      setLikedPosts([]);
      return;
    }

    const { data: liked, error: postsError } = await supabase
      .from('posts')
      .select('*')
      .in('id', postIds)
      .order('created_at', { ascending: false });

    if (postsError) {
      Alert.alert('Error loading liked posts', postsError.message);
      setLikedPosts([]);
      return;
    }

    const likedWithCounts = await addLikeData(liked || [], uid);
    const onlyStillLiked = likedWithCounts.filter((post) => post.user_liked === true);

    setLikedPosts(onlyStillLiked);
  };

  const fetchStats = async (user, loadedProfile) => {
    const [followersRes, followingRes, postsRes] = await Promise.all([
      supabase
        .from('follows')
        .select('id', { count: 'exact', head: true })
        .eq('following_id', user.id),

      supabase
        .from('follows')
        .select('id', { count: 'exact', head: true })
        .eq('follower_id', user.id),

      supabase
        .from('posts')
        .select('*')
        .eq('author_id', user.id),
    ]);

    const realUserPosts = filterOnlyRealUserPosts(postsRes.data || [], user, loadedProfile);

    setStats({
      followers: followersRes.count || 0,
      following: followingRes.count || 0,
      posts: realUserPosts.length,
    });
  };

  const handleUpdateProfilePicture = async () => {
    if (!session?.user?.id) return;

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert('Permission needed', 'Please allow photo access to update your profile picture.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.75,
      base64: true,
    });

    if (result.canceled) return;

    const selectedImage = result.assets[0];

    if (!selectedImage?.base64) {
      Alert.alert('Image error', 'Could not read the selected image.');
      return;
    }

    setUploadingAvatar(true);

    try {
      const fileName = `${session.user.id}/avatar-${Date.now()}.jpg`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(fileName, decode(selectedImage.base64), {
          contentType: 'image/jpeg',
          upsert: true,
        });

      if (uploadError) {
        throw uploadError;
      }

      const { data: publicUrlData } = supabase.storage
        .from('avatars')
        .getPublicUrl(fileName);

      const avatarUrl = publicUrlData.publicUrl;

      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          avatar_url: avatarUrl,
        })
        .eq('id', session.user.id);

      if (profileError) {
        throw profileError;
      }

      await supabase
        .from('posts')
        .update({
          author_avatar: avatarUrl,
        })
        .eq('author_id', session.user.id);

      const updatedProfile = await fetchProfile(session.user);
      await fetchPosts(session.user, updatedProfile);

      Alert.alert('Profile updated', 'Your profile picture was updated successfully.');
    } catch (error) {
      Alert.alert('Upload failed', error.message);
    }

    setUploadingAvatar(false);
  };

  const handlePostLikeChange = async (postId, isLiked) => {
    if (!session?.user?.id) return;

    if (!isLiked) {
      setLikedPosts((currentLikedPosts) =>
        currentLikedPosts.filter((post) => post.id !== postId)
      );

      setPosts((currentPosts) =>
        currentPosts.map((post) => {
          if (post.id !== postId) return post;

          return {
            ...post,
            user_liked: false,
            like_count: Math.max(0, (post.like_count || 0) - 1),
          };
        })
      );

      return;
    }

    await fetchLikedPosts(session.user.id);
  };

  const handleDeletePost = async (postId) => {
    if (!session?.user?.id) return;

    const { error } = await supabase.rpc('delete_own_post', {
      target_post_id: postId,
    });

    if (error) {
      Alert.alert('Delete failed', error.message);
      return;
    }

    setPosts((currentPosts) =>
      currentPosts.filter((post) => post.id !== postId)
    );

    setLikedPosts((currentLikedPosts) =>
      currentLikedPosts.filter((post) => post.id !== postId)
    );

    setStats((currentStats) => ({
      ...currentStats,
      posts: Math.max(0, currentStats.posts - 1),
    }));

    const updatedProfile = await fetchProfile(session.user);
    setProfile(updatedProfile);

    Alert.alert(
      'Post deleted',
      'Your post was deleted successfully. Rune Rewards were updated if this post earned a Rune.'
    );
  };

  const showRewardInfo = () => {
    Alert.alert(
      'Rune Rewards',
      'Earn 1 Rune when you create a community post or discussion.\n\nYou can earn up to 3 Runes per day.\n\nCollect 10 Runes to redeem a free Viking drink or bagel.\n\nIf you delete a post that earned a Rune, that Rune will be removed.'
    );
  };

  const handleRedeemReward = async () => {
    if (!session?.user?.id) return;

    const currentPoints = profile?.rewards_points || 0;

    if (currentPoints < 10) {
      Alert.alert(
        'Not enough Runes',
        `You currently have ${currentPoints} Rune${currentPoints === 1 ? '' : 's'}.\n\nYou need 10 Runes to redeem a free Viking drink or bagel.`
      );
      return;
    }

    const { data, error } = await supabase.rpc('redeem_rune_reward');

    if (error) {
      Alert.alert('Redemption failed', error.message);
      return;
    }

    Alert.alert('Rune Reward Redeemed', data);

    const updatedProfile = await fetchProfile(session.user);
    setProfile(updatedProfile);
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.auth.signOut();

          if (error) {
            Alert.alert('Sign Out Failed', error.message);
          } else {
            resetLocalProfileState();
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#8B4513" />
      </View>
    );
  }

  if (!session) {
    return (
      <View style={styles.center}>
        <Text style={styles.lockIcon}>👤</Text>
        <Text style={styles.lockTitle}>Your Profile</Text>
        <Text style={styles.lockSub}>
          Create an account to track your rewards, posts, and orders.
        </Text>

        <TouchableOpacity
          style={styles.signInBtn}
          onPress={() => navigation.navigate('SignIn')}
        >
          <Text style={styles.signInText}>Sign In</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => navigation.navigate('CreateAccount')}
          style={{ marginTop: 12 }}
        >
          <Text style={styles.createLink}>Create Account</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const name = profile?.name || session.user.user_metadata?.name || 'User';
  const visiblePosts = activeTab === 'posts' ? posts : likedPosts;
  const runeCount = profile?.rewards_points || 0;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={styles.profileSection}>
        <TouchableOpacity
          style={styles.avatarWrap}
          onPress={handleUpdateProfilePicture}
          disabled={uploadingAvatar}
          activeOpacity={0.85}
        >
          <Avatar name={name} imageUrl={profile?.avatar_url || ''} size={80} />

          <View style={styles.editAvatarBadge}>
            {uploadingAvatar ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.editAvatarText}>✎</Text>
            )}
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleUpdateProfilePicture}
          disabled={uploadingAvatar}
        >
          <Text style={styles.changePhotoText}>
            {uploadingAvatar ? 'Uploading...' : 'Change profile picture'}
          </Text>
        </TouchableOpacity>

        <Text style={styles.name}>{name}</Text>
        <Text style={styles.email}>{session.user.email}</Text>
        {profile?.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
      </View>

      <View style={styles.statsRow}>
        <TouchableOpacity style={styles.stat} onPress={() => setActiveTab('posts')}>
          <Text style={styles.statNum}>{stats.posts}</Text>
          <Text style={styles.statLabel}>Posts</Text>
        </TouchableOpacity>

        <View style={styles.statDivider} />

        <TouchableOpacity
          style={styles.stat}
          onPress={() => navigation.navigate('Followers', { userId: session.user.id })}
        >
          <Text style={styles.statNum}>{stats.followers}</Text>
          <Text style={styles.statLabel}>Followers</Text>
        </TouchableOpacity>

        <View style={styles.statDivider} />

        <TouchableOpacity
          style={styles.stat}
          onPress={() => navigation.navigate('Following', { userId: session.user.id })}
        >
          <Text style={styles.statNum}>{stats.following}</Text>
          <Text style={styles.statLabel}>Following</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.rewardsCard}>
        <View style={styles.rewardsTopRow}>
          <View style={styles.rewardsTitleRow}>
            <Text style={styles.rewardsLabel}>Rune Rewards</Text>

            <TouchableOpacity onPress={showRewardInfo} style={styles.infoBtn}>
              <Text style={styles.infoText}>ⓘ</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.rewardsNum}>{runeCount} Runes</Text>
        </View>

        <Text style={styles.rewardsSubText}>
          Earn up to 3 Runes per day. Redeem 10 Runes for a free Viking drink or bagel.
        </Text>

        <TouchableOpacity
          style={[
            styles.redeemBtn,
            runeCount < 10 && styles.redeemBtnDisabled,
          ]}
          onPress={handleRedeemReward}
          disabled={runeCount < 10}
        >
          <Text style={styles.redeemBtnText}>Redeem 10 Runes</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tabs}>
        {['posts', 'liked'].map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => {
              setActiveTab(tab);

              if (tab === 'liked' && session?.user?.id) {
                fetchLikedPosts(session.user.id);
              }
            }}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
        {visiblePosts.length === 0 ? (
          <Text style={styles.empty}>
            {activeTab === 'posts'
              ? "You haven't posted anything yet."
              : "You haven't liked any posts yet."}
          </Text>
        ) : (
          visiblePosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUserId={session.user.id}
              onPress={() => navigation.navigate('PostDetail', { post })}
              onAuthorPress={() => {}}
              onLikeChange={handlePostLikeChange}
              showDelete={activeTab === 'posts'}
              onDelete={handleDeletePost}
            />
          ))
        )}
      </View>

      <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>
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
    backgroundColor: '#FDF8F2',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  profileSection: {
    alignItems: 'center',
    padding: 24,
    gap: 4,
  },
  avatarWrap: {
    position: 'relative',
    marginBottom: 4,
  },
  editAvatarBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#8B4513',
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FDF8F2',
  },
  editAvatarText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: 'bold',
  },
  changePhotoText: {
    color: '#8B4513',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
  },
  name: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#5C3317',
    marginTop: 8,
  },
  email: {
    fontSize: 13,
    color: '#aaa',
  },
  bio: {
    fontSize: 13,
    color: '#888',
    textAlign: 'center',
    marginTop: 4,
    maxWidth: 280,
  },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    borderRadius: 14,
    padding: 16,
    borderWidth: 0.5,
    borderColor: '#DEB887',
    marginBottom: 12,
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
  rewardsCard: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    borderRadius: 14,
    padding: 16,
    borderWidth: 0.5,
    borderColor: '#DEB887',
    marginBottom: 16,
  },
  rewardsTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  rewardsTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rewardsLabel: {
    fontSize: 14,
    color: '#5C3317',
    fontWeight: '700',
  },
  infoBtn: {
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  infoText: {
    color: '#8B4513',
    fontSize: 15,
    fontWeight: 'bold',
  },
  rewardsNum: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#8B4513',
  },
  rewardsSubText: {
    fontSize: 12,
    color: '#888',
    lineHeight: 18,
    marginBottom: 12,
  },
  redeemBtn: {
    backgroundColor: '#8B4513',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  redeemBtnDisabled: {
    opacity: 0.45,
  },
  redeemBtnText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    borderBottomColor: '#DEB887',
    marginHorizontal: 16,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: '#8B4513',
  },
  tabText: {
    fontSize: 14,
    color: '#aaa',
  },
  tabTextActive: {
    color: '#8B4513',
    fontWeight: '600',
  },
  empty: {
    textAlign: 'center',
    color: '#aaa',
    marginTop: 30,
    fontSize: 14,
  },
  signOutBtn: {
    borderWidth: 1,
    borderColor: '#DEB887',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    margin: 16,
  },
  signOutText: {
    color: '#aaa',
    fontSize: 15,
  },
  lockIcon: {
    fontSize: 40,
    marginBottom: 16,
  },
  lockTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#5C3317',
    marginBottom: 8,
  },
  lockSub: {
    fontSize: 14,
    color: '#aaa',
    textAlign: 'center',
    marginBottom: 24,
  },
  signInBtn: {
    backgroundColor: '#8B4513',
    borderRadius: 10,
    paddingHorizontal: 32,
    paddingVertical: 14,
  },
  signInText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 15,
  },
  createLink: {
    color: '#8B4513',
    fontSize: 14,
    textDecorationLine: 'underline',
  },
});
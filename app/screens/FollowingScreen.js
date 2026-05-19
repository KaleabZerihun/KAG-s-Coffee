import React, { useEffect, useState } from 'react';
import {
  View, Text, FlatList, StyleSheet,
  TouchableOpacity, ActivityIndicator
} from 'react-native';
import { supabase } from '../../supabase';
import UserRow from '../components/UserRow';

export default function FollowingScreen({ route, navigation }) {
  const { userId } = route.params;
  const [following, setFollowing] = useState([]);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [myFollowing, setMyFollowing] = useState([]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setCurrentUserId(session.user.id);
        fetchMyFollowing(session.user.id);
      }
    });
    fetchFollowing();
  }, [userId]);

  const fetchFollowing = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('follows')
      .select('following_id, profiles!follows_following_id_fkey(id, name, avatar_url, bio)')
      .eq('follower_id', userId);
    if (!error) setFollowing(data?.map(d => d.profiles) || []);
    setLoading(false);
  };

  const fetchMyFollowing = async (uid) => {
    const { data } = await supabase
      .from('follows')
      .select('following_id')
      .eq('follower_id', uid);
    setMyFollowing(data?.map(d => d.following_id) || []);
  };

  const handleToggleFollow = async (targetId) => {
    if (!currentUserId) return;
    const isFollowing = myFollowing.includes(targetId);
    if (isFollowing) {
      await supabase.from('follows').delete()
        .match({ follower_id: currentUserId, following_id: targetId });
      setMyFollowing(prev => prev.filter(id => id !== targetId));
    } else {
      await supabase.from('follows').insert({
        follower_id: currentUserId, following_id: targetId,
      });
      setMyFollowing(prev => [...prev, targetId]);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Following</Text>
        <View style={{ width: 50 }} />
      </View>

      {loading ? (
        <ActivityIndicator color="#8B4513" style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={following}
          keyExtractor={i => i.id}
          renderItem={({ item }) => (
            <UserRow
              user={item}
              onPress={() => navigation.navigate('UserProfile', { userId: item.id })}
              actionLabel={
                item.id === currentUserId ? null :
                myFollowing.includes(item.id) ? 'Following' : 'Follow'
              }
              actionActive={myFollowing.includes(item.id)}
              onAction={() => handleToggleFollow(item.id)}
            />
          )}
          ListEmptyComponent={
            <Text style={styles.empty}>Not following anyone yet.</Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FDF8F2' },
  topBar: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', padding: 16,
    borderBottomWidth: 0.5, borderBottomColor: '#DEB887', paddingTop: 50,
  },
  back: { color: '#8B4513', fontSize: 15 },
  title: { fontSize: 17, fontWeight: 'bold', color: '#5C3317' },
  empty: { textAlign: 'center', color: '#aaa', marginTop: 40, fontSize: 14 },
});
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../supabase';
import Avatar from './Avatar';

const cleanText = (text) => {
  if (!text) return '';

  return text
    .replace(/\*\*/g, '')
    .replace(/\n\n/g, '\n')
    .trim();
};

function SafePostImage({ imageUrl }) {
  const [failed, setFailed] = useState(false);

  const validImageUrl =
    typeof imageUrl === 'string' &&
    imageUrl.trim().length > 0 &&
    !failed;

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  if (!validImageUrl) {
    return null;
  }

  return (
    <Image
      source={{ uri: imageUrl.trim() }}
      style={styles.postImage}
      resizeMode="cover"
      onError={() => setFailed(true)}
    />
  );
}

export default function PostCard({
  post,
  currentUserId,
  onPress,
  onAuthorPress,
  onLikeChange,
  showDelete = false,
  onDelete,
}) {
  const [likeCount, setLikeCount] = useState(post.like_count || 0);
  const [liked, setLiked] = useState(post.user_liked || false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setLikeCount(post.like_count || 0);
    setLiked(post.user_liked || false);
  }, [post.id, post.like_count, post.user_liked]);

  const handleLike = async () => {
    if (!currentUserId) {
      Alert.alert('Sign in required', 'Please sign in to like posts.');
      return;
    }

    if (busy) return;

    setBusy(true);

    if (liked) {
      const { error } = await supabase
        .from('likes')
        .delete()
        .match({
          post_id: post.id,
          user_id: currentUserId,
        });

      if (!error) {
        setLiked(false);
        setLikeCount((count) => Math.max(0, count - 1));

        if (onLikeChange) {
          onLikeChange(post.id, false);
        }
      } else {
        Alert.alert('Like failed', error.message);
      }
    } else {
      const { error } = await supabase.from('likes').insert({
        post_id: post.id,
        user_id: currentUserId,
      });

      if (!error) {
        setLiked(true);
        setLikeCount((count) => count + 1);

        if (onLikeChange) {
          onLikeChange(post.id, true);
        }
      } else {
        Alert.alert('Like failed', error.message);
      }
    }

    setBusy(false);
  };

  const handleDeletePress = () => {
    if (!onDelete) return;

    Alert.alert(
      'Delete Post',
      'Are you sure you want to delete this post? This cannot be undone.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => onDelete(post.id),
        },
      ]
    );
  };

  const formattedDate = post.created_at
    ? new Date(post.created_at).toLocaleDateString()
    : '';

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.9}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={onAuthorPress}
          disabled={!onAuthorPress}
          style={styles.authorRow}
        >
          <Avatar
            name={post.author_name || 'User'}
            imageUrl={post.author_avatar || ''}
            size={42}
          />

          <View style={styles.authorTextWrap}>
            <Text style={styles.name}>{post.author_name || 'User'}</Text>
            <Text style={styles.time}>{formattedDate}</Text>
          </View>
        </TouchableOpacity>

        <View style={styles.headerRight}>
          {post.type === 'staff' && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>Staff</Text>
            </View>
          )}

          {showDelete && (
            <TouchableOpacity style={styles.deleteBtn} onPress={handleDeletePress}>
              <Ionicons name="trash-outline" size={17} color="#B00020" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <Text style={styles.body}>{cleanText(post.body)}</Text>

      <SafePostImage imageUrl={post.image_url} />

      <View style={styles.actions}>
        <TouchableOpacity style={styles.actionBtn} onPress={handleLike} disabled={busy}>
          <Ionicons
            name={liked ? 'heart' : 'heart-outline'}
            size={16}
            color={liked ? '#8B4513' : '#aaa'}
          />

          <Text style={styles.actionText}>{likeCount}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionBtn} onPress={onPress}>
          <Ionicons name="chatbubble-outline" size={16} color="#aaa" />
          <Text style={styles.actionText}>Reply</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 0.5,
    borderColor: '#DEB887',
    borderLeftWidth: 3,
    borderLeftColor: '#8B4513',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  authorTextWrap: {
    marginLeft: 10,
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  name: {
    fontSize: 14,
    fontWeight: '700',
    color: '#5C3317',
  },
  time: {
    fontSize: 12,
    color: '#aaa',
    marginTop: 2,
  },
  badge: {
    backgroundColor: '#FAF0E6',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 0.5,
    borderColor: '#DEB887',
  },
  badgeText: {
    fontSize: 11,
    color: '#8B4513',
    fontWeight: '700',
  },
  deleteBtn: {
    backgroundColor: '#FFF1F1',
    borderRadius: 14,
    padding: 6,
    borderWidth: 0.5,
    borderColor: '#F2B8B5',
  },
  body: {
    fontSize: 14,
    color: '#444',
    lineHeight: 22,
    marginBottom: 12,
  },
  postImage: {
    width: '100%',
    height: 190,
    borderRadius: 12,
    marginBottom: 12,
    backgroundColor: '#F5E6D0',
  },
  actions: {
    flexDirection: 'row',
    gap: 18,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionText: {
    fontSize: 12,
    color: '#aaa',
  },
});
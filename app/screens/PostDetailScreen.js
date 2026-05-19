import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Alert,
  Keyboard,
} from 'react-native';
import { supabase } from '../../supabase';
import PostCard from '../components/PostCard';
import Avatar from '../components/Avatar';

const addLikeDataToPost = async (post, userId) => {
  const { data: likes } = await supabase
    .from('likes')
    .select('post_id, user_id')
    .eq('post_id', post.id);

  return {
    ...post,
    like_count: likes?.length || 0,
    user_liked: userId ? likes?.some((like) => like.user_id === userId) : false,
  };
};

export default function PostDetailScreen({ route, navigation }) {
  const { post } = route.params;

  const [currentPost, setCurrentPost] = useState(post);
  const [replies, setReplies] = useState([]);
  const [text, setText] = useState('');
  const [session, setSession] = useState(null);
  const [sending, setSending] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    loadScreen();
  }, [post.id]);

  const loadScreen = async () => {
    setStatusMessage('Loading replies...');

    const {
      data: { session },
    } = await supabase.auth.getSession();

    setSession(session);

    const postWithLikes = await addLikeDataToPost(post, session?.user?.id || null);
    setCurrentPost(postWithLikes);

    await fetchReplies();

    setStatusMessage('');
  };

  const fetchReplies = async () => {
    const { data, error } = await supabase
      .from('replies')
      .select('*')
      .eq('post_id', post.id)
      .order('created_at', { ascending: true });

    if (error) {
      setStatusMessage(`Error loading replies: ${error.message}`);
      Alert.alert('Error loading replies', error.message);
      return;
    }

    setReplies(data || []);
  };

  const openAuthorProfile = () => {
    if (!currentPost?.author_id) return;

    if (session?.user?.id && currentPost.author_id === session.user.id) {
      navigation.navigate('Main', { screen: 'Profile' });
      return;
    }

    navigation.navigate('UserProfile', {
      userId: currentPost.author_id,
    });
  };

  const sendReply = async () => {
    const replyBody = text.trim();

    if (!replyBody) {
      setStatusMessage('Please type a reply first.');
      return;
    }

    if (sending) return;

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.user?.id) {
      Alert.alert('Sign in required', 'Please sign in to reply.');
      return;
    }

    const authorName =
      session.user.user_metadata?.name ||
      session.user.email?.split('@')[0] ||
      'User';

    setSending(true);
    setStatusMessage('Saving reply...');

    const { error } = await supabase.from('replies').insert({
      post_id: post.id,
      author_id: session.user.id,
      author_name: authorName,
      body: replyBody,
    });

    if (error) {
      setSending(false);
      setStatusMessage(`Reply failed: ${error.message}`);
      Alert.alert('Reply failed', error.message);
      return;
    }

    setText('');
    Keyboard.dismiss();

    await fetchReplies();

    setSending(false);
    setStatusMessage('Reply added.');
  };

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Discussion</Text>

        <View style={{ width: 50 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="always"
      >
        <PostCard
          post={currentPost}
          currentUserId={session?.user?.id}
          onPress={() => {}}
          onAuthorPress={openAuthorProfile}
        />

        <Text style={styles.repliesTitle}>Comments</Text>

        {replies.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>No comments yet. Be the first to reply.</Text>
          </View>
        ) : (
          replies.map((reply) => (
            <View key={String(reply.id)} style={styles.reply}>
              <Avatar name={reply.author_name || 'User'} size={30} />

              <View style={styles.replyBody}>
                <Text style={styles.replyName}>{reply.author_name || 'User'}</Text>
                <Text style={styles.replyText}>{reply.body}</Text>
              </View>
            </View>
          ))
        )}

        {statusMessage ? (
          <Text style={styles.statusText}>{statusMessage}</Text>
        ) : null}
      </ScrollView>

      <View style={styles.compose}>
        {!session ? (
          <TouchableOpacity
            style={styles.signInReply}
            onPress={() => navigation.navigate('SignIn')}
          >
            <Text style={styles.signInReplyText}>Sign in to reply</Text>
          </TouchableOpacity>
        ) : (
          <>
            <TextInput
              style={styles.input}
              value={text}
              onChangeText={(value) => {
                setText(value);
                if (statusMessage) setStatusMessage('');
              }}
              placeholder="Write a reply..."
              placeholderTextColor="#aaa"
              autoCorrect={false}
              spellCheck={false}
              autoComplete="off"
              textContentType="none"
              importantForAutofill="no"
              autoCapitalize="none"
              returnKeyType="send"
              onSubmitEditing={sendReply}
            />

            <TouchableOpacity
              style={[
                styles.sendBtn,
                (!text.trim() || sending) && styles.sendBtnDisabled,
              ]}
              onPress={sendReply}
              disabled={!text.trim() || sending}
            >
              <Text style={styles.sendText}>{sending ? '...' : '↑'}</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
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
    paddingHorizontal: 16,
    paddingBottom: 14,
    paddingTop: Platform.OS === 'android' ? 46 : 54,
    borderBottomWidth: 0.5,
    borderBottomColor: '#DEB887',
    backgroundColor: '#FDF8F2',
  },
  back: {
    color: '#8B4513',
    fontSize: 15,
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#5C3317',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 24,
  },
  repliesTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#5C3317',
    marginBottom: 12,
    marginTop: 6,
  },
  emptyBox: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 14,
    borderWidth: 0.5,
    borderColor: '#DEB887',
    marginBottom: 10,
  },
  emptyText: {
    color: '#aaa',
    fontSize: 13,
    textAlign: 'center',
  },
  reply: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  replyBody: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 10,
    borderWidth: 0.5,
    borderColor: '#DEB887',
  },
  replyName: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#5C3317',
    marginBottom: 2,
  },
  replyText: {
    fontSize: 13,
    color: '#444',
    lineHeight: 18,
  },
  statusText: {
    fontSize: 12,
    color: '#8B4513',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 8,
  },
  compose: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'android' ? 14 : 28,
    borderTopWidth: 0.5,
    borderTopColor: '#DEB887',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FDF8F2',
  },
  input: {
    flex: 1,
    minHeight: 44,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#DEB887',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    color: '#333',
  },
  sendBtn: {
    backgroundColor: '#8B4513',
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.45,
  },
  sendText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: -2,
  },
  signInReply: {
    flex: 1,
    backgroundColor: '#8B4513',
    borderRadius: 22,
    paddingVertical: 13,
    alignItems: 'center',
  },
  signInReplyText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
});
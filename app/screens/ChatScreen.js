import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
  Keyboard,
} from 'react-native';
import { supabase } from '../../supabase';

export default function ChatScreen({ route, navigation }) {
  const { convoId, name, otherUserId: routeOtherUserId } = route.params;

  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [session, setSession] = useState(null);
  const [otherUserId, setOtherUserId] = useState(routeOtherUserId || null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const flatRef = useRef(null);

  useEffect(() => {
    loadChat();

    const channel = supabase
      .channel(`chat-${convoId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${convoId}`,
        },
        (payload) => {
          setMessages((prev) => {
            const exists = prev.some((message) => message.id === payload.new.id);

            if (exists) return prev;

            return [...prev, payload.new];
          });

          setTimeout(() => {
            flatRef.current?.scrollToEnd({ animated: true });
          }, 100);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [convoId]);

  const loadChat = async () => {
    setLoading(true);

    const {
      data: { session },
    } = await supabase.auth.getSession();

    setSession(session);

    if (!session?.user?.id) {
      setLoading(false);
      return;
    }

    const resolvedOtherUserId = await resolveOtherUserId(session.user.id);

    if (resolvedOtherUserId) {
      setOtherUserId(resolvedOtherUserId);
    }

    await fetchMessages();

    setLoading(false);
  };

  const resolveOtherUserId = async (currentUserId) => {
    if (routeOtherUserId) {
      return routeOtherUserId;
    }

    const { data, error } = await supabase
      .from('conversations')
      .select('*')
      .eq('id', convoId)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return data.user_one_id === currentUserId ? data.user_two_id : data.user_one_id;
  };

  const fetchMessages = async () => {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', convoId)
      .order('created_at', { ascending: true });

    if (error) {
      Alert.alert('Error loading messages', error.message);
      return;
    }

    setMessages(data || []);

    setTimeout(() => {
      flatRef.current?.scrollToEnd({ animated: false });
    }, 100);
  };

  const openOtherUserProfile = () => {
    if (!otherUserId) return;

    navigation.navigate('UserProfile', {
      userId: otherUserId,
    });
  };

  const sendMessage = async () => {
    const body = text.trim();

    if (!body) return;

    if (!session?.user?.id) {
      Alert.alert('Sign in required', 'Please sign in to send messages.');
      return;
    }

    if (!otherUserId) {
      Alert.alert('Chat error', 'Could not find the other user in this chat.');
      return;
    }

    const senderName =
      session.user.user_metadata?.name ||
      session.user.email?.split('@')[0] ||
      'User';

    const messageBody = body;

    setSending(true);
    setText('');

    const { data, error } = await supabase
      .from('messages')
      .insert({
        conversation_id: convoId,
        sender_id: session.user.id,
        sender_name: senderName,
        body: messageBody,
      })
      .select()
      .single();

    if (error) {
      setText(messageBody);
      Alert.alert('Message failed', error.message);
      setSending(false);
      return;
    }

    if (data) {
      setMessages((prev) => {
        const exists = prev.some((message) => message.id === data.id);

        if (exists) return prev;

        return [...prev, data];
      });

      setTimeout(() => {
        flatRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }

    Keyboard.dismiss();
    setSending(false);
  };

  const renderItem = ({ item }) => {
    const isMine = item.sender_id === session?.user?.id;

    return (
      <View style={[styles.bubble, isMine ? styles.bubbleOut : styles.bubbleIn]}>
        {!isMine && item.sender_name ? (
          <Text style={styles.sender}>{item.sender_name}</Text>
        ) : null}

        <Text style={[styles.bubbleText, isMine ? styles.bubbleTextOut : styles.bubbleTextIn]}>
          {item.body}
        </Text>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#8B4513" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>← Back</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={openOtherUserProfile} disabled={!otherUserId}>
          <Text style={styles.title}>{name}</Text>
          <Text style={styles.profileHint}>View profile</Text>
        </TouchableOpacity>

        <View style={{ width: 50 }} />
      </View>

      <FlatList
        ref={flatRef}
        data={messages}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={{ padding: 16, gap: 8 }}
        onContentSizeChange={() => flatRef.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={
          <Text style={styles.empty}>No messages yet. Start the conversation.</Text>
        }
      />

      <View style={styles.compose}>
        <TextInput
        style={styles.input}
        value={text}
        onChangeText={setText}
        placeholder="Type a message..."
        placeholderTextColor="#aaa"
        editable={!sending}
        returnKeyType="send"
        onSubmitEditing={sendMessage}

        autoCorrect={false}
        spellCheck={false}
        autoComplete="off"
        textContentType="none"
        importantForAutofill="no"
        autoCapitalize="sentences"
        keyboardType="default"
        disableFullscreenUI
        />

        <TouchableOpacity
          style={[
            styles.sendBtn,
            (sending || !text.trim()) && styles.sendBtnDisabled,
          ]}
          onPress={sendMessage}
          disabled={sending || !text.trim()}
        >
          <Text style={styles.sendText}>{sending ? '...' : '↑'}</Text>
        </TouchableOpacity>
      </View>
    </View>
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
    textAlign: 'center',
  },
  profileHint: {
    color: '#aaa',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 2,
  },
  bubble: {
    maxWidth: '78%',
    borderRadius: 14,
    padding: 10,
    paddingHorizontal: 14,
  },
  bubbleOut: {
    backgroundColor: '#8B4513',
    alignSelf: 'flex-end',
    borderBottomRightRadius: 2,
  },
  bubbleIn: {
    backgroundColor: '#fff',
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 2,
    borderWidth: 0.5,
    borderColor: '#DEB887',
  },
  sender: {
    fontSize: 11,
    color: '#8B4513',
    fontWeight: '600',
    marginBottom: 2,
  },
  bubbleText: {
    fontSize: 14,
    lineHeight: 20,
  },
  bubbleTextOut: {
    color: '#fff',
  },
  bubbleTextIn: {
    color: '#333',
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
  empty: {
    textAlign: 'center',
    color: '#aaa',
    marginTop: 40,
    fontSize: 14,
  },
});
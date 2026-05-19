import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  TextInput,
  Keyboard,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../supabase';
import Avatar from '../components/Avatar';

export default function MessagesScreen({ navigation }) {
  const [session, setSession] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchVisible, setSearchVisible] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      loadMessagesScreen();
    });

    loadMessagesScreen();

    return unsubscribe;
  }, [navigation]);

  const loadMessagesScreen = async () => {
    setLoading(true);

    const {
      data: { session },
    } = await supabase.auth.getSession();

    setSession(session);

    if (!session?.user?.id) {
      setLoading(false);
      return;
    }

    const uid = session.user.id;

    const { data: conversationRows, error } = await supabase
      .from('conversations')
      .select('*')
      .or(`user_one_id.eq.${uid},user_two_id.eq.${uid}`)
      .order('created_at', { ascending: false });

    if (error) {
      Alert.alert('Messages error', error.message);
      setLoading(false);
      return;
    }

    const enriched = await Promise.all(
      (conversationRows || []).map(async (conversation) => {
        const otherUserId =
          conversation.user_one_id === uid
            ? conversation.user_two_id
            : conversation.user_one_id;

        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', otherUserId)
          .maybeSingle();

        const { data: lastMessages } = await supabase
          .from('messages')
          .select('*')
          .eq('conversation_id', conversation.id)
          .order('created_at', { ascending: false })
          .limit(1);

        return {
          ...conversation,
          otherUserId,
          otherUser: profile,
          lastMessage: lastMessages?.[0] || null,
        };
      })
    );

    setConversations(enriched);
    setLoading(false);
  };

  const openSearch = () => {
    if (!session?.user?.id) {
      Alert.alert('Sign in required', 'Please sign in to search users.');
      return;
    }

    setSearchVisible(true);
    setSearchText('');
    setSearchResults([]);
  };

  const closeSearch = () => {
    setSearchVisible(false);
    setSearchText('');
    setSearchResults([]);
    Keyboard.dismiss();
  };

  const searchUsers = async (value) => {
    setSearchText(value);

    const query = value.trim();

    if (query.length < 1) {
      setSearchResults([]);
      return;
    }

    setSearching(true);

    const { data, error } = await supabase
      .from('profiles')
      .select('id, name, email, avatar_url, bio, is_staff')
      .or(`name.ilike.%${query}%,email.ilike.%${query}%`)
      .neq('id', session?.user?.id)
      .limit(20);

    if (error) {
      Alert.alert('Search error', error.message);
      setSearchResults([]);
      setSearching(false);
      return;
    }

    setSearchResults(data || []);
    setSearching(false);
  };

  const openUserProfile = (userId) => {
    closeSearch();

    navigation.navigate('UserProfile', {
      userId,
    });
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
        <Text style={styles.lockIcon}>💬</Text>
        <Text style={styles.lockTitle}>Messages</Text>
        <Text style={styles.lockSub}>Sign in to message other community members.</Text>

        <TouchableOpacity
          style={styles.signInBtn}
          onPress={() => navigation.navigate('SignIn')}
        >
          <Text style={styles.signInText}>Sign In</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.header}>Messages</Text>
      </View>

      <FlatList
        data={conversations}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 96 }}
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              No chats yet. Tap the search button to find users and open their profile.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const user = item.otherUser;

          return (
            <TouchableOpacity
              style={styles.row}
              activeOpacity={0.85}
              onPress={() =>
                navigation.navigate('Chat', {
                  convoId: item.id,
                  name: user?.name || 'Chat',
                  otherUserId: item.otherUserId,
                })
              }
            >
              <Avatar
                name={user?.name || 'User'}
                imageUrl={user?.avatar_url || ''}
                size={44}
              />

              <View style={styles.rowText}>
                <Text style={styles.name}>{user?.name || 'User'}</Text>
                <Text style={styles.lastMessage} numberOfLines={1}>
                  {item.lastMessage?.body || 'Start the conversation'}
                </Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      <TouchableOpacity
        style={styles.floatingSearchBtn}
        onPress={openSearch}
        activeOpacity={0.85}
      >
        <Ionicons name="search" size={24} color="#fff" />
      </TouchableOpacity>

      <Modal visible={searchVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Search Users</Text>

              <TouchableOpacity onPress={closeSearch}>
                <Text style={styles.closeText}>Close</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.searchInputWrap}>
              <Ionicons name="search-outline" size={18} color="#aaa" />

              <TextInput
                style={styles.searchInput}
                value={searchText}
                onChangeText={searchUsers}
                placeholder="Search by name or email..."
                placeholderTextColor="#aaa"
                autoCorrect={false}
                spellCheck={false}
                autoComplete="off"
                textContentType="none"
                importantForAutofill="no"
              />
            </View>

            {searching ? (
              <ActivityIndicator color="#8B4513" style={{ marginTop: 20 }} />
            ) : searchText.trim().length > 0 && searchResults.length === 0 ? (
              <View style={styles.searchEmptyCard}>
                <Text style={styles.searchEmptyText}>No users found.</Text>
              </View>
            ) : (
              <FlatList
                data={searchResults}
                keyExtractor={(item) => item.id}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: 20 }}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.userRow}
                    activeOpacity={0.85}
                    onPress={() => openUserProfile(item.id)}
                  >
                    <Avatar
                      name={item.name || 'User'}
                      imageUrl={item.avatar_url || ''}
                      size={44}
                    />

                    <View style={styles.userInfo}>
                      <View style={styles.userNameRow}>
                        <Text style={styles.userName}>{item.name || 'User'}</Text>

                        {item.is_staff && (
                          <View style={styles.staffBadge}>
                            <Text style={styles.staffBadgeText}>Staff</Text>
                          </View>
                        )}
                      </View>

                      <Text style={styles.userEmail}>{item.email}</Text>

                      {item.bio ? (
                        <Text style={styles.userBio} numberOfLines={1}>
                          {item.bio}
                        </Text>
                      ) : null}
                    </View>

                    <Ionicons name="chevron-forward" size={18} color="#aaa" />
                  </TouchableOpacity>
                )}
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FDF8F2',
  },
  headerRow: {
    paddingHorizontal: 20,
    paddingTop: 34,
    paddingBottom: 10,
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#5C3317',
  },
  floatingSearchBtn: {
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
  center: {
    flex: 1,
    backgroundColor: '#FDF8F2',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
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
  row: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 0.5,
    borderColor: '#DEB887',
  },
  rowText: {
    marginLeft: 12,
    flex: 1,
  },
  name: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#5C3317',
    marginBottom: 4,
  },
  lastMessage: {
    fontSize: 13,
    color: '#aaa',
  },
  emptyCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 18,
    borderWidth: 0.5,
    borderColor: '#DEB887',
    marginTop: 20,
  },
  emptyText: {
    color: '#aaa',
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 20,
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
    padding: 20,
    maxHeight: '82%',
    borderWidth: 0.5,
    borderColor: '#DEB887',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#5C3317',
  },
  closeText: {
    color: '#8B4513',
    fontWeight: '600',
    fontSize: 14,
  },
  searchInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DEB887',
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    fontSize: 14,
    color: '#333',
  },
  searchEmptyCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 18,
    borderWidth: 0.5,
    borderColor: '#DEB887',
    marginTop: 10,
  },
  searchEmptyText: {
    color: '#aaa',
    textAlign: 'center',
    fontSize: 13,
  },
  userRow: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 0.5,
    borderColor: '#DEB887',
  },
  userInfo: {
    marginLeft: 12,
    flex: 1,
  },
  userNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  userName: {
    fontSize: 15,
    color: '#5C3317',
    fontWeight: 'bold',
  },
  userEmail: {
    fontSize: 12,
    color: '#aaa',
    marginBottom: 2,
  },
  userBio: {
    fontSize: 12,
    color: '#777',
  },
  staffBadge: {
    backgroundColor: '#FAF0E6',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 0.5,
    borderColor: '#DEB887',
  },
  staffBadgeText: {
    color: '#8B4513',
    fontSize: 10,
    fontWeight: '700',
  },
});
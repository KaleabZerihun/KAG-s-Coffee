import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Avatar from './Avatar';

export default function UserRow({ user, onPress, actionLabel, onAction, actionActive }) {
  return (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.8}>
      <Avatar name={user.name} imageUrl={user.avatar_url} size={44} />
      <View style={styles.info}>
        <Text style={styles.name}>{user.name}</Text>
        {user.bio ? <Text style={styles.bio} numberOfLines={1}>{user.bio}</Text> : null}
      </View>
      {actionLabel && (
        <TouchableOpacity
          style={[styles.actionBtn, actionActive && styles.actionBtnActive]}
          onPress={onAction}
        >
          <Text style={[styles.actionText, actionActive && styles.actionTextActive]}>
            {actionLabel}
          </Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center',
    padding: 14, borderBottomWidth: 0.5, borderBottomColor: '#DEB887',
  },
  info: { flex: 1, marginLeft: 12 },
  name: { fontSize: 14, fontWeight: '600', color: '#5C3317' },
  bio: { fontSize: 12, color: '#aaa', marginTop: 2 },
  actionBtn: {
    borderWidth: 1, borderColor: '#8B4513', borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 6,
  },
  actionBtnActive: { backgroundColor: '#8B4513' },
  actionText: { fontSize: 12, color: '#8B4513', fontWeight: '600' },
  actionTextActive: { color: '#fff' },
});
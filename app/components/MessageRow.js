import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Avatar from './Avatar';

export default function MessageRow({ name, lastMessage, time, onPress }) {
  return (
    <TouchableOpacity style={styles.row} onPress={onPress}>
      <Avatar name={name} size={44} />
      <View style={styles.info}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.last} numberOfLines={1}>{lastMessage}</Text>
      </View>
      <Text style={styles.time}>{time}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', padding: 14, borderBottomWidth: 0.5, borderBottomColor: '#DEB887' },
  info: { flex: 1, marginLeft: 12 },
  name: { fontSize: 14, fontWeight: '600', color: '#5C3317' },
  last: { fontSize: 12, color: '#aaa', marginTop: 2 },
  time: { fontSize: 11, color: '#aaa' },
});
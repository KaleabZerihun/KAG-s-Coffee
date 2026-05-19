import React, { useState } from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';

const getInitials = (name) => {
  if (!name) return 'U';

  const parts = name.trim().split(' ');

  if (parts.length === 1) {
    return parts[0].charAt(0).toUpperCase();
  }

  return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
};

export default function Avatar({ name = 'User', imageUrl = '', size = 40 }) {
  const [imageFailed, setImageFailed] = useState(false);

  const validImageUrl =
    typeof imageUrl === 'string' &&
    imageUrl.trim() !== '' &&
    !imageFailed;

  if (validImageUrl) {
    return (
      <Image
        source={{ uri: imageUrl.trim() }}
        style={[
          styles.avatar,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
          },
        ]}
        onError={() => setImageFailed(true)}
      />
    );
  }

  return (
    <View
      style={[
        styles.fallbackAvatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
      ]}
    >
      <Text
        style={[
          styles.initials,
          {
            fontSize: size * 0.34,
          },
        ]}
      >
        {getInitials(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    backgroundColor: '#E8C18C',
  },
  fallbackAvatar: {
    backgroundColor: '#E8C18C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: '#8B4513',
    fontWeight: 'bold',
  },
});
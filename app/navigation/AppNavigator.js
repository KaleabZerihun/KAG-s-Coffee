import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet } from 'react-native';
import {
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../supabase';

import SplashScreen from '../screens/SplashScreen';
import SignInScreen from '../screens/SignInScreen';
import CreateAccountScreen from '../screens/CreateAccountScreen';
import HomeScreen from '../screens/HomeScreen';
import BlogScreen from '../screens/BlogScreen';
import CommunityScreen from '../screens/CommunityScreen';
import MessagesScreen from '../screens/MessagesScreen';
import ChatScreen from '../screens/ChatScreen';
import ProfileScreen from '../screens/ProfileScreen';
import PostDetailScreen from '../screens/PostDetailScreen';
import NewDiscussionScreen from '../screens/NewDiscussionScreen';
import FollowingScreen from '../screens/FollowingScreen';
import FollowersScreen from '../screens/FollowersScreen';
import UserProfileScreen from '../screens/UserProfileScreen';
import MyPostsScreen from '../screens/MyPostsScreen';

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

const navigationRef = createNavigationContainerRef();

const BROWN = '#8B4513';
const TOP_SCREEN_PADDING = Platform.OS === 'android' ? 60 : 0;

function resetTo(routeName) {
  if (navigationRef.isReady()) {
    navigationRef.reset({
      index: 0,
      routes: [{ name: routeName }],
    });
  }
}

function TabNavigator() {
  return (
    <Tab.Navigator
      sceneContainerStyle={styles.tabScene}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: BROWN,
        tabBarInactiveTintColor: '#aaa',
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabBarLabel,
        tabBarIcon: ({ color, size }) => {
          const icons = {
            Home: 'home-outline',
            Blog: 'newspaper-outline',
            Community: 'people-outline',
            Messages: 'chatbubble-outline',
            Profile: 'person-outline',
          };

          return <Ionicons name={icons[route.name]} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Blog" component={BlogScreen} />
      <Tab.Screen name="Community" component={CommunityScreen} />
      <Tab.Screen name="Messages" component={MessagesScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const [session, setSession] = useState(undefined);
  const [isGuest, setIsGuest] = useState(false);

  useEffect(() => {
    const loadSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      setSession(session ?? null);
    };

    loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession ?? null);

      if (newSession) {
        setIsGuest(false);
        setTimeout(() => resetTo('Main'), 0);
      } else {
        setIsGuest(false);
        setTimeout(() => resetTo('SignIn'), 0);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  if (session === undefined) {
    return null;
  }

  const handleGuest = () => {
    setIsGuest(true);
    resetTo('Main');
  };

  const handleSignedIn = (newSession) => {
    setSession(newSession);
    setIsGuest(false);
    resetTo('Main');
  };

  const initialRouteName = session || isGuest ? 'Main' : 'Splash';

  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator
        initialRouteName={initialRouteName}
        screenOptions={{
          headerShown: false,
          cardStyle: styles.stackCard,
        }}
      >
        <Stack.Screen name="Splash">
          {(props) => <SplashScreen {...props} onGuest={handleGuest} />}
        </Stack.Screen>

        <Stack.Screen name="SignIn">
          {(props) => (
            <SignInScreen
              {...props}
              onGuest={handleGuest}
              onSignedIn={handleSignedIn}
            />
          )}
        </Stack.Screen>

        <Stack.Screen name="CreateAccount">
          {(props) => (
            <CreateAccountScreen
              {...props}
              onGuest={handleGuest}
              onSignedIn={handleSignedIn}
            />
          )}
        </Stack.Screen>

        <Stack.Screen name="Main" component={TabNavigator} />
        <Stack.Screen name="Chat" component={ChatScreen} />
        <Stack.Screen name="PostDetail" component={PostDetailScreen} />
        <Stack.Screen name="NewDiscussion" component={NewDiscussionScreen} />
        <Stack.Screen name="Following" component={FollowingScreen} />
        <Stack.Screen name="Followers" component={FollowersScreen} />
        <Stack.Screen name="UserProfile" component={UserProfileScreen} />
        <Stack.Screen name="MyPosts" component={MyPostsScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  tabScene: {
    backgroundColor: '#FDF8F2',
    paddingTop: TOP_SCREEN_PADDING,
  },
  stackCard: {
    backgroundColor: '#FDF8F2',
  },
  tabBar: {
    borderTopColor: '#DEB887',
    backgroundColor: '#FDF8F2',
    height: Platform.OS === 'android' ? 70 : 82,
    paddingTop: 6,
    paddingBottom: Platform.OS === 'android' ? 10 : 24,
  },
  tabBarLabel: {
    fontSize: 11,
    marginBottom: 2,
  },
});
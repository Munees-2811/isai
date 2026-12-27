import { MiniPlayer } from '@/components/player';
import { Colors, Layout, Typography } from '@/constants';
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const tabHeight = Layout.tabBarHeight + insets.bottom;

  return (
    <View style={styles.root}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: Colors.greenLight,
          tabBarInactiveTintColor: Colors.textMuted,
          tabBarLabelStyle: {
            fontSize: Typography.size.xs,
            fontWeight: Typography.weight.semibold,
            marginBottom: 4,
          },
          tabBarStyle: {
            backgroundColor: '#0D0D12',
            borderTopColor: Colors.border,
            borderTopWidth: 1,
            height: tabHeight,
            paddingTop: 8,
            paddingBottom: Math.max(insets.bottom, 8),
          },
        }}>
        <Tabs.Screen
          name="home"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'home' : 'home-outline'}
                size={23}
                color={typeof color === 'string' ? color : Colors.textMuted}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="search"
          options={{
            title: 'Search',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'search' : 'search-outline'}
                size={23}
                color={typeof color === 'string' ? color : Colors.textMuted}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="library"
          options={{
            title: 'Library',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'library' : 'library-outline'}
                size={23}
                color={typeof color === 'string' ? color : Colors.textMuted}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'person' : 'person-outline'}
                size={23}
                color={typeof color === 'string' ? color : Colors.textMuted}
              />
            ),
          }}
        />
      </Tabs>

      <View
        style={[
          styles.miniPlayerSlot,
          { bottom: tabHeight + 2 },
        ]}>
        <MiniPlayer />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  miniPlayerSlot: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
});

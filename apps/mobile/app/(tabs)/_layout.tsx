import { Tabs } from 'expo-router';
import { StyleSheet } from 'react-native';
import { accent, colors } from '../../src/theme';
import { BookmarkSimple, ChatCircleDots, FileText, House, ChartLineUp } from '../../src/ui/icons';

const icon = (Icon: typeof House) => ({ focused }: { focused: boolean }) => (
  <Icon size={24} color={focused ? accent.main : colors.textFaint} weight={focused ? 'fill' : 'regular'} />
);

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: accent.main,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600', marginTop: 2 },
        tabBarStyle: { backgroundColor: colors.bg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, elevation: 0 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: '홈', tabBarIcon: icon(House) }} />
      <Tabs.Screen name="discover" options={{ title: '뉴스', tabBarIcon: icon(FileText) }} />
      <Tabs.Screen name="character-chat" options={{ title: '에디터 톡', tabBarIcon: icon(ChatCircleDots) }} />
      <Tabs.Screen name="mylens" options={{ title: 'MY LENS', tabBarIcon: icon(ChartLineUp) }} />
      <Tabs.Screen name="me" options={{ title: '보관함', tabBarIcon: icon(BookmarkSimple) }} />
    </Tabs>
  );
}

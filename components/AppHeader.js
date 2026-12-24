import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../lib/ThemeContext';
import { useI18n } from '../lib/i18n';
import Icon from './Icon';

// Логотип: слово VMESTE.
export function VmesteLogo() {
  const { colors } = useTheme();
  return (
    <View style={styles.logo} accessibilityRole="header" accessibilityLabel="VMESTE">
      <Text style={[styles.logoText, { color: colors.text }]} maxFontSizeMultiplier={1.3}>VMESTE</Text>
    </View>
  );
}

function Badge({ count, colors }) {
  if (!(count > 0)) return null;
  return (
    <View style={[styles.badge, { backgroundColor: colors.accent, borderColor: colors.background }]}>
      <Text style={styles.badgeText} maxFontSizeMultiplier={1.2}>{count > 99 ? '99+' : count}</Text>
    </View>
  );
}

// Компактная шапка: логотип слева; справа поиск (если передан), уведомления, сообщения.
export default function AppHeader({ onOpenSearch, onOpenNotifications, onOpenMessages, unreadCount = 0, messagesCount = 0 }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: 6 + insets.top, backgroundColor: colors.background }]}>
      <VmesteLogo />
      <View style={styles.actions}>
        {onOpenSearch ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('home.search')} style={styles.action} onPress={onOpenSearch} hitSlop={4}>
            <Icon name="search" size={24} color={colors.text} />
          </Pressable>
        ) : null}
        {onOpenNotifications ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={unreadCount > 0 ? `${t('home.notifications')}: ${unreadCount}` : t('home.notifications')}
            style={styles.action}
            onPress={onOpenNotifications}
            hitSlop={4}
          >
            <Icon name="bell" size={24} color={colors.text} />
            <Badge count={unreadCount} colors={colors} />
          </Pressable>
        ) : null}
        {onOpenMessages ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={messagesCount > 0 ? `${t('home.messages')}: ${messagesCount}` : t('home.messages')}
            style={styles.action}
            onPress={onOpenMessages}
            hitSlop={4}
          >
            <Icon name="message" size={24} color={colors.text} />
            <Badge count={messagesCount} colors={colors} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  logo: { flexDirection: 'row', alignItems: 'center' },
  logoText: { fontSize: 22, fontWeight: '800', letterSpacing: 0.5 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  action: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: 3,
    right: 1,
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    borderWidth: 2,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 10, fontWeight: '700', color: '#FFFFFF' },
});

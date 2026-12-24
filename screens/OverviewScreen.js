import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../lib/ThemeContext';
import { useI18n } from '../lib/i18n';
import Icon from '../components/Icon';
import AppHeader from '../components/AppHeader';

const ITEMS = [
  { id: 'resources', icon: 'book' },
  { id: 'immigration', icon: 'globe' },
  { id: 'networking', icon: 'users' },
];

export default function OverviewScreen({ onNavigate, onOpenNotifications, onOpenMessages, unreadCount, messagesCount }) {
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  return (
    <View style={styles.screen}>
      <AppHeader
        onOpenNotifications={onOpenNotifications}
        onOpenMessages={onOpenMessages}
        unreadCount={unreadCount}
        messagesCount={messagesCount}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={1.4}>{t('tabBar.overview')}</Text>
        {ITEMS.map((item) => {
          const title = t(`overview.${item.id}Title`);
          const subtitle = t(`overview.${item.id}`);
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`${title}. ${subtitle}`}
              testID={`overview-${item.id}`}
              onPress={() => onNavigate(item.id)}
              style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
            >
              <View style={styles.cardTop}>
                <View style={styles.iconTile}>
                  <Icon name={item.icon} size={30} color={colors.accent} />
                </View>
                <Icon name="chevron" size={22} color={colors.text} />
              </View>
              <Text style={styles.cardTitle} maxFontSizeMultiplier={1.5}>{title}</Text>
              <Text style={styles.cardSubtitle} maxFontSizeMultiplier={1.6}>{subtitle}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function createStyles(colors, isDark) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: {
      paddingHorizontal: 16,
      paddingBottom: 24,
      width: '100%',
      maxWidth: 760,
      alignSelf: 'center',
    },
    title: {
      fontSize: 34,
      fontWeight: '800',
      letterSpacing: -0.5,
      color: colors.text,
      marginTop: 4,
      marginBottom: 16,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.tileBorder,
      padding: 16,
      marginBottom: 12,
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0 : 0.05,
      shadowRadius: 8,
      elevation: isDark ? 0 : 2,
    },
    cardPressed: { opacity: 0.85 },
    cardTop: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      marginBottom: 10,
    },
    iconTile: {
      width: 60,
      height: 60,
      borderRadius: 14,
      backgroundColor: isDark ? '#C7D8FF' : colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardTitle: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 4 },
    cardSubtitle: { fontSize: 15, lineHeight: 21, color: colors.textSecondary },
  });
}

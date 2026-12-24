import OverviewBack from '../components/OverviewBack';
import Icon from '../components/Icon';
import { VmesteLogo } from '../components/AppHeader';
import { useMemo, useState } from 'react';
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { RESOURCE_CATEGORIES, RESOURCES } from '../data/resources';
import { localize, useI18n } from '../lib/i18n';
import { useTheme } from '../lib/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

function ServiceIcon({ item }) {
  const styles = useStyles();
  const [iconFailed, setIconFailed] = useState(false);

  return (
    <View
      style={[
        styles.serviceIcon,
        { backgroundColor: iconFailed ? item.brandColor : '#F8FAFC' },
      ]}
    >
      {!iconFailed ? (
        <Image
          source={{ uri: item.icon }}
          style={styles.serviceIconImage}
          resizeMode="cover"
          onError={() => setIconFailed(true)}
        />
      ) : (
        <Text style={styles.serviceIconFallback}>{item.fallback}</Text>
      )}
    </View>
  );
}

function ResourceCard({ item }) {
  const styles = useStyles();
  const { t, language } = useI18n();
  const openUrl = () => {
    Linking.openURL(item.url).catch(() => {});
  };

  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <ServiceIcon item={item} />
        <View style={styles.cardContent}>
          <Text style={styles.cardTitle}>{item.name}</Text>
          <Text style={styles.cardDescription}>{localize(item.description, language)}</Text>
        </View>
      </View>
      <Pressable
        style={({ pressed }) => [styles.cardButton, pressed && styles.cardButtonPressed]}
        onPress={openUrl}
      >
        <Text style={styles.cardButtonText}>{t('resources.goTo')}</Text>
      </Pressable>
    </View>
  );
}

const CATEGORY_ICONS = {
  banks: 'bank',
  transfers: 'transfer',
  installments: 'calendar',
  credit: 'report',
};

function CategoryTile({ category, selected, onPress }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { t, language } = useI18n();
  const label = localize(category.label, language);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={selected ? `${label}, ${t('resources.selected')}` : label}
      testID={`resources-tab-${category.id}`}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, selected && styles.tileActive, pressed && !selected && styles.tilePressed]}
    >
      {selected ? (
        <View style={styles.tileCheck} pointerEvents="none">
          <Icon name="check" size={20} color="#FFFFFF" />
        </View>
      ) : null}
      <Icon name={CATEGORY_ICONS[category.id] || 'grid'} size={40} color={selected ? '#FFFFFF' : colors.tabActive} />
      <Text style={[styles.tileText, selected && styles.tileTextActive]} maxFontSizeMultiplier={1.5}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function ResourcesScreen({ onBack }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { t, language } = useI18n();
  const [activeCategory, setActiveCategory] = useState(RESOURCE_CATEGORIES[0].id);

  const items = useMemo(
    () => RESOURCES[activeCategory] ?? [],
    [activeCategory],
  );
  const activeLabel = localize(
    RESOURCE_CATEGORIES.find((category) => category.id === activeCategory)?.label,
    language,
  );

  return (
    <View style={styles.container}>
      <View style={[styles.topRow, { paddingTop: 4 + insets.top }]}>
        <OverviewBack onPress={onBack} />
        <VmesteLogo />
      </View>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.screenTitle} accessibilityRole="header" maxFontSizeMultiplier={1.4}>{t('resources.title')}</Text>
        <Text style={styles.screenSubtitle} maxFontSizeMultiplier={1.5}>{t('resources.chooseCategory')}</Text>

        <View style={styles.grid}>
          {RESOURCE_CATEGORIES.map((category) => (
            <CategoryTile
              key={category.id}
              category={category}
              selected={activeCategory === category.id}
              onPress={() => setActiveCategory(category.id)}
            />
          ))}
        </View>

        <Text style={styles.sectionTitle} accessibilityRole="header" maxFontSizeMultiplier={1.4}>{activeLabel}</Text>
        <View style={styles.list}>
          {items.map((item) => (
            <ResourceCard key={item.id} item={item} />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function useStyles() {
  const { colors } = useTheme();
  return useMemo(() => createStyles(colors), [colors]);
}

function createStyles(colors) {
  return StyleSheet.create({
    container: {
      backgroundColor: colors.background,
      flex: 1,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      minHeight: 48,
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingBottom: 24,
      width: '100%',
      maxWidth: 760,
      alignSelf: 'center',
    },
    screenTitle: {
      fontSize: 34,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.5,
      marginTop: 2,
    },
    screenSubtitle: {
      fontSize: 17,
      fontWeight: '600',
      color: colors.text,
      marginTop: 4,
      marginBottom: 14,
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: 12,
      marginBottom: 22,
    },
    tile: {
      width: '48.5%',
      minHeight: 104,
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: colors.tileBorder,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 14,
      paddingHorizontal: 8,
      gap: 8,
    },
    tileActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    tilePressed: { opacity: 0.8 },
    tileCheck: { position: 'absolute', top: 8, right: 10 },
    tileText: {
      fontSize: 17,
      fontWeight: '700',
      color: colors.text,
      textAlign: 'center',
    },
    tileTextActive: { color: '#FFFFFF' },
    sectionTitle: {
      fontSize: 22,
      fontWeight: '800',
      color: colors.text,
      marginBottom: 12,
    },
    list: {
      gap: 12,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 16,
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 2,
    },
    cardTop: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginBottom: 14,
    },
    serviceIcon: {
      width: 56,
      height: 56,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 14,
      overflow: 'hidden',
    },
    serviceIconImage: {
      width: 56,
      height: 56,
    },
    serviceIconFallback: {
      fontSize: 16,
      fontWeight: '700',
      color: '#FFFFFF',
    },
    cardContent: {
      flex: 1,
      paddingTop: 2,
    },
    cardTitle: {
      fontSize: 17,
      fontWeight: '600',
      color: colors.text,
      marginBottom: 6,
    },
    cardDescription: {
      fontSize: 14,
      lineHeight: 20,
      color: colors.textSecondary,
    },
    cardButton: {
      backgroundColor: colors.accent,
      borderRadius: 12,
      paddingVertical: 12,
      alignItems: 'center',
    },
    cardButtonPressed: {
      opacity: 0.9,
    },
    cardButtonText: {
      fontSize: 15,
      fontWeight: '600',
      color: '#FFFFFF',
    },
  });
}

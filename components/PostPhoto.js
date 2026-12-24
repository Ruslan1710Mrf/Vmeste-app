import { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../lib/ThemeContext';
import { useI18n } from '../lib/i18n';
import Icon from './Icon';

const DEFAULT_RATIO = 4 / 3;
// Пропорции уже загруженных фото: при повторном показе рамка сразу нужной высоты.
const knownRatios = new Map();

function PhotoViewer({ uri, onClose }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <StatusBar style="light" />
      <View style={styles.viewer}>
        {/* Увеличение щипком работает на iOS; на Android фото просто на весь экран. */}
        <ScrollView
          style={styles.viewerScroll}
          minimumZoomScale={1}
          maximumZoomScale={4}
          centerContent
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
        >
          <Pressable testID="photo-viewer" accessible={false} onPress={onClose} style={{ width, height }}>
            <Image source={{ uri }} style={{ width, height }} resizeMode="contain" />
          </Pressable>
        </ScrollView>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('photo.close')}
          onPress={onClose}
          hitSlop={8}
          style={[styles.close, { top: insets.top + 8 }]}
        >
          <Icon name="close" size={24} color="#FFFFFF" />
        </Pressable>
      </View>
    </Modal>
  );
}

// Фото поста целиком, без обрезки; нажатие открывает его на весь экран.
// minRatio ограничивает высоту рамки в ленте: более высокое фото вписывается с полями.
export default function PostPhoto({ uri, style, minRatio = 0.4 }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const [, setMeasured] = useState(0);
  const [open, setOpen] = useState(false);
  const ratio = knownRatios.get(uri) ?? DEFAULT_RATIO;

  const applySize = (width, height) => {
    if (!(width > 0 && height > 0)) return;
    const next = width / height;
    if (knownRatios.get(uri) === next) return;
    knownRatios.set(uri, next);
    setMeasured(next);
  };

  const handleLoad = ({ nativeEvent }) => {
    const source = nativeEvent?.source;
    if (source?.width && source?.height) applySize(source.width, source.height);
    // В вебе событие приходит без размеров.
    else Image.getSize(uri, applySize, () => {});
  };

  return (
    <>
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel={t('photo.open')}
        testID="post-photo"
        onPress={() => setOpen(true)}
        style={[styles.frame, { backgroundColor: colors.surfaceMuted, aspectRatio: Math.max(ratio, minRatio) }, style]}
      >
        <Image source={{ uri }} style={styles.image} resizeMode="contain" onLoad={handleLoad} />
      </Pressable>
      {open ? <PhotoViewer uri={uri} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: 12, overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  viewer: { flex: 1, backgroundColor: '#000000' },
  viewerScroll: { flex: 1 },
  close: {
    position: 'absolute',
    right: 12,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const MAX_SIDE = 2048;

// Фото публикуется целиком, поэтому уменьшаем его: Storage принимает файлы до 5 МБ.
export async function preparePhoto({ uri, width = 0, height = 0 }) {
  const context = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > MAX_SIDE) {
    context.resize(width >= height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  }
  const image = await context.renderAsync();
  const result = await image.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  return result.uri;
}

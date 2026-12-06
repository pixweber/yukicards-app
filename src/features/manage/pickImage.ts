import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

export type ImageSourceKind = 'library' | 'camera';

export type PickResult =
    | { status: 'picked'; uri: string; width: number; height: number }
    | { status: 'canceled' }
    | { status: 'denied' }
    | { status: 'invalid' };

/** Larger pictures are scaled down: card images and covers never need more, and uploads stay small. */
export const MAX_IMAGE_SIDE = 1600;
/** The server's limit (CardImageStorage::accepts). */
export const MAX_IMAGE_BYTES = 5_000_000;

/**
 * The "Browse images" button of FlashcardEditor.vue / FeatureImageField.vue on a phone: the photo library
 * (the system picker needs no permission) or the camera. The picture is resized to MAX_IMAGE_SIDE and saved
 * as JPEG, which the server accepts like the web's JPG / PNG / WebP / GIF uploads.
 */
export async function pickImage(source: ImageSourceKind): Promise<PickResult> {
    if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) return { status: 'denied' };
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsMultipleSelection: false };
    const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    const asset = result.canceled ? null : result.assets?.[0];
    if (!asset) return { status: 'canceled' };

    try {
        const context = ImageManipulator.manipulate(asset.uri);
        const longest = Math.max(asset.width, asset.height);
        if (longest > MAX_IMAGE_SIDE) context.resize(asset.width >= asset.height ? { width: MAX_IMAGE_SIDE } : { height: MAX_IMAGE_SIDE });
        const rendered = await context.renderAsync();
        const saved = await rendered.saveAsync({ compress: 0.82, format: SaveFormat.JPEG });
        const size = new File(saved.uri).size ?? 0;
        if (size === 0 || size > MAX_IMAGE_BYTES) return { status: 'invalid' };
        return { status: 'picked', uri: saved.uri, width: saved.width, height: saved.height };
    } catch {
        return { status: 'invalid' };
    }
}

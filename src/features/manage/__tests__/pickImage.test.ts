import { File } from 'expo-file-system';
import { ImageManipulator } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { MAX_IMAGE_SIDE, pickImage } from '../pickImage';

const manipulate = ImageManipulator.manipulate as jest.Mock;

beforeEach(() => jest.clearAllMocks());

describe('pickImage', () => {
    it('scales a large photo down to a JPEG ready to upload', async () => {
        await expect(pickImage('library')).resolves.toEqual({
            status: 'picked',
            uri: 'file:///cache/ImageManipulator/picked.jpg',
            width: 1600,
            height: 1200,
        });
        expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledWith(expect.objectContaining({ mediaTypes: ['images'] }));
        // The library needs no permission (system photo picker); only the camera asks.
        expect(ImagePicker.requestCameraPermissionsAsync).not.toHaveBeenCalled();
        const context = manipulate.mock.results[0].value;
        expect(context.resize).toHaveBeenCalledWith({ width: MAX_IMAGE_SIDE });
        const rendered = await context.renderAsync.mock.results[0].value;
        expect(rendered.saveAsync).toHaveBeenCalledWith({ compress: 0.82, format: 'jpeg' });
    });

    it('keeps small pictures at their size and resizes portrait photos by height', async () => {
        (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValueOnce({
            canceled: false,
            assets: [{ uri: 'file:///a.png', width: 800, height: 600 }],
        });
        await pickImage('library');
        expect(manipulate.mock.results[0].value.resize).not.toHaveBeenCalled();

        (ImagePicker.launchCameraAsync as jest.Mock).mockResolvedValueOnce({
            canceled: false,
            assets: [{ uri: 'file:///b.jpg', width: 3000, height: 4000 }],
        });
        await pickImage('camera');
        expect(manipulate.mock.results[1].value.resize).toHaveBeenLastCalledWith({ height: MAX_IMAGE_SIDE });
    });

    it('asks for the camera, and reports a refusal or a cancel', async () => {
        (ImagePicker.requestCameraPermissionsAsync as jest.Mock).mockResolvedValueOnce({ granted: false, status: 'denied' });
        await expect(pickImage('camera')).resolves.toEqual({ status: 'denied' });
        expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();

        (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValueOnce({ canceled: true, assets: null });
        await expect(pickImage('library')).resolves.toEqual({ status: 'canceled' });
    });

    it('refuses a picture the server would refuse (over 5 MB)', async () => {
        const size = jest.spyOn(File.prototype as unknown as { size: number }, 'size', 'get');
        size.mockReturnValue(6_000_000);
        await expect(pickImage('library')).resolves.toEqual({ status: 'invalid' });
        size.mockRestore();
    });
});

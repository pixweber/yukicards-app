// expo/fetch's own serializer: the global fetch on the phone builds multipart bodies with it.
const { convertFormDataAsync } = jest.requireActual('expo/build/winter/fetch/convertFormData') as {
    convertFormDataAsync: (body: FormData, boundary?: string) => Promise<{ body: Uint8Array; boundary: string }>;
};

export type MultipartPart = { name: string; filename?: string; contentType?: string; content: string };

/**
 * Serializes a request body the way the phone sends it, then reads the parts back.
 * It throws for a part expo/fetch cannot send, as the app's fetch does.
 */
export async function multipartParts(body: FormData): Promise<Record<string, MultipartPart>> {
    const { body: bytes, boundary } = await convertFormDataAsync(body, 'test-boundary');
    const text = new TextDecoder().decode(bytes);
    const parts: Record<string, MultipartPart> = {};
    for (const chunk of text.split(`--${boundary}`).slice(1, -1)) {
        const [head, ...rest] = chunk.replace(/^\r\n/, '').split('\r\n\r\n');
        const disposition = /name="([^"]*)"(?:; filename="([^"]*)")?/.exec(head);
        const contentType = /content-type: (.*)/i.exec(head)?.[1];
        const name = disposition?.[1] ?? '';
        parts[name] = { name, filename: disposition?.[2], contentType, content: rest.join('\r\n\r\n').replace(/\r\n$/, '') };
    }
    return parts;
}

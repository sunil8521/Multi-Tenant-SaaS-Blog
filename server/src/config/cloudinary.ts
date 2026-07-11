import { v2 as cloudinary } from 'cloudinary';

/**
 * Lazily configure Cloudinary on first use.
 * Calling `getCloudinary()` ensures config is applied right before the SDK is used,
 * not at module-import time when env might not be fully resolved.
 */
let configured = false;

export function getCloudinary() {
    if (!configured) {
        if (!process.env.CLOUDINARY_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
            throw new Error('Cloudinary env vars (CLOUDINARY_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) are not set');
        }
        cloudinary.config({
            cloud_name: process.env.CLOUDINARY_NAME,
            api_key: process.env.CLOUDINARY_API_KEY,
            api_secret: process.env.CLOUDINARY_API_SECRET,
            secure: true,
        });
        configured = true;
    }
    return cloudinary;
}

export default cloudinary;

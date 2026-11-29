import { NextResponse } from 'next/server';
import { v2 as cloudinary } from 'cloudinary';

export const dynamic = 'force-dynamic';

const cloudName = process.env.CLOUDINARY_CLOUD_NAME || 'dvnj8idde';
const apiKey = process.env.CLOUDINARY_API_KEY || '652888692395159';
const apiSecret = process.env.CLOUDINARY_API_SECRET || '0exFgmDJX6tVL7HEH6LNrfsvGpk';

cloudinary.config({
  cloud_name: cloudName,
  api_key: apiKey,
  api_secret: apiSecret,
  secure: true,
});

/**
 * POST /api/upload/sign
 * Returns a short-lived Cloudinary signature so browsers/phones can upload
 * large videos (up to 40MB–100MB) DIRECTLY to Cloudinary CDN, completely bypassing
 * Vercel's 4.5MB serverless function body limit.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const rawFolder = String(body.folder || 'veyra_drops')
      .replace(/[^a-z0-9_-]/gi, '')
      .slice(0, 48) || 'veyra_drops';

    const timestamp = Math.floor(Date.now() / 1000);
    const paramsToSign: Record<string, string | number> = {
      folder: rawFolder,
      timestamp,
    };

    const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret);

    return NextResponse.json(
      {
        success: true,
        cloudName,
        apiKey,
        timestamp,
        signature,
        folder: rawFolder,
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err: any) {
    console.error('Error signing Cloudinary upload:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to prepare direct upload' },
      { status: 500 }
    );
  }
}

/**
 * Direct Browser-to-Cloudinary Video Uploader
 *
 * Uploads phone/desktop videos (up to 40MB+) directly to Cloudinary CDN using a
 * server-issued signature from `/api/upload/sign`, completely bypassing Vercel's
 * 4.5MB serverless payload limit so product & story videos never fail silently.
 */

export interface DirectVideoUploadOptions {
  folder?: string;
  trimSeconds?: number;
  onProgress?: (percent: number) => void;
}

export interface DirectVideoUploadResult {
  url: string;
  publicId?: string;
  duration?: number;
}

function buildUniversalCloudinaryMp4Url(secureUrl: string, trimSeconds?: number, isStory?: boolean): string {
  if (!secureUrl || !secureUrl.includes('/video/upload/')) return secureUrl;

  // Replace .mov / .webm / .m4v / .qt suffix with .mp4 so every iOS/Android/Desktop browser decodes cleanly
  let clean = secureUrl.replace(/\.(mov|qt|webm|m4v|3gp|mkv)(\?.*)?$/i, '.mp4$2');

  const transforms: string[] = [];
  if (trimSeconds && trimSeconds > 0) {
    transforms.push(`so_0,eo_${Math.round(trimSeconds)}`);
  }
  if (isStory) {
    transforms.push('w_720,c_limit');
  }
  transforms.push('f_mp4,vc_auto,q_auto:good');

  const txStr = transforms.join(',');
  // Insert single clean transformation segment before /v<digits>/ or right after /video/upload/
  if (!clean.includes(`/video/upload/${txStr}/`)) {
    clean = clean.replace('/video/upload/', `/video/upload/${txStr}/`);
  }
  return clean;
}

function uploadViaXhr(
  endpoint: string,
  formData: FormData,
  onProgress?: (percent: number) => void
): Promise<{ status: number; data: any }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint, true);

    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && ev.total > 0) {
          const pct = Math.min(99, Math.max(1, Math.round((ev.loaded / ev.total) * 100)));
          onProgress(pct);
        }
      };
    }

    xhr.onload = () => {
      let parsed: any = {};
      try {
        parsed = JSON.parse(xhr.responseText || '{}');
      } catch {}
      resolve({ status: xhr.status, data: parsed });
    };

    xhr.onerror = () => reject(new Error('Network error while uploading video. Please check your connection and try again.'));
    xhr.ontimeout = () => reject(new Error('Video upload timed out. Please try a shorter or smaller clip.'));
    xhr.timeout = 120_000;
    xhr.send(formData);
  });
}

export async function uploadVideoDirectToCloudinary(
  file: File,
  options: DirectVideoUploadOptions = {}
): Promise<DirectVideoUploadResult> {
  const folder = options.folder || 'veyra_drops';
  const isStory = folder === 'irisi_stories';
  const trimSeconds = options.trimSeconds;

  // 1. Primary path: Signed Direct-to-Cloudinary Upload (supports up to 100MB!)
  try {
    const signRes = await fetch('/api/upload/sign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ folder }),
    });
    const signData = await signRes.json();

    if (signRes.ok && signData.success && signData.signature && signData.cloudName && signData.apiKey) {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('api_key', String(signData.apiKey));
      fd.append('timestamp', String(signData.timestamp));
      fd.append('signature', String(signData.signature));
      fd.append('folder', String(signData.folder || folder));

      const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(signData.cloudName)}/video/upload`;
      const { status, data } = await uploadViaXhr(endpoint, fd, options.onProgress);

      if (status >= 200 && status < 300 && (data.secure_url || data.url)) {
        if (options.onProgress) options.onProgress(100);
        const rawUrl = data.secure_url || data.url;
        return {
          url: buildUniversalCloudinaryMp4Url(rawUrl, trimSeconds, isStory),
          publicId: data.public_id,
          duration: typeof data.duration === 'number' ? Math.round(data.duration) : undefined,
        };
      }

      const cloudErr = data?.error?.message || `Video CDN upload returned status ${status}`;
      console.warn('[directVideoUpload] Direct Cloudinary upload rejected:', cloudErr);
    }
  } catch (directErr) {
    console.warn('[directVideoUpload] Direct Cloudinary upload attempt failed:', directErr);
  }

  // 2. Fallback path: Server `/api/upload` ONLY for small files (<= 4MB) that fit inside Vercel's limit
  if (file.size <= 4 * 1024 * 1024) {
    const fallbackFd = new FormData();
    fallbackFd.append('file', file);
    fallbackFd.append('folder', folder);
    if (trimSeconds && trimSeconds > 0) {
      fallbackFd.append('trim', 'true');
      fallbackFd.append('maxDuration', String(trimSeconds));
    }

    const { status, data } = await uploadViaXhr('/api/upload', fallbackFd, options.onProgress);
    if (status >= 200 && status < 300 && data?.url) {
      if (options.onProgress) options.onProgress(100);
      return {
        url: data.url,
        publicId: data.publicId,
        duration: data.duration,
      };
    }
    throw new Error(data?.error || 'Could not upload video. Please try an MP4 clip under 10 seconds.');
  }

  throw new Error(
    `Could not upload video (${(file.size / (1024 * 1024)).toFixed(1)}MB). Please check your internet connection or try a shorter MP4 clip.`
  );
}

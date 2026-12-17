'use client';

import { ChangeEvent, useRef, useState } from 'react';
import { FiImage, FiStar, FiTrash2, FiUpload } from 'react-icons/fi';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { prepareImage } from '@/lib/images';
import { MAX_FILE_BYTES, MAX_IMAGES, type PropertyImage } from '@/lib/types';
import { Alert, Spinner } from './States';

const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif';

/** Validates selected files against count and size limits. Returns the accepted files or an error. */
export function checkFiles(files: File[], existing: number, dict: ReturnType<typeof useI18n>['dict'], fmt: ReturnType<typeof useI18n>['fmt']) {
  if (existing + files.length > MAX_IMAGES) return { error: fmt(dict.form.tooManyPhotos, { max: MAX_IMAGES }) };
  const big = files.find((f) => f.size > MAX_FILE_BYTES);
  if (big) return { error: fmt(dict.form.fileTooLarge, { name: big.name }) };
  return { files };
}

/** Live photo manager for an existing listing: upload, delete, choose cover. */
export default function ImageManager({ propertyId, images, onChange }: { propertyId: string; images: PropertyImage[]; onChange: (imgs: PropertyImage[]) => void }) {
  const { dict, fmt } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    if (!picked.length) return;
    setError(null);
    const checked = checkFiles(picked, images.length, dict, fmt);
    if (checked.error) return setError(checked.error);
    setUploading(picked.length);
    try {
      const prepared = await Promise.all(picked.map((f) => prepareImage(f)));
      // Upload in batches of 5 to stay well below request limits on slow connections.
      let latest = images;
      for (let i = 0; i < prepared.length; i += 5) {
        latest = await api.uploadImages(propertyId, prepared.slice(i, i + 5));
        onChange(latest);
      }
    } catch (err) {
      setError(errorMessage(err, dict));
    } finally {
      setUploading(0);
    }
  };

  const remove = async (imageId: string) => {
    setBusyId(imageId);
    setError(null);
    try {
      onChange(await api.deleteImage(propertyId, imageId));
    } catch (err) {
      setError(errorMessage(err, dict));
    } finally {
      setBusyId(null);
    }
  };

  const makeCover = async (imageId: string) => {
    setBusyId(imageId);
    setError(null);
    try {
      const order = [imageId, ...images.map((i) => i.id).filter((i) => i !== imageId)];
      onChange(await api.reorderImages(propertyId, order));
    } catch (err) {
      setError(errorMessage(err, dict));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <p className="hint !mt-0">{fmt(dict.form.photosHint, { max: MAX_IMAGES })}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {images.map((img, i) => (
          <figure key={img.id} className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.url} alt="" className="h-full w-full object-cover" />
            {i === 0 && <span className="absolute start-2 top-2 rounded-full bg-brand-600 px-2 py-0.5 text-xs font-semibold text-white">{dict.form.cover}</span>}
            <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-black/60 to-transparent p-2">
              {i !== 0 && (
                <button type="button" onClick={() => makeCover(img.id)} disabled={!!busyId} className="rounded-lg bg-white/90 p-2 text-slate-800" title={dict.form.makeCover} aria-label={dict.form.makeCover}>
                  <FiStar className="h-4 w-4" />
                </button>
              )}
              <button type="button" onClick={() => remove(img.id)} disabled={!!busyId} className="rounded-lg bg-white/90 p-2 text-red-600" title={dict.form.removePhoto} aria-label={dict.form.removePhoto}>
                {busyId === img.id ? <Spinner className="h-4 w-4" /> : <FiTrash2 className="h-4 w-4" />}
              </button>
            </div>
          </figure>
        ))}
        {images.length < MAX_IMAGES && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={uploading > 0}
            className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 text-sm font-medium text-slate-600 transition hover:border-brand-400 hover:text-brand-600 dark:border-slate-700 dark:text-slate-400"
          >
            {uploading ? <Spinner /> : images.length ? <FiUpload className="h-6 w-6" /> : <FiImage className="h-6 w-6" />}
            <span className="px-2 text-center">{uploading ? fmt(dict.form.uploading, { count: uploading }) : dict.form.addPhotos}</span>
          </button>
        )}
      </div>
      <input ref={input} type="file" accept={ACCEPT} multiple hidden onChange={onPick} />
    </div>
  );
}

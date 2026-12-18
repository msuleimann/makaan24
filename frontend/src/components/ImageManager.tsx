'use client';

import { ChangeEvent, useRef, useState } from 'react';
import { FiChevronLeft, FiChevronRight, FiImage, FiRefreshCw, FiStar, FiTrash2, FiUpload } from 'react-icons/fi';
import { useI18n } from '@/i18n';
import { api, ApiError } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { prepareImage } from '@/lib/images';
import { MAX_FILE_BYTES, MAX_IMAGES, type PropertyImage } from '@/lib/types';
import { Alert, Spinner } from './States';

const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const move = (ids: string[], from: number, to: number) => {
  const next = [...ids];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
};

/**
 * Photo manager for a saved listing. Uploads one photo at a time with up to 3 attempts
 * (exponential backoff) so weak mobile connections do not lose the whole batch.
 */
export default function ImageManager({ propertyId, images, onChange }: { propertyId: string; images: PropertyImage[]; onChange: (imgs: PropertyImage[]) => void }) {
  const { dict, fmt, dir } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [queue, setQueue] = useState<{ name: string; state: 'waiting' | 'uploading' | 'failed'; file: File }[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const uploadOne = async (file: File) => {
    const prepared = await prepareImage(file);
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await api.uploadImages(propertyId, [prepared]);
      } catch (err) {
        // Validation errors (4xx) are final; network/server errors are retried.
        if (err instanceof ApiError && err.status >= 400 && err.status < 500) throw err;
        if (attempt === 2) throw err;
        await sleep(800 * 2 ** attempt);
      }
    }
    throw new Error('unreachable');
  };

  const run = async (files: File[]) => {
    // Keep entries of other files (e.g. earlier failures); only the given files are (re)queued.
    setQueue((q) => [...q.filter((x) => !files.includes(x.file)), ...files.map((file) => ({ name: file.name, state: 'waiting' as const, file }))]);
    let latest = images;
    for (const file of files) {
      setQueue((q) => q.map((x) => (x.file === file ? { ...x, state: 'uploading' } : x)));
      try {
        latest = await uploadOne(file);
        onChange(latest);
        setQueue((q) => q.filter((x) => x.file !== file));
      } catch (err) {
        setError(errorMessage(err, dict));
        setQueue((q) => q.map((x) => (x.file === file ? { ...x, state: 'failed' } : x)));
        if (err instanceof ApiError && (err.code === 'QUOTA_EXCEEDED' || err.status === 400)) break;
      }
    }
  };

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    if (!picked.length) return;
    setError(null);
    if (images.length + picked.length > MAX_IMAGES) return setError(fmt(dict.form.tooManyPhotos, { max: MAX_IMAGES }));
    const big = picked.find((f) => f.size > MAX_FILE_BYTES * 3);
    if (big) return setError(fmt(dict.form.fileTooLarge, { name: big.name }));
    run(picked);
  };

  const act = async (imageId: string, fn: () => Promise<PropertyImage[]>) => {
    setBusyId(imageId);
    setError(null);
    try {
      onChange(await fn());
    } catch (err) {
      setError(errorMessage(err, dict));
    } finally {
      setBusyId(null);
    }
  };

  const uploading = queue.some((q) => q.state !== 'failed');

  return (
    <div className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <p className="hint !mt-0">{fmt(dict.form.photosHint, { max: MAX_IMAGES })}</p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {images.map((img, i) => (
          <li key={img.id} className="relative aspect-[4/3] overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.url} alt={fmt(dict.property.photoOf, { index: i + 1, total: images.length })} className="h-full w-full object-cover" />
            {i === 0 && <span className="absolute start-2 top-2 rounded-md bg-brand-600 px-2 py-0.5 text-xs font-medium text-white">{dict.form.cover}</span>}
            <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-slate-950/40 p-1.5">
              {i !== 0 && (
                <button type="button" onClick={() => act(img.id, () => api.reorderImages(propertyId, [img.id, ...images.map((x) => x.id).filter((x) => x !== img.id)]))} disabled={!!busyId} className="grid h-10 w-10 place-items-center rounded-lg bg-white/95 text-slate-800" aria-label={dict.form.makeCover}>
                  <FiStar className="h-4 w-4" aria-hidden />
                </button>
              )}
              {i > 0 && (
                <button type="button" onClick={() => act(img.id, () => api.reorderImages(propertyId, move(images.map((x) => x.id), i, i - 1)))} disabled={!!busyId} className="grid h-10 w-10 place-items-center rounded-lg bg-white/95 text-slate-800" aria-label={dict.ux.wizard.moveEarlier}>
                  {dir === 'rtl' ? <FiChevronRight className="h-4 w-4" aria-hidden /> : <FiChevronLeft className="h-4 w-4" aria-hidden />}
                </button>
              )}
              {i < images.length - 1 && (
                <button type="button" onClick={() => act(img.id, () => api.reorderImages(propertyId, move(images.map((x) => x.id), i, i + 1)))} disabled={!!busyId} className="grid h-10 w-10 place-items-center rounded-lg bg-white/95 text-slate-800" aria-label={dict.ux.wizard.moveLater}>
                  {dir === 'rtl' ? <FiChevronLeft className="h-4 w-4" aria-hidden /> : <FiChevronRight className="h-4 w-4" aria-hidden />}
                </button>
              )}
              <button type="button" onClick={() => act(img.id, () => api.deleteImage(propertyId, img.id))} disabled={!!busyId} className="grid h-10 w-10 place-items-center rounded-lg bg-white/95 text-danger-600" aria-label={dict.form.removePhoto}>
                {busyId === img.id ? <Spinner className="h-4 w-4" /> : <FiTrash2 className="h-4 w-4" aria-hidden />}
              </button>
            </div>
          </li>
        ))}
        {queue.map((q) => (
          <li key={q.name + q.state} className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-xl border border-slate-200 p-2 text-center text-xs dark:border-slate-700">
            {q.state === 'failed' ? (
              <>
                <span className="text-danger-600 dark:text-danger-300">{fmt(dict.listing2.uploadFailed, { name: q.name })}</span>
                <button type="button" className="btn-secondary !min-h-[32px] !px-2 !py-1 text-xs" onClick={() => run([q.file])}>
                  <FiRefreshCw className="h-3 w-3" aria-hidden /> {dict.listing2.uploadRetry}
                </button>
              </>
            ) : (
              <>
                <Spinner className="h-5 w-5" />
                <span className="truncate">{q.name}</span>
              </>
            )}
          </li>
        ))}
        {images.length + queue.length < MAX_IMAGES && (
          <li>
            <button type="button" onClick={() => input.current?.click()} disabled={uploading} className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 text-sm font-medium text-slate-600 transition hover:border-brand-400 hover:text-brand-700 dark:border-slate-700 dark:hover:text-brand-300 dark:text-slate-400">
              {images.length ? <FiUpload className="h-6 w-6" aria-hidden /> : <FiImage className="h-6 w-6" aria-hidden />}
              <span className="px-2 text-center">{dict.form.addPhotos}</span>
            </button>
          </li>
        )}
      </ul>
      <input ref={input} type="file" accept={ACCEPT} multiple hidden onChange={onPick} />
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import { Film, Trash2, Upload } from 'lucide-react';
import type { DocumentType, PropertyDocument, PropertyImage, PropertyVideo } from '@/types/api';
import {
  deletePortalPropertyDocument,
  deletePortalPropertyImage,
  deletePortalPropertyVideo,
  getDocumentDownloadUrl,
  setPortalPrimaryImage,
  uploadPortalPropertyDocument,
  uploadPortalPropertyImages,
  uploadPortalPropertyVideo,
} from '@/lib/api/portal';
import { BACKEND_URL, ApiError } from '@/lib/api/client';
import { DOCUMENT_TYPE_LABELS, DocumentTypeBadge } from './StatusBadges';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { compressPropertyImages } from '@/lib/utils/imageCompression';

export interface MediaAndDocumentsManagerProps {
  propertyId: number;
  images?: PropertyImage[];
  videos?: PropertyVideo[];
  documents?: PropertyDocument[];
  onUpdated: () => Promise<void> | void;
  readOnlyMedia?: boolean;
}

function resolveVideoUrl(video: PropertyVideo): string {
  if (video.url) {
    return video.url.startsWith('http')
      ? video.url
      : `${BACKEND_URL}${video.url.startsWith('/') ? video.url : `/${video.url}`}`;
  }
  return `${BACKEND_URL}/storage/${video.path.replace(/^\/+/, '')}`;
}

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function resolveImgUrl(img: PropertyImage): string {
  if (img.url) {
    return img.url.startsWith('http')
      ? img.url
      : `${BACKEND_URL}${img.url.startsWith('/') ? img.url : `/${img.url}`}`;
  }
  return `${BACKEND_URL}/storage/${img.file_path.replace(/^\/+/, '')}`;
}

export function MediaAndDocumentsManager({
  propertyId,
  images = [],
  videos = [],
  documents = [],
  onUpdated,
  readOnlyMedia = false,
}: MediaAndDocumentsManagerProps) {
  const [selectedImages, setSelectedImages] = useState<File[]>([]);
  const [selectedVideo, setSelectedVideo] = useState<File | null>(null);
  const [videoUploadProgress, setVideoUploadProgress] = useState<number | null>(null);
  const [docType, setDocType] = useState<DocumentType>('ownership_proof');
  const [selectedDoc, setSelectedDoc] = useState<File | null>(null);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const firstImagePosterUrl = images.length > 0 ? resolveImgUrl(images[0]) : undefined;

  const handleImageUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (selectedImages.length === 0) {
      setErrorMessage('يرجى اختيار صورة واحدة على الأقل (حتى 15 صورة).');
      return;
    }
    if (selectedImages.length > 15) {
      setErrorMessage('الحد الأقصى للرفع هو 15 صورة للعقار.');
      return;
    }
    setBusyMessage('جارٍ ضغط ورفع صور العقار...');
    try {
      const compressed = await compressPropertyImages(selectedImages);
      for (const f of compressed) {
        if (f.size > 10 * 1024 * 1024) {
          setErrorMessage(`حجم الصورة (${f.name}) يتجاوز الحد الأقصى المسموح (10MB).`);
          setBusyMessage(null);
          return;
        }
      }
      await uploadPortalPropertyImages(propertyId, compressed);
      setSelectedImages([]);
      await onUpdated();
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('تعذر رفع الصور حالياً.');
      }
    } finally {
      setBusyMessage(null);
    }
  };

  const handleSetPrimary = async (imageId: number) => {
    setErrorMessage(null);
    setBusyMessage('جارٍ تعيين الصورة الرئيسية...');
    try {
      await setPortalPrimaryImage(propertyId, imageId);
      await onUpdated();
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      }
    } finally {
      setBusyMessage(null);
    }
  };

  const handleDeleteImage = async (imageId: number) => {
    setErrorMessage(null);
    setBusyMessage('جارٍ حذف الصورة...');
    try {
      await deletePortalPropertyImage(propertyId, imageId);
      await onUpdated();
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      }
    } finally {
      setBusyMessage(null);
    }
  };

  const handleDocumentUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!selectedDoc) {
      setErrorMessage('يرجى اختيار ملف المستند الثبوتي (PDF أو صورة حتى 10MB).');
      return;
    }
    if (selectedDoc.size > 10 * 1024 * 1024) {
      setErrorMessage('حجم المستند يتجاوز الحد الأقصى المسموح (10MB).');
      return;
    }

    setBusyMessage('جارٍ تشفير وحفظ المستند في الخزينة الخاصة...');
    try {
      await uploadPortalPropertyDocument(propertyId, docType, selectedDoc);
      setSelectedDoc(null);
      await onUpdated();
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('تعذر رفع المستند حالياً.');
      }
    } finally {
      setBusyMessage(null);
    }
  };

  const handleDeleteDocument = async (documentId: number) => {
    setErrorMessage(null);
    setBusyMessage('جارٍ حذف المستند...');
    try {
      await deletePortalPropertyDocument(propertyId, documentId);
      await onUpdated();
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      }
    } finally {
      setBusyMessage(null);
    }
  };

  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    const file = e.target.files?.[0] || null;
    if (!file) {
      setSelectedVideo(null);
      return;
    }

    const allowedTypes = ['video/mp4', 'video/webm'];
    const lowerName = file.name.toLowerCase();
    const hasValidExt = lowerName.endsWith('.mp4') || lowerName.endsWith('.webm');
    if (!allowedTypes.includes(file.type) && !hasValidExt) {
      setErrorMessage('نوع ملف الفيديو غير مدعوم. يُسمح فقط بصيغ MP4 و WebM.');
      setSelectedVideo(null);
      e.target.value = '';
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setErrorMessage('حجم الفيديو يتجاوز الحد الأقصى المسموح (20 ميجابايت).');
      setSelectedVideo(null);
      e.target.value = '';
      return;
    }

    setSelectedVideo(file);
  };

  const handleVideoUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (videos.length >= 2) {
      setErrorMessage('الحد الأقصى للفيديوهات لكل عقار هو فيديوهين فقط.');
      return;
    }

    if (!selectedVideo) {
      setErrorMessage('يرجى اختيار ملف فيديو (MP4 أو WebM بحد أقصى 20 ميجابايت).');
      return;
    }

    setVideoUploadProgress(0);
    setBusyMessage('جارٍ رفع فيديو الوحدة...');
    try {
      await uploadPortalPropertyVideo(propertyId, selectedVideo, (pct) => {
        setVideoUploadProgress(pct);
      });
      setSelectedVideo(null);
      setVideoUploadProgress(null);
      await onUpdated();
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('تعذر رفع الفيديو حالياً. يرجى المحاولة مرة أخرى.');
      }
    } finally {
      setBusyMessage(null);
      setVideoUploadProgress(null);
    }
  };

  const handleDeleteVideo = async (videoId: string) => {
    setErrorMessage(null);
    setBusyMessage('جارٍ حذف الفيديو...');
    try {
      await deletePortalPropertyVideo(propertyId, videoId);
      await onUpdated();
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('تعذر حذف الفيديو حالياً.');
      }
    } finally {
      setBusyMessage(null);
    }
  };

  return (
    <div className="space-y-8">
      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl bg-red-50 p-4 text-xs font-bold text-red-700"
        >
          {errorMessage}
        </div>
      )}

      {busyMessage && (
        <div className="rounded-2xl bg-[#F7EFE0] p-4 text-xs font-bold text-[#8E6722]">
          {busyMessage}
        </div>
      )}

      {/* Public Gallery Images Card */}
      <section className="rounded-3xl bg-white p-6 shadow-ambient sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-bold text-[#C59B4E]">
              معرض الصور العام (القرص العام Public Disk)
            </span>
            <h3 className="text-lg font-extrabold text-[#131E26]">
              صور العقار ({images.length} / 15)
            </h3>
          </div>
          <span className="text-xs text-[#78828A]">
            الصيغ المدعومة: JPG, PNG, WEBP (بحد أقصى 5MB للصورة، وأبعاد 300x300 فأعلى)
          </span>
        </div>

        {images.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {images.map((img) => (
              <div
                key={img.id}
                className="group relative overflow-hidden rounded-2xl bg-[#FAF7F2] p-2"
              >
                <div className="relative aspect-4/3 overflow-hidden rounded-xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={resolveImgUrl(img)}
                    alt="صورة العقار"
                    className="h-full w-full object-cover"
                  />
                  {img.is_primary && (
                    <span className="absolute start-2 top-2 rounded-full bg-[#136F48] px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
                      الصورة الرئيسية ★
                    </span>
                  )}
                </div>

                {!readOnlyMedia && (
                  <div className="mt-2 flex items-center justify-between gap-1.5">
                    {!img.is_primary ? (
                      <button
                        type="button"
                        onClick={() => void handleSetPrimary(img.id)}
                        className="cursor-pointer rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#131E26] shadow-2xs transition hover:bg-[#131E26] hover:text-white"
                      >
                        تعيين رئيسية
                      </button>
                    ) : (
                      <span className="text-[11px] font-bold text-[#136F48] ps-1">
                        غلاف الإعلان
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleDeleteImage(img.id)}
                      className="cursor-pointer rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700 transition hover:bg-red-700 hover:text-white"
                    >
                      حذف
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl bg-[#FAF7F2] p-6 text-center text-xs text-[#78828A]">
            لم يتم إرفاق صور لهذا العقار بعد.
          </div>
        )}

        {!readOnlyMedia && (
          <form onSubmit={handleImageUpload} className="flex flex-wrap items-end gap-4 pt-2">
            <div className="flex-1 min-w-[240px]">
              <label
                htmlFor="property-images-input"
                className="block text-xs font-bold text-[#131E26] mb-1.5"
              >
                إضافة صور جديدة
              </label>
              <input
                id="property-images-input"
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) =>
                  setSelectedImages(e.target.files ? Array.from(e.target.files) : [])
                }
                className="w-full rounded-2xl bg-[#FAF7F2] px-4 py-2.5 text-xs text-[#131E26] file:me-3 file:rounded-full file:border-0 file:bg-[#131E26] file:px-3.5 file:py-1.5 file:text-xs file:font-bold file:text-white"
              />
            </div>

            <Button type="submit" variant="primary" size="md">
              رفع الصور ({selectedImages.length})
            </Button>
          </form>
        )}
      </section>

      {/* Optional Property Videos Card */}
      <section className="rounded-3xl bg-white p-6 shadow-ambient sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C59B4E]">
              <Film className="h-3.5 w-3.5" aria-hidden="true" />
              فيديو الوحدة (اختياري)
            </span>
            <h3 className="text-lg font-extrabold text-[#131E26]">
              فيديوهات الجولة الداخلية ({videos.length} / 2)
            </h3>
          </div>
          <span className="text-xs font-semibold text-[#78828A]">
            MP4 / WebM • حد أقصى 20 ميجابايت • حتى فيديوهين
          </span>
        </div>

        {videos.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {videos.map((vid, idx) => (
              <div
                key={vid.id}
                className="overflow-hidden rounded-2xl border border-[#EFE7DA] bg-[#FAF7F2] p-3"
              >
                <div className="aspect-video overflow-hidden rounded-xl bg-black">
                  <video
                    src={resolveVideoUrl(vid)}
                    controls
                    playsInline
                    preload="none"
                    poster={vid.thumbnail_url || firstImagePosterUrl}
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#2B2B2B] tabular-nums-west">
                    فيديو #{idx + 1} · {formatMb(vid.size_bytes)}
                  </span>
                  {!readOnlyMedia && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteVideo(vid.id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-[11px] font-bold text-red-700 transition hover:bg-red-700 hover:text-white"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>حذف</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl bg-[#FAF7F2] p-5 text-center text-xs text-[#78828A]">
            لم يتم إرفاق فيديو لهذا العقار بعد (اختياري — يساعد المشتري على معاينة الوحدة بوضوح).
          </div>
        )}

        {!readOnlyMedia && videos.length < 2 && (
          <form onSubmit={handleVideoUpload} className="space-y-3 pt-1">
            <div className="flex flex-wrap items-end gap-4">
              <div className="min-w-[240px] flex-1">
                <label
                  htmlFor="property-video-input"
                  className="mb-1.5 block text-xs font-bold text-[#131E26]"
                >
                  اختيار ملف فيديو (MP4 أو WebM — حتى 20MB)
                </label>
                <input
                  id="property-video-input"
                  type="file"
                  accept="video/mp4,video/webm,.mp4,.webm"
                  onChange={handleVideoFileChange}
                  disabled={videoUploadProgress !== null}
                  className="w-full rounded-2xl bg-[#FAF7F2] px-4 py-2.5 text-xs text-[#131E26] file:me-3 file:rounded-full file:border-0 file:bg-[#131E26] file:px-3.5 file:py-1.5 file:text-xs file:font-bold file:text-white disabled:opacity-60"
                />
              </div>

              <div className="flex items-center gap-2">
                {selectedVideo && videoUploadProgress === null && (
                  <button
                    type="button"
                    onClick={() => setSelectedVideo(null)}
                    className="cursor-pointer rounded-full border border-[#EFE7DA] px-3.5 py-2.5 text-xs font-bold text-[#5C5855] hover:bg-[#FAF7F2]"
                  >
                    إلغاء الاختيار
                  </button>
                )}
                <Button
                  type="submit"
                  variant="gold"
                  size="md"
                  disabled={!selectedVideo || videoUploadProgress !== null}
                >
                  <Upload className="me-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  <span>رفع الفيديو</span>
                </Button>
              </div>
            </div>

            {selectedVideo && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF7F2] px-4 py-2.5 text-xs text-[#403E3D] tabular-nums-west">
                <span className="truncate font-bold">{selectedVideo.name}</span>
                <span className="text-[#78828A]">{formatMb(selectedVideo.size)}</span>
              </div>
            )}

            {videoUploadProgress !== null && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#9F7753] tabular-nums-west">
                  <span>جارٍ رفع الفيديو...</span>
                  <span>{videoUploadProgress}%</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EFE7DA]">
                  <div
                    className="h-full rounded-full bg-[#B08D57] transition-all duration-200"
                    style={{ width: `${videoUploadProgress}%` }}
                  />
                </div>
              </div>
            )}
          </form>
        )}
      </section>

      {/* Private Verification Documents Vault Card */}
      <section className="rounded-3xl bg-white p-6 shadow-ambient sm:p-8 space-y-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F6EF] px-3 py-1 text-[11px] font-bold text-[#136F48]">
            خزينة المستندات الخاصة (Private Disk — معزولة عن الجمهور)
          </span>
          <h3 className="mt-2 text-lg font-extrabold text-[#131E26]">
            مستندات التحقق والملكية ({documents.length})
          </h3>
          <p className="mt-1 text-xs text-[#4A555E]">
            تُستخدم هذه الوثائق حصرياً من قِبل إدارة المراجعة في ريزيدنزا ولا تظهر للزوار إطلاقاً.
          </p>
        </div>

        {documents.length > 0 ? (
          <ul className="space-y-2.5">
            {documents.map((doc) => (
              <li
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FAF7F2] px-4 py-3 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <DocumentTypeBadge documentType={doc.document_type} />
                  <span className="font-bold text-[#131E26]">{doc.original_name}</span>
                  <span className="text-[11px] text-[#78828A] tabular-nums-west">
                    ({Math.round(doc.file_size_bytes / 1024)} KB)
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={getDocumentDownloadUrl(doc.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full bg-[#131E26] px-4 py-1.5 text-xs font-bold text-white transition hover:bg-[#C59B4E]"
                  >
                    استعراض / تنزيل آمن
                  </a>

                  {!readOnlyMedia && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteDocument(doc.id)}
                      className="cursor-pointer rounded-full bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 transition hover:bg-red-700 hover:text-white"
                    >
                      حذف
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-2xl bg-[#FAF7F2] p-6 text-center text-xs text-[#78828A]">
            لا توجد مستندات ثبوتية مرفوعة لهذا العقار.
          </div>
        )}

        {!readOnlyMedia && (
          <form
            onSubmit={handleDocumentUpload}
            className="grid grid-cols-1 items-end gap-4 pt-2 sm:grid-cols-12"
          >
            <div className="sm:col-span-4">
              <Select
                label="نوع المستند الثبوتي"
                value={docType}
                onChange={(e) => setDocType(e.target.value as DocumentType)}
                options={Object.entries(DOCUMENT_TYPE_LABELS).map(([value, label]) => ({
                  value,
                  label,
                }))}
              />
            </div>

            <div className="sm:col-span-5">
              <label
                htmlFor="property-doc-input"
                className="block text-xs font-bold text-[#131E26] mb-1.5"
              >
                ملف المستند (PDF, JPG, PNG, WEBP — حتى 10MB)
              </label>
              <input
                id="property-doc-input"
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                onChange={(e) => setSelectedDoc(e.target.files?.[0] || null)}
                className="w-full rounded-2xl bg-[#FAF7F2] px-4 py-2.5 text-xs text-[#131E26] file:me-3 file:rounded-full file:border-0 file:bg-[#131E26] file:px-3.5 file:py-1.5 file:text-xs file:font-bold file:text-white"
              />
            </div>

            <div className="sm:col-span-3">
              <Button type="submit" variant="gold" size="md" fullWidth>
                رفع المستند الخاص
              </Button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

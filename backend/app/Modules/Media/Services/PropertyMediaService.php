<?php

declare(strict_types=1);

namespace App\Modules\Media\Services;

use App\Enums\DocumentType;
use App\Models\User;
use App\Modules\Media\Models\PropertyDocument;
use App\Modules\Media\Models\PropertyImage;
use App\Modules\Property\Models\Property;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class PropertyMediaService
{
    public function __construct(
        private readonly ImageOptimizationService $imageOptimizer = new ImageOptimizationService()
    ) {
    }

    public const MAX_IMAGES_PER_PROPERTY = 15;
    public const MAX_DOCUMENTS_PER_PROPERTY = 5;
    public const MAX_VIDEOS_PER_PROPERTY = 2;
    public const MAX_IMAGE_SIZE_BYTES = 10485760; // 10 MB
    public const MAX_DOCUMENT_SIZE_BYTES = 10485760; // 10 MB
    public const MAX_VIDEO_SIZE_BYTES = 20971520; // 20 MB

    private const ALLOWED_VIDEO_MIMES = [
        'video/mp4' => 'mp4',
        'video/webm' => 'webm',
    ];

    private const ALLOWED_IMAGE_MIMES = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
    ];

    private const ALLOWED_DOCUMENT_MIMES = [
        'application/pdf' => 'pdf',
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
    ];

    /**
     * @param  array<int, UploadedFile>  $files
     * @return Collection<int, PropertyImage>
     */
    public function uploadImages(Property $property, array $files): Collection
    {
        $existingCount = $property->images()->count();
        if ($existingCount + count($files) > self::MAX_IMAGES_PER_PROPERTY) {
            throw ValidationException::withMessages([
                'images' => ['الحد الأقصى للصور لكل عقار هو 15 صورة.'],
            ]);
        }

        $validatedFiles = [];
        foreach ($files as $index => $file) {
            $mime = $this->detectMimeWithFinfo($file);
            if (!isset(self::ALLOWED_IMAGE_MIMES[$mime])) {
                throw ValidationException::withMessages([
                    "images.{$index}" => ['نوع ملف الصورة غير مسموح به (يُسمح فقط بـ JPEG, PNG, WEBP).'],
                ]);
            }

            $size = (int) $file->getSize();
            if ($size <= 0 || $size > self::MAX_IMAGE_SIZE_BYTES) {
                throw ValidationException::withMessages([
                    "images.{$index}" => ['حجم الصورة يجب ألا يتجاوز 10 ميجابايت.'],
                ]);
            }

            $dimensions = @getimagesize($file->getRealPath());
            if ($dimensions === false || $dimensions[0] < 100 || $dimensions[1] < 100 || $dimensions[0] > 8000 || $dimensions[1] > 8000) {
                throw ValidationException::withMessages([
                    "images.{$index}" => ['أبعاد الصورة غير صالحة (يجب أن تكون بين 100×100 و 8000×8000 بكسل).'],
                ]);
            }

            $validatedFiles[] = [
                'file' => $file,
                'mime' => $mime,
                'ext' => self::ALLOWED_IMAGE_MIMES[$mime],
                'size' => $size,
            ];
        }

        $storedPaths = [];

        try {
            return DB::transaction(function () use ($property, $validatedFiles, &$storedPaths) {
                $hasPrimary = $property->images()->where('is_primary', true)->exists();
                $nextSortOrder = (int) ($property->images()->max('sort_order') ?? -1) + 1;
                $created = collect();

                foreach ($validatedFiles as $idx => $item) {
                    $directory = "properties/{$property->id}";
                    $optimized = $this->imageOptimizer->storeOptimizedPublicImage(
                        $item['file'],
                        $directory,
                        ImageOptimizationService::DEFAULT_MAX_WIDTH,
                        ImageOptimizationService::DEFAULT_QUALITY,
                        $item['ext'],
                        $item['mime']
                    );

                    $path = $optimized['path'];
                    $storedPaths[] = $path;
                    $isPrimary = !$hasPrimary && $idx === 0;

                    $image = $property->images()->create([
                        'disk' => 'public',
                        'file_path' => $path,
                        'mime_type' => $optimized['mime_type'],
                        'file_size_bytes' => $optimized['size_bytes'],
                        'is_primary' => $isPrimary,
                        'sort_order' => $nextSortOrder + $idx,
                    ]);

                    if ($isPrimary) {
                        $hasPrimary = true;
                    }

                    $created->push($image);
                }

                return $created;
            });
        } catch (\Throwable $e) {
            foreach ($storedPaths as $path) {
                Storage::disk('public')->delete($path);
            }
            throw $e;
        }
    }

    public function setPrimaryImage(Property $property, PropertyImage $image): PropertyImage
    {
        return DB::transaction(function () use ($property, $image) {
            $property->images()->update(['is_primary' => false]);
            $image->is_primary = true;
            $image->save();

            return $image->fresh();
        });
    }

    public function deleteImage(Property $property, PropertyImage $image): void
    {
        $disk = $image->disk ?: 'public';
        $path = $image->file_path;
        $wasPrimary = (bool) $image->is_primary;

        DB::transaction(function () use ($property, $image, $wasPrimary) {
            $image->delete();

            if ($wasPrimary) {
                $next = $property->images()->orderBy('sort_order')->orderBy('id')->first();
                if ($next !== null) {
                    $next->is_primary = true;
                    $next->save();
                }
            }
        });

        Storage::disk($disk)->delete($path);
    }

    public function uploadDocument(
        Property $property,
        User $uploader,
        UploadedFile $file,
        DocumentType $documentType
    ): PropertyDocument {
        $existingCount = $property->documents()->count();
        if ($existingCount >= self::MAX_DOCUMENTS_PER_PROPERTY) {
            throw ValidationException::withMessages([
                'document' => ['الحد الأقصى للمستندات لكل عقار هو 5 مستندات.'],
            ]);
        }

        $mime = $this->detectMimeWithFinfo($file);
        if (!isset(self::ALLOWED_DOCUMENT_MIMES[$mime])) {
            throw ValidationException::withMessages([
                'document' => ['نوع المستند غير مسموح به (يُسمح فقط بـ PDF, JPEG, PNG, WEBP).'],
            ]);
        }

        $size = (int) $file->getSize();
        if ($size <= 0 || $size > self::MAX_DOCUMENT_SIZE_BYTES) {
            throw ValidationException::withMessages([
                'document' => ['حجم المستند يجب ألا يتجاوز 10 ميجابايت.'],
            ]);
        }

        $ext = self::ALLOWED_DOCUMENT_MIMES[$mime];
        $filename = Str::uuid()->toString() . '.' . $ext;
        $directory = "property_documents/{$property->id}";
        $originalName = $this->sanitizeOriginalName($file->getClientOriginalName());

        $path = Storage::disk('private')->putFileAs($directory, $file, $filename);
        if ($path === false) {
            throw new \RuntimeException('Failed to store property document on private disk.');
        }

        try {
            return $property->documents()->create([
                'uploaded_by' => $uploader->id,
                'document_type' => $documentType->value,
                'disk' => 'private',
                'file_path' => $path,
                'original_name' => $originalName,
                'mime_type' => $mime,
                'file_size_bytes' => $size,
            ]);
        } catch (\Throwable $e) {
            Storage::disk('private')->delete($path);
            throw $e;
        }
    }

    public function deleteDocument(PropertyDocument $document): void
    {
        $disk = $document->disk ?: 'private';
        $path = $document->file_path;

        $document->delete();
        Storage::disk($disk)->delete($path);
    }

    /**
     * Store a property video directly on the public disk (no FFmpeg required).
     *
     * @return array<string, mixed>
     */
    public function uploadVideo(Property $property, UploadedFile $file): array
    {
        $existing = is_array($property->videos) ? $property->videos : [];
        if (count($existing) >= self::MAX_VIDEOS_PER_PROPERTY) {
            throw ValidationException::withMessages([
                'video' => ['الحد الأقصى للفيديوهات لكل عقار هو فيديوهين فقط.'],
            ]);
        }

        $size = (int) $file->getSize();
        if ($size <= 0 || $size > self::MAX_VIDEO_SIZE_BYTES) {
            throw ValidationException::withMessages([
                'video' => ['حجم الفيديو يجب ألا يتجاوز 20 ميجابايت.'],
            ]);
        }

        $detectedMime = $this->detectValidatedVideoMime($file);
        if ($detectedMime === null || ! isset(self::ALLOWED_VIDEO_MIMES[$detectedMime])) {
            throw ValidationException::withMessages([
                'video' => ['نوع ملف الفيديو غير مدعوم. يُسمح فقط بصيغ MP4 و WebM.'],
            ]);
        }

        $ext = self::ALLOWED_VIDEO_MIMES[$detectedMime];
        $videoId = (string) Str::uuid();
        $directory = "properties/{$property->id}/videos";
        $filename = "{$videoId}.{$ext}";

        $path = Storage::disk('public')->putFileAs($directory, $file, $filename);
        if (! is_string($path) || $path === '') {
            throw ValidationException::withMessages([
                'video' => ['تعذر حفظ ملف الفيديو على الخادم.'],
            ]);
        }

        $entry = [
            'id' => $videoId,
            'path' => $path,
            'url' => Storage::disk('public')->url($path),
            'size_bytes' => $size,
            'mime_type' => $detectedMime,
            'thumbnail_url' => null,
        ];

        try {
            $existing[] = $entry;
            $property->videos = array_values($existing);
            $property->save();

            return $entry;
        } catch (\Throwable $e) {
            Storage::disk('public')->delete($path);
            throw $e;
        }
    }

    /**
     * Delete a property video by ID from storage and JSON column.
     *
     * @return array<int, array<string, mixed>>
     */
    public function deleteVideo(Property $property, string $videoId): array
    {
        $existing = is_array($property->videos) ? $property->videos : [];
        $remaining = [];
        $deletedPath = null;

        foreach ($existing as $item) {
            if (! is_array($item)) {
                continue;
            }
            $itemId = (string) ($item['id'] ?? '');
            if ($itemId === $videoId) {
                $deletedPath = isset($item['path']) ? (string) $item['path'] : null;
                continue;
            }
            $remaining[] = $item;
        }

        if ($deletedPath === null) {
            abort(404, 'الفيديو غير موجود.');
        }

        $property->videos = array_values($remaining);
        $property->save();

        if ($deletedPath !== '' && str_starts_with($deletedPath, "properties/{$property->id}/videos/") && ! str_contains($deletedPath, '..')) {
            Storage::disk('public')->delete($deletedPath);
        }

        return $property->formattedVideos();
    }

    private function detectValidatedVideoMime(UploadedFile $file): ?string
    {
        $realPath = $file->getRealPath();
        if ($realPath === false || ! is_file($realPath)) {
            return null;
        }

        $header = @file_get_contents($realPath, false, null, 0, 16);
        if (! is_string($header) || strlen($header) < 8) {
            return null;
        }

        $finfoMime = $this->detectMimeWithFinfo($file);

        // MP4 ISO Base Media File Format: bytes 4..7 == "ftyp"
        $hasMp4Magic = substr($header, 4, 4) === 'ftyp';
        // WebM / Matroska EBML header: 1A 45 DF A3
        $hasWebmMagic = str_starts_with($header, "\x1A\x45\xDF\xA3");

        if ($finfoMime === 'video/mp4' || ($hasMp4Magic && in_array($finfoMime, ['video/mp4', 'application/octet-stream', 'video/quicktime'], true))) {
            return 'video/mp4';
        }

        if ($finfoMime === 'video/webm' || ($hasWebmMagic && in_array($finfoMime, ['video/webm', 'video/x-matroska', 'application/octet-stream'], true))) {
            return 'video/webm';
        }

        return null;
    }

    private function detectMimeWithFinfo(UploadedFile $file): string
    {
        $realPath = $file->getRealPath();
        if ($realPath === false || !is_file($realPath)) {
            return '';
        }

        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $detected = $finfo->file($realPath);

        return is_string($detected) ? $detected : '';
    }

    private function sanitizeOriginalName(string $name): string
    {
        $base = basename(str_replace('\\', '/', $name));
        $clean = preg_replace('/[\x00-\x1F\x7F]/u', '', $base) ?? 'document';
        $clean = trim($clean);

        if ($clean === '') {
            return 'document';
        }

        return Str::limit($clean, 250, '');
    }
}

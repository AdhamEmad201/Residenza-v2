<?php

declare(strict_types=1);

namespace App\Modules\Media\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ImageOptimizationService
{
    public const DEFAULT_MAX_WIDTH = 1600;
    public const DEFAULT_QUALITY = 80;

    /**
     * Resizes an uploaded image proportionally to $maxWidth and encodes it as WebP (~80% quality)
     * on the public disk. Falls back safely to storing the original file if GD cannot decode it.
     *
     * @return array{path: string, mime_type: string, size_bytes: int}
     */
    public function storeOptimizedPublicImage(
        UploadedFile $file,
        string $directory,
        int $maxWidth = self::DEFAULT_MAX_WIDTH,
        int $quality = self::DEFAULT_QUALITY,
        string $fallbackExtension = 'jpg',
        string $fallbackMime = 'image/jpeg'
    ): array {
        $directory = trim($directory, '/');
        $realPath = $file->getRealPath();

        if ($realPath !== false && extension_loaded('gd') && function_exists('imagewebp')) {
            $encoded = $this->encodeToWebp($realPath, $maxWidth, $quality);
            if ($encoded !== null) {
                $path = "{$directory}/" . Str::uuid()->toString() . '.webp';
                $stored = Storage::disk('public')->put($path, $encoded);
                if ($stored) {
                    return [
                        'path' => $path,
                        'mime_type' => 'image/webp',
                        'size_bytes' => strlen($encoded),
                    ];
                }
            }
        }

        // Safe fallback: store original file as-is
        $filename = Str::uuid()->toString() . '.' . ltrim($fallbackExtension, '.');
        $path = Storage::disk('public')->putFileAs($directory, $file, $filename);
        if ($path === false) {
            throw new \RuntimeException('Failed to store uploaded image on public disk.');
        }

        return [
            'path' => (string) $path,
            'mime_type' => $fallbackMime,
            'size_bytes' => max(0, (int) $file->getSize()),
        ];
    }

    /**
     * Decodes a JPEG/PNG/WebP image via GD, resizes proportionally if wider than $maxWidth,
     * preserves alpha transparency, and returns binary WebP bytes.
     */
    public function encodeToWebp(string $filePath, int $maxWidth = self::DEFAULT_MAX_WIDTH, int $quality = self::DEFAULT_QUALITY): ?string
    {
        $info = @getimagesize($filePath);
        if ($info === false) {
            return null;
        }

        [$srcWidth, $srcHeight, $imageType] = $info;
        if ($srcWidth <= 0 || $srcHeight <= 0) {
            return null;
        }

        $source = match ($imageType) {
            IMAGETYPE_JPEG => @imagecreatefromjpeg($filePath),
            IMAGETYPE_PNG => @imagecreatefrompng($filePath),
            IMAGETYPE_WEBP => @imagecreatefromwebp($filePath),
            default => false,
        };

        if ($source === false) {
            return null;
        }

        try {
            if (! imageistruecolor($source)) {
                imagepalettetotruecolor($source);
            }

            $targetWidth = $srcWidth;
            $targetHeight = $srcHeight;

            if ($maxWidth > 0 && $srcWidth > $maxWidth) {
                $ratio = $maxWidth / $srcWidth;
                $targetWidth = $maxWidth;
                $targetHeight = max(1, (int) round($srcHeight * $ratio));
            }

            if ($targetWidth !== $srcWidth || $targetHeight !== $srcHeight) {
                $canvas = imagecreatetruecolor($targetWidth, $targetHeight);
                if ($canvas === false) {
                    return null;
                }
                imagealphablending($canvas, false);
                imagesavealpha($canvas, true);
                $transparent = imagecolorallocatealpha($canvas, 0, 0, 0, 127);
                imagefilledrectangle($canvas, 0, 0, $targetWidth, $targetHeight, $transparent);
                imagecopyresampled(
                    $canvas,
                    $source,
                    0,
                    0,
                    0,
                    0,
                    $targetWidth,
                    $targetHeight,
                    $srcWidth,
                    $srcHeight
                );
                imagedestroy($source);
                $source = $canvas;
            } else {
                imagealphablending($source, false);
                imagesavealpha($source, true);
            }

            ob_start();
            $ok = @imagewebp($source, null, max(1, min(100, $quality)));
            $bytes = ob_get_clean();

            if (! $ok || ! is_string($bytes) || $bytes === '') {
                return null;
            }

            return $bytes;
        } finally {
            imagedestroy($source);
        }
    }
}

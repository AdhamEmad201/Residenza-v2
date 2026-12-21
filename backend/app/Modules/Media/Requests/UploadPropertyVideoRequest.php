<?php

declare(strict_types=1);

namespace App\Modules\Media\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UploadPropertyVideoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'video' => [
                'required',
                'file',
                'max:20480', // 20 MB
                function (string $attribute, mixed $value, \Closure $fail): void {
                    if (! $value instanceof \Illuminate\Http\UploadedFile) {
                        $fail('الملف المرفوع غير صالح.');
                        return;
                    }
                    $ext = strtolower($value->getClientOriginalExtension());
                    if (! in_array($ext, ['mp4', 'webm'], true)) {
                        $fail('نوع ملف الفيديو غير مدعوم. يُسمح فقط بصيغ MP4 و WebM.');
                    }
                },
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'video.required' => 'يرجى اختيار ملف فيديو للرفع.',
            'video.file' => 'الملف المرفوع غير صالح.',
            'video.mimes' => 'نوع ملف الفيديو غير مدعوم. يُسمح فقط بصيغ MP4 و WebM.',
            'video.mimetypes' => 'نوع ملف الفيديو غير مدعوم. يُسمح فقط بصيغ MP4 و WebM.',
            'video.max' => 'حجم الفيديو يجب ألا يتجاوز 20 ميجابايت.',
        ];
    }
}

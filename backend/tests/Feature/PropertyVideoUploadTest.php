<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\PaymentMethod;
use App\Enums\TransactionType;
use App\Models\User;
use App\Modules\Property\Models\Property;
use App\Modules\Taxonomy\Models\Category;
use App\Modules\Taxonomy\Models\Location;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PropertyVideoUploadTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\SohagTaxonomySeeder::class);
    }

    private function createMp4FakeFile(string $name = 'tour.mp4'): UploadedFile
    {
        // Minimal valid ISO BMFF / MP4 ftyp box header so finfo & magic-byte checks pass
        $mp4Bytes = "\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom\x00\x00\x00\x08free";

        return UploadedFile::fake()->createWithContent($name, $mp4Bytes);
    }

    private function createWebmFakeFile(string $name = 'tour.webm'): UploadedFile
    {
        // Minimal valid EBML + WebM DocType header so finfo & magic-byte checks pass
        $webmBytes = "\x1A\x45\xDF\xA3\x9F\x42\x86\x81\x01\x42\xF7\x81\x01\x42\xF2\x81\x04\x42\xF3\x81\x08\x42\x82\x84webm\x42\x87\x81\x02\x42\x85\x81\x02";

        return UploadedFile::fake()->createWithContent($name, $webmBytes);
    }

    public function test_property_video_upload_validation_limit_deletion_and_resource_output(): void
    {
        Storage::fake('public');

        $owner = User::factory()->create();
        $admin = User::factory()->admin()->create();
        $category = Category::where('slug', 'apartment')->firstOrFail();
        $location = Location::where('slug', 'hayy-sharq')->firstOrFail();

        $property = Property::submitNew([
            'slug' => 'video-test-apartment',
            'category_id' => $category->id,
            'location_id' => $location->id,
            'transaction_type' => TransactionType::Sale,
            'payment_method' => PaymentMethod::Cash,
            'title_ar' => 'شقة تجريبية مع فيديو',
            'description_ar' => 'وصف تفصيلي للشقة التجريبية مع فيديو جولة داخلية.',
            'price_egp' => 1900000,
            'area_sqm' => 140,
            'address_details_ar' => 'حي الشرق - سوهاج',
            'contact_phone' => '01012345678',
            'contact_whatsapp' => '01012345678',
        ], $owner);

        Sanctum::actingAs($owner);

        // 1. Spoofed plain-text disguised as .mp4 must be rejected (422)
        $fakeTextMp4 = UploadedFile::fake()->createWithContent('evil.mp4', 'this is not a video file');
        $this->post("/api/v1/portal/properties/{$property->id}/videos", [
            'video' => $fakeTextMp4,
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['video']);

        // 2. Upload 1st valid MP4 video
        $res1 = $this->post("/api/v1/portal/properties/{$property->id}/videos", [
            'video' => $this->createMp4FakeFile('living-room.mp4'),
        ], ['Accept' => 'application/json']);

        $res1->assertStatus(201)
            ->assertJsonPath('data.video.mime_type', 'video/mp4')
            ->assertJsonCount(1, 'data.videos');

        $video1Id = (string) $res1->json('data.video.id');
        $video1Path = (string) $res1->json('data.video.path');
        Storage::disk('public')->assertExists($video1Path);

        // 3. Upload 2nd valid WebM video
        $res2 = $this->post("/api/v1/portal/properties/{$property->id}/videos", [
            'video' => $this->createWebmFakeFile('balcony.webm'),
        ], ['Accept' => 'application/json']);

        $res2->assertStatus(201)
            ->assertJsonPath('data.video.mime_type', 'video/webm')
            ->assertJsonCount(2, 'data.videos');

        // 4. 3rd video exceeds max 2 videos per property -> 422
        $this->post("/api/v1/portal/properties/{$property->id}/videos", [
            'video' => $this->createMp4FakeFile('third.mp4'),
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['video']);

        // 5. Approve property and verify PublicPropertyResource exposes videos array
        $property->fresh()->approve($admin);

        $publicRes = $this->getJson("/api/v1/properties/{$property->slug}");
        $publicRes->assertOk()
            ->assertJsonCount(2, 'data.videos')
            ->assertJsonPath('data.videos.0.id', $video1Id)
            ->assertJsonPath('data.videos.0.mime_type', 'video/mp4');

        // 6. Delete first video removes from DB and storage
        $this->deleteJson("/api/v1/portal/properties/{$property->id}/videos/{$video1Id}")
            ->assertOk()
            ->assertJsonCount(1, 'data.videos');

        Storage::disk('public')->assertMissing($video1Path);
    }
}

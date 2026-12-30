<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\User;
use Database\Seeders\CreatorSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class CreatorStudioDemoTest extends TestCase
{
    use RefreshDatabase;

    private function fakePng(string $name = 'cover.png'): UploadedFile
    {
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=');

        return UploadedFile::fake()->createWithContent($name, $png);
    }

    public function test_register_defaults_to_user_role_even_when_creator_sent(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => 'Viewer Test',
            'email' => 'viewer@flipplay.test',
            'password' => 'password123',
            'role' => 'creator',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('user.email', 'viewer@flipplay.test')
            ->assertJsonPath('user.role', 'user');
    }

    public function test_unauthenticated_requests_return_401_json_without_accept_header(): void
    {
        $this->get('/api/auth/me')
            ->assertStatus(401)
            ->assertJson(['message' => 'Unauthenticated.']);

        $this->get('/api/creator-studio/media')
            ->assertStatus(401)
            ->assertJson(['message' => 'Unauthenticated.']);
    }

    public function test_login_me_and_logout_invalidates_token(): void
    {
        $this->seed(CreatorSeeder::class);

        $login = $this->postJson('/api/auth/login', [
            'email' => 'creator@flipplay.test',
            'password' => 'creator123',
        ]);

        $login->assertStatus(200)
            ->assertJsonPath('user.role', 'creator')
            ->assertJsonStructure(['message', 'user', 'token']);

        $token = $login->json('token');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/auth/me')
            ->assertStatus(200)
            ->assertJsonPath('user.email', 'creator@flipplay.test');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/auth/logout')
            ->assertStatus(200)
            ->assertJson(['message' => 'Successfully logged out']);

        // Reset guard cache in-process and verify blacklisted token is rejected
        auth('api')->forgetUser();

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/auth/me')
            ->assertStatus(401);
    }

    public function test_user_role_is_forbidden_from_creator_studio_endpoints(): void
    {
        $user = User::create([
            'name' => 'Regular User',
            'email' => 'user@flipplay.test',
            'password' => 'password123',
        ]);
        $media = Media::create([
            'title' => 'Frieren',
            'type' => 'series',
            'genres' => ['Fantasy'],
            'score' => 9.3,
            'synopsis' => 'Fantasy journey.',
        ]);

        $token = auth('api')->login($user);
        $headers = ['Authorization' => 'Bearer '.$token];

        $this->withHeaders($headers)->getJson('/api/creator-studio/media')->assertStatus(403);
        $this->withHeaders($headers)->getJson('/api/creator-studio/media/'.$media->id)->assertStatus(403);
        $this->withHeaders($headers)->postJson('/api/creator-studio/media', ['title' => 'Blocked'])->assertStatus(403);
        $this->withHeaders($headers)->patchJson('/api/creator-studio/media/'.$media->id, ['title' => 'Blocked'])->assertStatus(403);
        $this->withHeaders($headers)->deleteJson('/api/creator-studio/media/'.$media->id)->assertStatus(403);
    }

    public function test_creator_studio_crud_and_thumbnail_upload_and_validation(): void
    {
        Storage::fake('public');
        $this->seed(CreatorSeeder::class);

        $token = $this->postJson('/api/auth/login', [
            'email' => 'creator@flipplay.test',
            'password' => 'creator123',
        ])->json('token');

        $headers = ['Authorization' => 'Bearer '.$token];

        // Validation fails for non-image upload
        $badFile = UploadedFile::fake()->create('script.txt', 10, 'text/plain');
        $this->withHeaders($headers)->post('/api/creator-studio/media', [
            'title' => 'Invalid File Test',
            'type' => 'movie',
            'genres' => ['Action'],
            'score' => 8.0,
            'synopsis' => 'Testing invalid file.',
            'thumbnail' => $badFile,
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['thumbnail']);

        // Create with valid PNG thumbnail
        $create = $this->withHeaders($headers)->post('/api/creator-studio/media', [
            'title' => 'Solo Leveling',
            'type' => 'series',
            'genres' => ['Action', 'Fantasy'],
            'score' => 8.9,
            'synopsis' => 'Shadow Monarch.',
            'episodes' => 12,
            'thumbnail' => $this->fakePng('solo.png'),
        ]);

        $create->assertStatus(201);
        $mediaId = $create->json('data.id');
        $oldPath = $create->json('data.thumbnail');
        $this->assertNotNull($oldPath);
        $this->assertStringContainsString('/storage/'.$oldPath, $create->json('data.thumbnail_url'));
        Storage::disk('public')->assertExists($oldPath);

        // Read in Creator Studio & Public catalog
        $this->withHeaders($headers)->getJson('/api/creator-studio/media')->assertStatus(200);
        $this->getJson('/api/media/'.$mediaId)->assertStatus(200)->assertJsonPath('data.title', 'Solo Leveling');

        // Update with new thumbnail via POST + _method=PATCH
        $update = $this->withHeaders($headers)->post('/api/creator-studio/media/'.$mediaId, [
            '_method' => 'PATCH',
            'title' => 'Solo Leveling S2',
            'thumbnail' => $this->fakePng('solo2.png'),
        ]);

        $update->assertStatus(200)->assertJsonPath('data.title', 'Solo Leveling S2');
        $newPath = $update->json('data.thumbnail');
        Storage::disk('public')->assertMissing($oldPath);
        Storage::disk('public')->assertExists($newPath);

        // Delete removes DB record and file
        $this->withHeaders($headers)->deleteJson('/api/creator-studio/media/'.$mediaId)
            ->assertStatus(200);
        Storage::disk('public')->assertMissing($newPath);
    }
}


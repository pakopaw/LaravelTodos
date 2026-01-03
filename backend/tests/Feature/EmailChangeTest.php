<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Config;
use Tests\TestCase;
use Carbon\Carbon;

/**
 * Test suite for Email Change functionality - Part 3: Advanced Backend Features
 * 
 * Tests cover:
 * - Initiating email change via UserController::update()
 * - Confirming email change via AuthController::confirmEmailChange()
 * - Token expiration handling
 * - Email validation
 * - Security checks
 */
class EmailChangeTest extends TestCase
{
    use RefreshDatabase;

    protected $mailPath;

    protected function setUp(): void
    {
        parent::setUp();
        
        // Use file mailer for tests to match production
        config(['mail.default' => 'file']);
        
        // Get the mail storage path from config
        $this->mailPath = Config::get('mail.mailers.file.path', storage_path('app/mails'));
        
        // Ensure the directory exists
        if (!File::exists($this->mailPath)) {
            File::makeDirectory($this->mailPath, 0755, true);
        }
        
        // Clear any existing emails before each test
        if (File::exists($this->mailPath)) {
            File::cleanDirectory($this->mailPath);
        }
    }

    /**
     * Test initiating email change with valid data
     */
    public function test_user_can_initiate_email_change(): void
    {
        $user = User::factory()->create([
            'email' => 'old@example.com',
            'password' => Hash::make('password123'),
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $user->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'email' => 'new@example.com',
            ]);

        $response->assertStatus(200)
            ->assertJsonStructure([
                'user',
                'email_changed',
            ])
            ->assertJson([
                'email_changed' => true,
            ]);

        // Verify user data was updated
        $user->refresh();
        $this->assertEquals('old@example.com', $user->email); // Old email should remain
        $this->assertEquals('new@example.com', $user->new_email);
        $this->assertNotNull($user->email_verification_token);
        $this->assertNotNull($user->email_change_expires_at);

        // Verify email was sent by checking files
        $emlFiles = collect(File::files($this->mailPath))
            ->filter(fn($file) => $file->getExtension() === 'eml');
        $this->assertGreaterThan(0, $emlFiles->count(), 'Email file should be created');
        
        // Verify email content contains old email address
        $latestFile = $emlFiles->sortByDesc(fn($file) => $file->getMTime())->first();
        $fileContent = File::get($latestFile->getPathname());
        $this->assertStringContainsString('old@example.com', $fileContent, 'Email should be sent to old address');
    }

    /**
     * Test that email change request generates token and expiration
     */
    public function test_email_change_generates_token_and_expiration(): void
    {
        $user = User::factory()->create([
            'email' => 'old@example.com',
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $user->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'email' => 'new@example.com',
            ]);

        $response->assertStatus(200);

        $user->refresh();
        
        // Verify token was generated
        $this->assertNotNull($user->email_verification_token);
        $this->assertEquals(60, strlen($user->email_verification_token));

        // Verify expiration is set to 1 hour from now
        $this->assertNotNull($user->email_change_expires_at);
        $expectedExpiration = Carbon::now()->addHour();
        $this->assertTrue(
            $user->email_change_expires_at->diffInMinutes($expectedExpiration) < 2,
            'Expiration should be approximately 1 hour from now'
        );
    }

    /**
     * Test that email change sends confirmation email to old email
     */
    public function test_email_change_sends_confirmation_to_old_email(): void
    {
        $user = User::factory()->create([
            'email' => 'old@example.com',
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $user->createToken('test-token')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'email' => 'new@example.com',
            ]);

        // Verify email was sent to old email address by checking files
        $emlFiles = collect(File::files($this->mailPath))
            ->filter(fn($file) => $file->getExtension() === 'eml');
        $this->assertGreaterThan(0, $emlFiles->count(), 'Email file should be created');
        
        $latestFile = $emlFiles->sortByDesc(fn($file) => $file->getMTime())->first();
        $fileContent = File::get($latestFile->getPathname());
        $this->assertStringContainsString('old@example.com', $fileContent, 'Email should be sent to old address');
        $this->assertStringContainsString('Potwierdzenie zmiany adresu e-mail', $fileContent, 'Email should have correct subject');
    }

    /**
     * Test that user cannot change email to the same email
     */
    public function test_user_cannot_change_email_to_same_email(): void
    {
        $filesBefore = count(File::files($this->mailPath));

        $user = User::factory()->create([
            'email' => 'test@example.com',
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $user->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'email' => 'test@example.com',
            ]);

        $response->assertStatus(200)
            ->assertJson([
                'email_changed' => false,
            ]);

        $user->refresh();
        $this->assertNull($user->new_email);
        $this->assertNull($user->email_change_expires_at);

        // Verify no email was sent
        $filesAfter = count(File::files($this->mailPath));
        $this->assertEquals($filesBefore, $filesAfter, 'No email should be sent when email is unchanged');
    }

    /**
     * Test that user cannot change email to already used email
     */
    public function test_user_cannot_change_email_to_existing_email(): void
    {
        $filesBefore = count(File::files($this->mailPath));

        $user1 = User::factory()->create([
            'email' => 'user1@example.com',
            'status' => User::STATUS_ACTIVE,
        ]);

        $user2 = User::factory()->create([
            'email' => 'user2@example.com',
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $user1->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user1->id}", [
                'email' => 'user2@example.com',
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['email']);

        $user1->refresh();
        $this->assertNull($user1->new_email);

        // Verify no email was sent
        $filesAfter = count(File::files($this->mailPath));
        $this->assertEquals($filesBefore, $filesAfter, 'No email should be sent when validation fails');
    }

    /**
     * Test confirming email change with valid token
     */
    public function test_user_can_confirm_email_change_with_valid_token(): void
    {
        $user = User::factory()->create([
            'email' => 'old@example.com',
            'new_email' => 'new@example.com',
            'email_verification_token' => 'valid-token-123',
            'email_change_expires_at' => Carbon::now()->addHour(),
            'status' => User::STATUS_ACTIVE,
        ]);

        $response = $this->getJson('/api/confirm-email-change/valid-token-123');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'message',
                'old_email',
                'new_email',
                'user',
            ])
            ->assertJson([
                'old_email' => 'old@example.com',
                'new_email' => 'new@example.com',
            ]);

        // Verify email was changed
        $user->refresh();
        $this->assertEquals('new@example.com', $user->email);
        $this->assertNull($user->new_email);
        $this->assertNull($user->email_verification_token);
        $this->assertNull($user->email_change_expires_at);
    }

    /**
     * Test confirming email change fails with invalid token
     */
    public function test_confirm_email_change_fails_with_invalid_token(): void
    {
        $user = User::factory()->create([
            'email' => 'old@example.com',
            'new_email' => 'new@example.com',
            'email_verification_token' => 'valid-token-123',
            'email_change_expires_at' => Carbon::now()->addHour(),
        ]);

        $response = $this->getJson('/api/confirm-email-change/invalid-token-456');

        $response->assertStatus(404)
            ->assertJson([
                'message' => 'Nieprawidłowy lub wygasły token potwierdzający zmianę e-maila.',
            ]);

        // Verify email was not changed
        $user->refresh();
        $this->assertEquals('old@example.com', $user->email);
        $this->assertEquals('new@example.com', $user->new_email);
    }

    /**
     * Test confirming email change fails with expired token
     */
    public function test_confirm_email_change_fails_with_expired_token(): void
    {
        $user = User::factory()->create([
            'email' => 'old@example.com',
            'new_email' => 'new@example.com',
            'email_verification_token' => 'expired-token-123',
            'email_change_expires_at' => Carbon::now()->subHour(), // Expired 1 hour ago
        ]);

        $response = $this->getJson('/api/confirm-email-change/expired-token-123');

        $response->assertStatus(400)
            ->assertJson([
                'message' => 'Token potwierdzający zmianę e-maila wygasł. Zmień e-mail ponownie w ustawieniach profilu.',
            ]);

        // Verify expired data was cleared
        $user->refresh();
        $this->assertEquals('old@example.com', $user->email);
        $this->assertNull($user->new_email);
        $this->assertNull($user->email_verification_token);
        $this->assertNull($user->email_change_expires_at);
    }

    /**
     * Test confirming email change fails with empty token
     */
    public function test_confirm_email_change_fails_with_empty_token(): void
    {
        // Empty token results in route not found (404)
        $response = $this->getJson('/api/confirm-email-change/');

        $response->assertStatus(404);
        
        // Alternative: test with empty string token if route allows it
        // This would require route parameter to be optional, which it's not
        // So we just verify 404 is returned for missing token
    }

    /**
     * Test that user can have only one pending email change at a time
     */
    public function test_user_can_have_only_one_pending_email_change(): void
    {
        $user = User::factory()->create([
            'email' => 'old@example.com',
            'new_email' => 'first-new@example.com',
            'email_verification_token' => 'first-token-123',
            'email_change_expires_at' => Carbon::now()->addHour(),
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $user->createToken('test-token')->plainTextToken;

        // Request second email change
        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'email' => 'second-new@example.com',
            ]);

        $response->assertStatus(200);

        $user->refresh();
        
        // Verify old change request was replaced
        $this->assertEquals('second-new@example.com', $user->new_email);
        $this->assertNotEquals('first-token-123', $user->email_verification_token);
    }

    /**
     * Test that email change works with other profile updates
     */
    public function test_email_change_works_with_other_profile_updates(): void
    {
        $user = User::factory()->create([
            'email' => 'old@example.com',
            'name' => 'Old Name',
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $user->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'email' => 'new@example.com',
                'name' => 'New Name',
            ]);

        $response->assertStatus(200)
            ->assertJson([
                'email_changed' => true,
            ]);

        $user->refresh();
        $this->assertEquals('New Name', $user->name);
        $this->assertEquals('old@example.com', $user->email); // Old email until confirmed
        $this->assertEquals('new@example.com', $user->new_email);
    }

    /**
     * Test that email change requires authentication
     */
    public function test_email_change_requires_authentication(): void
    {
        $user = User::factory()->create([
            'email' => 'old@example.com',
        ]);

        $response = $this->patchJson("/api/user/{$user->id}", [
            'email' => 'new@example.com',
        ]);

        $response->assertStatus(401);
    }

    /**
     * Test that user can only change their own email (unless admin)
     */
    public function test_user_can_only_change_own_email(): void
    {
        $user1 = User::factory()->create([
            'email' => 'user1@example.com',
            'status' => User::STATUS_ACTIVE,
        ]);

        $user2 = User::factory()->create([
            'email' => 'user2@example.com',
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $user1->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user2->id}", [
                'email' => 'new@example.com',
            ]);

        $response->assertStatus(403);
    }

    /**
     * Test that admin can change any user's email
     */
    public function test_admin_can_change_any_user_email(): void
    {
        $admin = User::factory()->create([
            'email' => 'admin@example.com',
            'status' => User::STATUS_ADMIN,
        ]);

        $user = User::factory()->create([
            'email' => 'user@example.com',
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $admin->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'email' => 'new@example.com',
            ]);

        $response->assertStatus(200)
            ->assertJson([
                'email_changed' => true,
            ]);

        $user->refresh();
        $this->assertEquals('new@example.com', $user->new_email);
    }

    /**
     * Test that email validation works correctly
     */
    public function test_email_change_validates_email_format(): void
    {
        $user = User::factory()->create([
            'email' => 'old@example.com',
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $user->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'email' => 'invalid-email',
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    /**
     * Test that confirmed email change returns updated user object
     */
    public function test_confirm_email_change_returns_updated_user(): void
    {
        $user = User::factory()->create([
            'email' => 'old@example.com',
            'new_email' => 'new@example.com',
            'email_verification_token' => 'valid-token-123',
            'email_change_expires_at' => Carbon::now()->addHour(),
            'status' => User::STATUS_ACTIVE,
        ]);

        $response = $this->getJson('/api/confirm-email-change/valid-token-123');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'user' => [
                    'id',
                    'name',
                    'email',
                    'status',
                ],
            ])
            ->assertJson([
                'user' => [
                    'email' => 'new@example.com',
                ],
            ]);
    }
}


<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/**
 * Test suite for AuthController - Part 1: Basic Authentication
 * 
 * Requirements:
 * - SQLite extension must be installed for PHP (php-sqlite3)
 *   OR configure MySQL in phpunit.xml with proper credentials
 * - Database migrations will run automatically via RefreshDatabase trait
 */
class AuthControllerTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        
        // Use file mailer for tests to match production
        config(['mail.default' => 'file']);
    }

    /**
     * Test user registration with valid data
     */
    public function test_user_can_register_with_valid_data(): void
    {
        $userData = [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ];

        $response = $this->postJson('/api/register', $userData);

        $response->assertStatus(201)
            ->assertJsonStructure([
                'message',
                'user' => [
                    'id',
                    'name',
                    'email',
                    'status',
                    'email_verification_token',
                ]
            ]);

        // Assert user was created in database
        $this->assertDatabaseHas('users', [
            'email' => 'john@example.com',
            'name' => 'John Doe',
            'status' => User::STATUS_INACTIVE,
        ]);

        // Assert user has verification token
        $user = User::where('email', 'john@example.com')->first();
        $this->assertNotNull($user->email_verification_token);
        $this->assertNull($user->email_verified_at);
        $this->assertEquals(User::STATUS_INACTIVE, $user->status);

        // Assert password is hashed
        $this->assertTrue(Hash::check('password123', $user->password));
    }

    /**
     * Test user registration fails with missing required fields
     */
    public function test_user_registration_fails_with_missing_fields(): void
    {
        $response = $this->postJson('/api/register', []);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'email', 'password', 'password_confirmation']);
    }

    /**
     * Test user registration fails with invalid email
     */
    public function test_user_registration_fails_with_invalid_email(): void
    {
        $userData = [
            'name' => 'John Doe',
            'email' => 'invalid-email',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ];

        $response = $this->postJson('/api/register', $userData);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    /**
     * Test user registration fails with duplicate email
     */
    public function test_user_registration_fails_with_duplicate_email(): void
    {
        // Create existing user
        User::factory()->create([
            'email' => 'existing@example.com',
        ]);

        $userData = [
            'name' => 'John Doe',
            'email' => 'existing@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ];

        $response = $this->postJson('/api/register', $userData);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    /**
     * Test user registration fails with short password
     */
    public function test_user_registration_fails_with_short_password(): void
    {
        $userData = [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'password' => 'short',
            'password_confirmation' => 'short',
        ];

        $response = $this->postJson('/api/register', $userData);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['password']);
    }

    /**
     * Test user registration fails with mismatched password confirmation
     */
    public function test_user_registration_fails_with_mismatched_password_confirmation(): void
    {
        $userData = [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'password' => 'password123',
            'password_confirmation' => 'different123',
        ];

        $response = $this->postJson('/api/register', $userData);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['password']);
    }

    /**
     * Test user registration sends verification email
     */
    public function test_user_registration_sends_verification_email(): void
    {
        $userData = [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ];

        $response = $this->postJson('/api/register', $userData);

        $response->assertStatus(201);

        // Check that email was sent (saved as .eml file)
        $mailPath = config('mail.mailers.file.path', storage_path('app/mails'));
        $emlFiles = collect(\Illuminate\Support\Facades\File::files($mailPath))
            ->filter(fn($file) => $file->getExtension() === 'eml');

        $this->assertGreaterThan(0, $emlFiles->count(), 'Verification email should be sent');

        // Verify that user has token and email was sent
        // We don't check email content as it's in MIME format and token may be encoded/split
        $user = User::where('email', 'john@example.com')->first();
        $this->assertNotNull($user->email_verification_token, 'User should have verification token');
        
        // Verify email contains user's email address
        $latestFile = $emlFiles->sortByDesc(fn($file) => $file->getMTime())->first();
        $fileContent = \Illuminate\Support\Facades\File::get($latestFile->getPathname());
        $this->assertStringContainsString('john@example.com', $fileContent, 'Email should contain user email');
    }

    /**
     * Test email verification with valid token
     */
    public function test_email_verification_with_valid_token(): void
    {
        $user = User::factory()->create([
            'email' => 'john@example.com',
            'status' => User::STATUS_INACTIVE,
            'email_verification_token' => 'test-token-123',
            'email_verified_at' => null,
        ]);

        $response = $this->getJson("/api/verify-email/test-token-123");

        $response->assertStatus(200)
            ->assertJson([
                'message' => 'success',
            ]);

        // Assert user is now active
        $user->refresh();
        $this->assertEquals(User::STATUS_ACTIVE, $user->status);
        $this->assertNotNull($user->email_verified_at);
        $this->assertNull($user->email_verification_token);
    }

    /**
     * Test email verification fails with invalid token
     */
    public function test_email_verification_fails_with_invalid_token(): void
    {
        $response = $this->getJson("/api/verify-email/invalid-token-123");

        $response->assertStatus(404)
            ->assertJson([
                'message' => 'Nieprawidłowy token weryfikacyjny.',
            ]);
    }

    /**
     * Test email verification fails with empty token
     */
    public function test_email_verification_fails_with_empty_token(): void
    {
        $response = $this->getJson("/api/verify-email/");

        $response->assertStatus(404);
    }

    /**
     * Test email verification returns already_active for already verified user
     */
    public function test_email_verification_returns_already_active_for_verified_user(): void
    {
        $user = User::factory()->create([
            'email' => 'john@example.com',
            'status' => User::STATUS_ACTIVE,
            'email_verification_token' => 'test-token-123',
            'email_verified_at' => now(),
        ]);

        $response = $this->getJson("/api/verify-email/test-token-123");

        $response->assertStatus(200)
            ->assertJson([
                'message' => 'already_active',
            ]);
    }

    /**
     * Test user can login with valid credentials
     */
    public function test_user_can_login_with_valid_credentials(): void
    {
        $user = User::factory()->create([
            'email' => 'john@example.com',
            'password' => Hash::make('password123'),
            'status' => User::STATUS_ACTIVE,
            'email_verified_at' => now(),
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'john@example.com',
            'password' => 'password123',
        ]);

        $response->assertStatus(200)
            ->assertJsonStructure([
                'token',
                'user' => [
                    'id',
                    'name',
                    'email',
                ]
            ]);

        $this->assertNotNull($response->json('token'));
    }

    /**
     * Test login fails with invalid email
     */
    public function test_login_fails_with_invalid_email(): void
    {
        $response = $this->postJson('/api/login', [
            'email' => 'nonexistent@example.com',
            'password' => 'password123',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    /**
     * Test login fails with invalid password
     */
    public function test_login_fails_with_invalid_password(): void
    {
        $user = User::factory()->create([
            'email' => 'john@example.com',
            'password' => Hash::make('password123'),
            'status' => User::STATUS_ACTIVE,
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'john@example.com',
            'password' => 'wrong-password',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    /**
     * Test login fails for inactive user
     */
    public function test_login_fails_for_inactive_user(): void
    {
        $user = User::factory()->create([
            'email' => 'john@example.com',
            'password' => Hash::make('password123'),
            'status' => User::STATUS_INACTIVE,
            'email_verified_at' => null,
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'john@example.com',
            'password' => 'password123',
        ]);

        $response->assertStatus(403)
            ->assertJson([
                'error' => 'Twoje konto jest nieaktywne. Sprawdź link aktywacyjny na mailu.',
            ]);
    }

    /**
     * Test login clears email_verification_token after successful login
     */
    public function test_login_clears_email_verification_token(): void
    {
        $user = User::factory()->create([
            'email' => 'john@example.com',
            'password' => Hash::make('password123'),
            'status' => User::STATUS_ACTIVE,
            'email_verification_token' => 'some-token-123',
            'email_verified_at' => now(),
        ]);

        $this->assertNotNull($user->email_verification_token);

        $response = $this->postJson('/api/login', [
            'email' => 'john@example.com',
            'password' => 'password123',
        ]);

        $response->assertStatus(200);

        $user->refresh();
        $this->assertNull($user->email_verification_token);
    }

    /**
     * Test login does not clear token if it's already null
     */
    public function test_login_handles_null_verification_token(): void
    {
        $user = User::factory()->create([
            'email' => 'john@example.com',
            'password' => Hash::make('password123'),
            'status' => User::STATUS_ACTIVE,
            'email_verification_token' => null,
            'email_verified_at' => now(),
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'john@example.com',
            'password' => 'password123',
        ]);

        $response->assertStatus(200);

        $user->refresh();
        $this->assertNull($user->email_verification_token);
    }

    /**
     * Test login fails with missing required fields
     */
    public function test_login_fails_with_missing_fields(): void
    {
        $response = $this->postJson('/api/login', []);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['email', 'password']);
    }

    /**
     * Test login fails with invalid email format
     */
    public function test_login_fails_with_invalid_email_format(): void
    {
        $response = $this->postJson('/api/login', [
            'email' => 'invalid-email',
            'password' => 'password123',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    /**
     * Test login does not work for deleted users
     */
    public function test_login_fails_for_deleted_user(): void
    {
        $user = User::factory()->create([
            'email' => 'john@example.com',
            'password' => Hash::make('password123'),
            'status' => User::STATUS_DELETED,
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'john@example.com',
            'password' => 'password123',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    // ============================================
    // Password Reset Tests
    // ============================================

    /**
     * Test forgot password with valid email
     */
    public function test_forgot_password_with_valid_email(): void
    {
        $user = User::factory()->create([
            'email' => 'john@example.com',
            'status' => User::STATUS_ACTIVE,
        ]);

        $response = $this->postJson('/api/forgot-password', [
            'email' => 'john@example.com',
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'message' => 'Wysłaliśmy link do resetu hasła, sprawdź podany adres e-mail.'
            ]);

        // Assert token was generated
        $user->refresh();
        $this->assertNotNull($user->email_verification_token);
        $this->assertNotNull($user->password_reset_expires_at);
        
        // Assert expiration is approximately 1 hour from now
        $expectedExpiration = now()->addHour();
        $this->assertTrue(
            $user->password_reset_expires_at->diffInMinutes($expectedExpiration) < 5,
            'Password reset expiration should be approximately 1 hour from now'
        );
    }

    /**
     * Test forgot password sends reset email
     */
    public function test_forgot_password_sends_reset_email(): void
    {
        $user = User::factory()->create([
            'email' => 'john@example.com',
            'status' => User::STATUS_ACTIVE,
        ]);

        $response = $this->postJson('/api/forgot-password', [
            'email' => 'john@example.com',
        ]);

        $response->assertStatus(200);

        // Refresh user to get the generated token
        $user->refresh();
        $this->assertNotNull($user->email_verification_token, 'Token should be generated');

        // Check that email was sent (saved as .eml file)
        $mailPath = config('mail.mailers.file.path', storage_path('app/mails'));
        $emlFiles = collect(\Illuminate\Support\Facades\File::files($mailPath))
            ->filter(fn($file) => $file->getExtension() === 'eml');

        $this->assertGreaterThan(0, $emlFiles->count(), 'Password reset email should be sent');

        // Verify that user has token and email was sent
        // We don't check email content as it's in MIME format and token may be encoded/split
        $user->refresh();
        $this->assertNotNull($user->email_verification_token, 'User should have reset token');
        $this->assertNotNull($user->password_reset_expires_at, 'User should have expiration time');
        
        // Verify email contains user's email address
        $latestFile = $emlFiles->sortByDesc(fn($file) => $file->getMTime())->first();
        $fileContent = \Illuminate\Support\Facades\File::get($latestFile->getPathname());
        $this->assertStringContainsString('john@example.com', $fileContent, 'Email should contain user email');
    }

    /**
     * Test forgot password fails with invalid email format
     */
    public function test_forgot_password_fails_with_invalid_email(): void
    {
        $response = $this->postJson('/api/forgot-password', [
            'email' => 'invalid-email',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    /**
     * Test forgot password fails with missing email
     */
    public function test_forgot_password_fails_with_missing_email(): void
    {
        $response = $this->postJson('/api/forgot-password', []);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    /**
     * Test forgot password fails with non-existent email (validation rule exists:users,email)
     * 
     * Note: Current implementation uses 'exists:users,email' validation which will fail
     * for non-existent emails. This is a security trade-off - revealing email existence.
     * If you want to hide email existence, remove 'exists' rule and handle it in code.
     */
    public function test_forgot_password_fails_with_non_existent_email(): void
    {
        $response = $this->postJson('/api/forgot-password', [
            'email' => 'nonexistent@example.com',
        ]);

        // Current implementation validates email existence, so it returns 422
        $response->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    /**
     * Test validate reset token with valid token
     */
    public function test_validate_reset_token_with_valid_token(): void
    {
        $user = User::factory()->create([
            'email' => 'john@example.com',
            'email_verification_token' => 'test-token-123',
            'password_reset_expires_at' => now()->addHour(),
        ]);

        $response = $this->getJson('/api/reset-password/test-token-123');

        $response->assertStatus(200)
            ->assertJson([
                'valid' => true,
                'message' => 'Token jest prawidłowy.'
            ]);
    }

    /**
     * Test validate reset token fails with invalid token
     */
    public function test_validate_reset_token_fails_with_invalid_token(): void
    {
        $response = $this->getJson('/api/reset-password/invalid-token-123');

        $response->assertStatus(404)
            ->assertJson([
                'valid' => false,
                'message' => 'Nieprawidłowy lub wygasły token resetowania hasła.'
            ]);
    }

    /**
     * Test validate reset token fails with empty/invalid token
     * 
     * Note: Route requires token parameter. We test with a clearly invalid token
     * that doesn't exist in database, which should return 404.
     */
    public function test_validate_reset_token_fails_with_empty_token(): void
    {
        // Test with a non-existent token (simulating empty/invalid token)
        // The route requires a token parameter, so we use a clearly invalid one
        $response = $this->getJson('/api/reset-password/empty-token-test');

        // Should return 404 for invalid token
        $response->assertStatus(404)
            ->assertJson([
                'valid' => false,
                'message' => 'Nieprawidłowy lub wygasły token resetowania hasła.'
            ]);
    }

    /**
     * Test validate reset token fails with expired token
     */
    public function test_validate_reset_token_fails_with_expired_token(): void
    {
        $user = User::factory()->create([
            'email' => 'john@example.com',
            'email_verification_token' => 'expired-token-123',
            'password_reset_expires_at' => now()->subHour(), // Expired 1 hour ago
        ]);

        $response = $this->getJson('/api/reset-password/expired-token-123');

        $response->assertStatus(400)
            ->assertJson([
                'valid' => false,
                'message' => 'Token resetowania hasła wygasł. Poproś o nowy link.'
            ]);
    }

    /**
     * Test reset password with valid token and password
     */
    public function test_reset_password_with_valid_token(): void
    {
        $user = User::factory()->create([
            'email' => 'john@example.com',
            'password' => Hash::make('old-password'),
            'email_verification_token' => 'reset-token-123',
            'password_reset_expires_at' => now()->addHour(),
        ]);

        $oldPasswordHash = $user->password;

        $response = $this->postJson('/api/reset-password', [
            'token' => 'reset-token-123',
            'password' => 'new-password123',
            'password_confirmation' => 'new-password123',
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'message' => 'Hasło zostało pomyślnie zresetowane. Możesz się teraz zalogować.'
            ]);

        // Assert password was changed
        $user->refresh();
        $this->assertNotEquals($oldPasswordHash, $user->password);
        $this->assertTrue(Hash::check('new-password123', $user->password));

        // Assert token and expiration were cleared
        $this->assertNull($user->email_verification_token);
        $this->assertNull($user->password_reset_expires_at);
    }

    /**
     * Test reset password fails with invalid token
     */
    public function test_reset_password_fails_with_invalid_token(): void
    {
        $response = $this->postJson('/api/reset-password', [
            'token' => 'invalid-token-123',
            'password' => 'new-password123',
            'password_confirmation' => 'new-password123',
        ]);

        $response->assertStatus(404)
            ->assertJson([
                'message' => 'Nieprawidłowy token resetowania hasła.'
            ]);
    }

    /**
     * Test reset password fails with expired token
     */
    public function test_reset_password_fails_with_expired_token(): void
    {
        $user = User::factory()->create([
            'email' => 'john@example.com',
            'email_verification_token' => 'expired-token-123',
            'password_reset_expires_at' => now()->subHour(), // Expired 1 hour ago
        ]);

        $response = $this->postJson('/api/reset-password', [
            'token' => 'expired-token-123',
            'password' => 'new-password123',
            'password_confirmation' => 'new-password123',
        ]);

        $response->assertStatus(400)
            ->assertJson([
                'message' => 'Token resetowania hasła wygasł. Poproś o nowy link.'
            ]);
    }

    /**
     * Test reset password fails with short password
     */
    public function test_reset_password_fails_with_short_password(): void
    {
        $user = User::factory()->create([
            'email' => 'john@example.com',
            'email_verification_token' => 'reset-token-123',
            'password_reset_expires_at' => now()->addHour(),
        ]);

        $response = $this->postJson('/api/reset-password', [
            'token' => 'reset-token-123',
            'password' => 'short',
            'password_confirmation' => 'short',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['password']);
    }

    /**
     * Test reset password fails with mismatched password confirmation
     */
    public function test_reset_password_fails_with_mismatched_confirmation(): void
    {
        $user = User::factory()->create([
            'email' => 'john@example.com',
            'email_verification_token' => 'reset-token-123',
            'password_reset_expires_at' => now()->addHour(),
        ]);

        $response = $this->postJson('/api/reset-password', [
            'token' => 'reset-token-123',
            'password' => 'new-password123',
            'password_confirmation' => 'different-password',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['password']);
    }

    /**
     * Test reset password fails with missing required fields
     */
    public function test_reset_password_fails_with_missing_fields(): void
    {
        $response = $this->postJson('/api/reset-password', []);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['token', 'password', 'password_confirmation']);
    }

    /**
     * Test reset password invalidates all user sessions
     */
    public function test_reset_password_invalidates_all_user_sessions(): void
    {
        $user = User::factory()->create([
            'email' => 'john@example.com',
            'email_verification_token' => 'reset-token-123',
            'password_reset_expires_at' => now()->addHour(),
        ]);

        // Create some tokens for the user (simulating active sessions)
        $token1 = $user->createToken('device-1')->plainTextToken;
        $token2 = $user->createToken('device-2')->plainTextToken;

        $this->assertEquals(2, $user->tokens()->count());

        $response = $this->postJson('/api/reset-password', [
            'token' => 'reset-token-123',
            'password' => 'new-password123',
            'password_confirmation' => 'new-password123',
        ]);

        $response->assertStatus(200);

        // Assert all tokens were deleted
        $user->refresh();
        $this->assertEquals(0, $user->tokens()->count(), 'All user tokens should be deleted after password reset');
    }

    /**
     * Test reset password works when user has no existing tokens
     */
    public function test_reset_password_works_with_no_existing_tokens(): void
    {
        $user = User::factory()->create([
            'email' => 'john@example.com',
            'email_verification_token' => 'reset-token-123',
            'password_reset_expires_at' => now()->addHour(),
        ]);

        $this->assertEquals(0, $user->tokens()->count());

        $response = $this->postJson('/api/reset-password', [
            'token' => 'reset-token-123',
            'password' => 'new-password123',
            'password_confirmation' => 'new-password123',
        ]);

        $response->assertStatus(200);

        // Should still work fine
        $user->refresh();
        $this->assertEquals(0, $user->tokens()->count());
    }

    /**
     * Test forgot password can be called multiple times (generates new token)
     */
    public function test_forgot_password_generates_new_token_on_multiple_calls(): void
    {
        $user = User::factory()->create([
            'email' => 'john@example.com',
            'status' => User::STATUS_ACTIVE,
        ]);

        // First call
        $response1 = $this->postJson('/api/forgot-password', [
            'email' => 'john@example.com',
        ]);

        $response1->assertStatus(200);

        $user->refresh();
        $firstToken = $user->email_verification_token;
        $firstExpiration = $user->password_reset_expires_at;

        // Wait a moment to ensure different timestamp
        sleep(1);

        // Second call
        $response2 = $this->postJson('/api/forgot-password', [
            'email' => 'john@example.com',
        ]);

        $response2->assertStatus(200);

        $user->refresh();
        $secondToken = $user->email_verification_token;
        $secondExpiration = $user->password_reset_expires_at;

        // Token should be different (new token generated)
        $this->assertNotEquals($firstToken, $secondToken);
        $this->assertNotEquals($firstExpiration, $secondExpiration);
    }
}


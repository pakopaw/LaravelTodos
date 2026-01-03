<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * Test suite for User Profile functionality - Part 4: Backend Profile Completion
 * 
 * Tests cover:
 * - Updating user profile (name, password)
 * - Profile validation
 * - Authorization (user can only update their own profile unless admin)
 * - User deletion (destroy)
 */
class UserProfileTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        
        // Use file mailer for tests to match production
        config(['mail.default' => 'file']);
    }

    /**
     * Test user can update their name
     */
    public function test_user_can_update_their_name(): void
    {
        $user = User::factory()->create([
            'name' => 'Old Name',
            'email' => 'test@example.com',
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $user->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'name' => 'New Name',
            ]);

        $response->assertStatus(200)
            ->assertJsonStructure([
                'user' => [
                    'id',
                    'name',
                    'email',
                ],
                'email_changed',
            ])
            ->assertJson([
                'email_changed' => false,
            ]);

        $user->refresh();
        $this->assertEquals('New Name', $user->name);
    }

    /**
     * Test user can update their password with valid old password
     */
    public function test_user_can_update_password_with_valid_old_password(): void
    {
        $user = User::factory()->create([
            'email' => 'test@example.com',
            'password' => Hash::make('oldpassword123'),
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $user->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'old_password' => 'oldpassword123',
                'password' => 'newpassword123',
                'password_confirmation' => 'newpassword123',
            ]);

        $response->assertStatus(200);

        $user->refresh();
        $this->assertTrue(Hash::check('newpassword123', $user->password));
        $this->assertFalse(Hash::check('oldpassword123', $user->password));
    }

    /**
     * Test user cannot update password with invalid old password
     */
    public function test_user_cannot_update_password_with_invalid_old_password(): void
    {
        $user = User::factory()->create([
            'email' => 'test@example.com',
            'password' => Hash::make('oldpassword123'),
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $user->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'old_password' => 'wrongpassword',
                'password' => 'newpassword123',
                'password_confirmation' => 'newpassword123',
            ]);

        $response->assertStatus(422)
            ->assertJson([
                'message' => 'Aktualne hasło jest nieprawidłowe.',
            ])
            ->assertJsonValidationErrors(['old_password']);

        $user->refresh();
        $this->assertTrue(Hash::check('oldpassword123', $user->password));
        $this->assertFalse(Hash::check('newpassword123', $user->password));
    }

    /**
     * Test user cannot update password without old password
     */
    public function test_user_cannot_update_password_without_old_password(): void
    {
        $user = User::factory()->create([
            'email' => 'test@example.com',
            'password' => Hash::make('oldpassword123'),
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $user->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'password' => 'newpassword123',
                'password_confirmation' => 'newpassword123',
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['old_password']);

        $user->refresh();
        $this->assertTrue(Hash::check('oldpassword123', $user->password));
    }

    /**
     * Test password validation - minimum length
     */
    public function test_password_must_be_at_least_8_characters(): void
    {
        $user = User::factory()->create([
            'email' => 'test@example.com',
            'password' => Hash::make('oldpassword123'),
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $user->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'old_password' => 'oldpassword123',
                'password' => 'short',
                'password_confirmation' => 'short',
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['password']);
    }

    /**
     * Test password confirmation must match password
     */
    public function test_password_confirmation_must_match_password(): void
    {
        $user = User::factory()->create([
            'email' => 'test@example.com',
            'password' => Hash::make('oldpassword123'),
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $user->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'old_password' => 'oldpassword123',
                'password' => 'newpassword123',
                'password_confirmation' => 'differentpassword',
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['password']);
    }

    /**
     * Test user can update name and password together
     */
    public function test_user_can_update_name_and_password_together(): void
    {
        $user = User::factory()->create([
            'name' => 'Old Name',
            'email' => 'test@example.com',
            'password' => Hash::make('oldpassword123'),
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $user->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'name' => 'New Name',
                'old_password' => 'oldpassword123',
                'password' => 'newpassword123',
                'password_confirmation' => 'newpassword123',
            ]);

        $response->assertStatus(200);

        $user->refresh();
        $this->assertEquals('New Name', $user->name);
        $this->assertTrue(Hash::check('newpassword123', $user->password));
    }

    /**
     * Test name validation - minimum length
     */
    public function test_name_must_be_at_least_2_characters(): void
    {
        $user = User::factory()->create([
            'name' => 'Old Name',
            'email' => 'test@example.com',
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $user->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'name' => 'A',
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['name']);
    }

    /**
     * Test name validation - maximum length
     */
    public function test_name_must_not_exceed_50_characters(): void
    {
        $user = User::factory()->create([
            'name' => 'Old Name',
            'email' => 'test@example.com',
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $user->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'name' => str_repeat('A', 51),
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['name']);
    }

    /**
     * Test user can only update their own profile
     */
    public function test_user_can_only_update_own_profile(): void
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
                'name' => 'Hacked Name',
            ]);

        $response->assertStatus(403)
            ->assertJson([
                'error' => 'Brak uprawnień',
            ]);

        $user2->refresh();
        $this->assertNotEquals('Hacked Name', $user2->name);
    }

    /**
     * Test admin can update any user's profile
     */
    public function test_admin_can_update_any_user_profile(): void
    {
        $admin = User::factory()->create([
            'email' => 'admin@example.com',
            'status' => User::STATUS_ADMIN,
        ]);

        $user = User::factory()->create([
            'name' => 'Old Name',
            'email' => 'user@example.com',
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $admin->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'name' => 'New Name',
            ]);

        $response->assertStatus(200);

        $user->refresh();
        $this->assertEquals('New Name', $user->name);
    }

    /**
     * Test admin cannot change their own status
     */
    public function test_admin_cannot_change_own_status(): void
    {
        $admin = User::factory()->create([
            'email' => 'admin@example.com',
            'status' => User::STATUS_ADMIN,
        ]);

        $token = $admin->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$admin->id}", [
                'status' => User::STATUS_ACTIVE,
            ]);

        $response->assertStatus(200);

        $admin->refresh();
        $this->assertEquals(User::STATUS_ADMIN, $admin->status);
    }

    /**
     * Test admin can change other user's status
     */
    public function test_admin_can_change_other_user_status(): void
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
                'status' => User::STATUS_INACTIVE,
            ]);

        $response->assertStatus(200);

        $user->refresh();
        $this->assertEquals(User::STATUS_INACTIVE, $user->status);
    }

    /**
     * Test regular user cannot change status
     */
    public function test_regular_user_cannot_change_status(): void
    {
        $user = User::factory()->create([
            'email' => 'user@example.com',
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $user->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'status' => User::STATUS_INACTIVE,
            ]);

        $response->assertStatus(200);

        // Status should remain unchanged
        $user->refresh();
        $this->assertEquals(User::STATUS_ACTIVE, $user->status);
    }

    /**
     * Test profile update requires authentication
     */
    public function test_profile_update_requires_authentication(): void
    {
        $user = User::factory()->create([
            'email' => 'test@example.com',
        ]);

        $response = $this->patchJson("/api/user/{$user->id}", [
            'name' => 'New Name',
        ]);

        $response->assertStatus(401);
    }

    /**
     * Test user can delete their own account
     */
    public function test_user_can_delete_own_account(): void
    {
        $user = User::factory()->create([
            'email' => 'test@example.com',
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $user->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->deleteJson("/api/user/{$user->id}");

        $response->assertStatus(200)
            ->assertJson([
                'message' => 'Użytkownik oznaczony jako usunięty',
            ]);

        $user->refresh();
        $this->assertEquals(User::STATUS_DELETED, $user->status);
    }

    /**
     * Test admin can delete any user account
     */
    public function test_admin_can_delete_any_user_account(): void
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
            ->deleteJson("/api/user/{$user->id}");

        $response->assertStatus(200)
            ->assertJson([
                'message' => 'Użytkownik usuniety',
            ]);

        // Admin deletion should actually delete the user
        $this->assertDatabaseMissing('users', [
            'id' => $user->id,
        ]);
    }

    /**
     * Test admin cannot delete themselves
     */
    public function test_admin_cannot_delete_themselves(): void
    {
        $admin = User::factory()->create([
            'email' => 'admin@example.com',
            'status' => User::STATUS_ADMIN,
        ]);

        $token = $admin->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->deleteJson("/api/user/{$admin->id}");

        $response->assertStatus(403)
            ->assertJson([
                'error' => 'Nie możesz usunąć samego siebie jako admin',
            ]);

        $admin->refresh();
        $this->assertEquals(User::STATUS_ADMIN, $admin->status);
    }

    /**
     * Test user cannot delete another user's account
     */
    public function test_user_cannot_delete_another_user_account(): void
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
            ->deleteJson("/api/user/{$user2->id}");

        $response->assertStatus(403)
            ->assertJson([
                'error' => 'Brak uprawnień',
            ]);

        $user2->refresh();
        $this->assertEquals(User::STATUS_ACTIVE, $user2->status);
    }

    /**
     * Test user deletion requires authentication
     */
    public function test_user_deletion_requires_authentication(): void
    {
        $user = User::factory()->create([
            'email' => 'test@example.com',
        ]);

        $response = $this->deleteJson("/api/user/{$user->id}");

        $response->assertStatus(401);
    }

    /**
     * Test that inactive users have their tokens deleted on update
     */
    public function test_inactive_users_have_tokens_deleted_on_update(): void
    {
        $user = User::factory()->create([
            'email' => 'test@example.com',
            'status' => User::STATUS_INACTIVE,
        ]);

        $token = $user->createToken('test-token')->plainTextToken;
        $this->assertNotNull($user->tokens()->first());

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'name' => 'New Name',
            ]);

        $response->assertStatus(200);

        // Token should be deleted
        $this->assertNull($user->fresh()->tokens()->first());
    }

    /**
     * Test that deleted users have their tokens deleted on update
     */
    public function test_deleted_users_have_tokens_deleted_on_update(): void
    {
        $user = User::factory()->create([
            'email' => 'test@example.com',
            'status' => User::STATUS_DELETED,
        ]);

        $token = $user->createToken('test-token')->plainTextToken;
        $this->assertNotNull($user->tokens()->first());

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'name' => 'New Name',
            ]);

        $response->assertStatus(200);

        // Token should be deleted
        $this->assertNull($user->fresh()->tokens()->first());
    }

    /**
     * Test that profile update returns updated user object
     */
    public function test_profile_update_returns_updated_user_object(): void
    {
        $user = User::factory()->create([
            'name' => 'Old Name',
            'email' => 'test@example.com',
            'status' => User::STATUS_ACTIVE,
        ]);

        $token = $user->createToken('test-token')->plainTextToken;

        $response = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->patchJson("/api/user/{$user->id}", [
                'name' => 'New Name',
            ]);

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
                    'name' => 'New Name',
                ],
            ]);
    }
}


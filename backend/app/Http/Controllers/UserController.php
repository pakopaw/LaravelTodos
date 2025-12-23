<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

class UserController extends Controller
{
    public function update(Request $request, $id)
    {
        $auth = Auth::user();
        $user = User::findOrFail($id);

        if (
            $auth->id !== $user->id &&
            $auth->status !== User::STATUS_ADMIN
        ) {
            return response()->json(['error' => 'Brak uprawnień'], Response::HTTP_FORBIDDEN);
        }

        $validated = $request->validate([
            'name' => 'sometimes|string|min:2|max:50',
            'email' => ['sometimes','email','max:100', Rule::unique('users')->ignore($user->id)],
            'old_password' => 'required_with:password',
            'password' => 'sometimes|min:8|confirmed',
            'password_confirmation' => 'required_with:password|same:password',
            'status' => 'sometimes|integer|in:' . implode(',', array_keys(User::STATUS_NAMES)),
        ], [], User::attributeLabels());

        if ($auth->status !== User::STATUS_ADMIN) {
            unset($validated['status']);
        } else {
            // admin nie może zmienić własnego statusu
            if ($auth->id === $user->id) {
                unset($validated['status']);
            }
        }

        // Validate old password if password is being changed
        if (isset($validated['password'])) {
            if (!isset($validated['old_password']) || !Hash::check($validated['old_password'], $user->password)) {
                return response()->json([
                    'message' => 'Aktualne hasło jest nieprawidłowe.',
                    'errors' => ['old_password' => ['Aktualne hasło jest nieprawidłowe.']]
                ], 422);
            }
            $validated['password'] = bcrypt($validated['password']);
            unset($validated['old_password']);
            unset($validated['password_confirmation']);
        }

        $emailChanged = false;
        $oldEmail = $user->email;

        // Handle email change
        if (isset($validated['email']) && $validated['email'] !== $user->email) {
            // Generate token for email change confirmation
            $changeToken = Str::random(60);
            $user->email_verification_token = $changeToken;
            $user->new_email = $validated['email'];
            $user->email_change_expires_at = now()->addHour(); // 1 hour expiration
            $emailChanged = true;
            // Don't update email yet - wait for confirmation
            unset($validated['email']);
        }

        // Update other fields
        if (!empty($validated)) {
            $user->update($validated);
        }

        // Save email change data if email was changed
        if ($emailChanged) {
            $user->save();
            $this->sendEmailChangeConfirmation($user, $oldEmail);
        }

        if (in_array($user->status, [User::STATUS_INACTIVE, User::STATUS_DELETED])) {
            $user->tokens()->delete();
        }

        return response()->json([
            'user' => $user->fresh(),
            'email_changed' => $emailChanged
        ]);
    }

    public function destroy($id)
    {
        $auth = Auth::user();
        $user = User::findOrFail($id);

        if ($auth->id !== $user->id && $auth->status !== User::STATUS_ADMIN) {
            return response()->json(['error' => 'Brak uprawnień'], Response::HTTP_FORBIDDEN);
        }

        if ($auth->status === User::STATUS_ADMIN && $auth->id === $user->id) {
            return response()->json(['error' => 'Nie możesz usunąć samego siebie jako admin'], Response::HTTP_FORBIDDEN);
        }

        if ($auth->status === User::STATUS_ADMIN) {
            $user->delete();
            $message = 'Użytkownik usuniety';
        } else {
            $user->update(['status' => User::STATUS_DELETED]);
            $message = 'Użytkownik oznaczony jako usunięty';
        }

        return response()->json(['message' => $message]);
    }

    protected function sendEmailChangeConfirmation(User $user, string $oldEmail)
    {
        // Generate frontend URL for email change confirmation
        $frontendUrl = env('FRONTEND_URL', 'http://localhost:5173');
        $confirmationUrl = rtrim($frontendUrl, '/') . '/confirm-email-change/' . $user->email_verification_token;

        Mail::send('emails.change-email', [
            'user' => $user,
            'oldEmail' => $oldEmail,
            'newEmail' => $user->new_email,
            'confirmationUrl' => $confirmationUrl
        ], function ($message) use ($user, $oldEmail) {
            $message->to($oldEmail);
            $message->subject('Potwierdzenie zmiany adresu e-mail');
        });
    }
}

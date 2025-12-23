<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use App\Models\User;

class AuthController extends Controller
{
    public function register(Request $request)
    {
        $validator = Validator::make(
            $request->all(),
            [
                'name' => 'required|string|min:2|max:100',
                'email' => 'required|email|unique:users,email',
                'password' => 'required|min:8|confirmed',
                'password_confirmation' => 'required|same:password',
            ],
            [],
            User::attributeLabels()
        );

        $validated = $validator->validate();

        $verificationToken = Str::random(60);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => bcrypt($validated['password']),
            'status' => User::STATUS_INACTIVE,
            'email_verification_token' => $verificationToken,
            'email_verified_at' => null,
        ]);

        $this->sendVerificationEmail($user);

        return response()->json([
            'message' => 'Rejestracja zakończona sukcesem, Twoje konto jest jeszcze nieaktywne. Sprawdź e-mail w celu weryfikacji konta.',
            'user' => $user
        ], 201);
    }

    public function login(Request $request)
    {
        $validator = Validator::make(
            $request->all(),
            [
                'email' => 'required|email',
                'password' => 'required',
            ],
            [],
            User::attributeLabels()
        );

        $validator->validate();

        $user = User::where('email', $request->email)
            ->where('status', '!=', User::STATUS_DELETED)
            ->first();

        if (! $user || ! Hash::check($request->password, $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['Nieprawidłowy login lub hasło.'],
            ]);
        }

        if ($user->status === User::STATUS_INACTIVE) {
            return response()->json(['error' => 'Twoje konto jest nieaktywne. Sprawdź link aktywacyjny na mailu.'], 403);
        }

        // Clear email verification token after successful login if it exists
        if ($user->email_verification_token !== null) {
            $user->email_verification_token = null;
            $user->save();
        }

        $token = $user->createToken('api-token')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $user,
        ]);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Wylogowano']);
    }

    public function me(Request $request)
    {
        return response()->json($request->user());
    }

    public function verifyEmail($token)
    {
        if (!$token) {
            return response()->json([
                'message' => 'Nieprawidłowy token weryfikacyjny.'
            ], 404);
        }

        $user = User::where('email_verification_token', $token)->first();

        if (!$user) {
            // Token not found - check if user might already be verified (token was cleared)
            // Try to find user by checking if they're already active
            $activeUser = User::where('status', User::STATUS_ACTIVE)
                ->whereNotNull('email_verified_at')
                ->first();
            
            // If we can't find user at all, return 404
            return response()->json([
                'message' => 'Nieprawidłowy token weryfikacyjny.'
            ], 404);
        }

        // Check if user is already active
        if ($user->status === User::STATUS_ACTIVE || $user->email_verified_at) {
            return response()->json([
                'message' => 'already_active',
                'data' => 'Twoje konto jest już aktywne, możesz się zalogować.'
            ], 200);
        }

        // Aktualizuj użytkownika
        $user->email_verified_at = now();
        $user->status = User::STATUS_ACTIVE;
        $user->email_verification_token = null;
        $user->save();

        return response()->json([
            'message' => 'success',
            'data' => 'Email został pomyślnie zweryfikowany. Możesz się teraz zalogować.'
        ], 200);
    }

    public function forgotPassword(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'email' => 'required|email|exists:users,email',
        ], [], User::attributeLabels());

        $validator->validate();

        $user = User::where('email', $request->email)->first();

        if (!$user) {
            // Return success even if user doesn't exist (security best practice)
            return response()->json([
                'message' => 'Wysłaliśmy link do resetu hasła, sprawdź podany adres e-mail.'
            ], 200);
        }

        // Generate password reset token
        $resetToken = Str::random(60);
        $user->email_verification_token = $resetToken;
        $user->password_reset_expires_at = now()->addHour(); // 1 hour expiration
        $user->save();

        $this->sendPasswordResetEmail($user);

        return response()->json([
                'message' => 'Wysłaliśmy link do resetu hasła, sprawdź podany adres e-mail.'
        ], 200);
    }

    public function validateResetToken($token)
    {
        if (!$token) {
            return response()->json([
                'valid' => false,
                'message' => 'Nieprawidłowy token resetowania hasła.'
            ], 404);
        }

        $user = User::where('email_verification_token', $token)->first();

        if (!$user) {
            return response()->json([
                'valid' => false,
                'message' => 'Nieprawidłowy lub wygasły token resetowania hasła.'
            ], 404);
        }

        // Check if token is expired
        if ($user->password_reset_expires_at && $user->password_reset_expires_at->isPast()) {
            return response()->json([
                'valid' => false,
                'message' => 'Token resetowania hasła wygasł. Poproś o nowy link.'
            ], 400);
        }

        return response()->json([
            'valid' => true,
            'message' => 'Token jest prawidłowy.'
        ], 200);
    }

    public function resetPassword(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'token' => 'required|string',
            'password' => 'required|min:8|confirmed',
            'password_confirmation' => 'required|same:password',
        ], [], User::attributeLabels());

        $validator->validate();

        $user = User::where('email_verification_token', $request->token)->first();

        if (!$user) {
            return response()->json([
                'message' => 'Nieprawidłowy token resetowania hasła.'
            ], 404);
        }

        // Check if token is expired
        if ($user->password_reset_expires_at && $user->password_reset_expires_at->isPast()) {
            return response()->json([
                'message' => 'Token resetowania hasła wygasł. Poproś o nowy link.'
            ], 400);
        }

        // Update password and clear reset token
        $user->password = bcrypt($request->password);
        $user->email_verification_token = null;
        $user->password_reset_expires_at = null;
        $user->save();

        // Invalidate all user sessions (revoke all tokens)
        $user->tokens()->delete();

        return response()->json([
            'message' => 'Hasło zostało pomyślnie zresetowane. Możesz się teraz zalogować.'
        ], 200);
    }

    protected function sendVerificationEmail(User $user)
    {
        // Ensure token exists
        if (!$user->email_verification_token) {
            $user->email_verification_token = Str::random(60);
            $user->save();
        }

        // Generate frontend URL for email verification
        $frontendUrl = env('FRONTEND_URL', 'http://localhost:5173');
        $verificationUrl = rtrim($frontendUrl, '/') . '/verify-email/' . $user->email_verification_token;

        Mail::send('emails.verify-email', [
            'user' => $user,
            'verificationUrl' => $verificationUrl
        ], function ($message) use ($user) {
            $message->to($user->email);
            $message->subject('Weryfikacja konta w Twojej aplikacji');
        });
    }

    protected function sendPasswordResetEmail(User $user)
    {
        // Generate frontend URL for password reset
        $frontendUrl = env('FRONTEND_URL', 'http://localhost:5173');
        $resetUrl = rtrim($frontendUrl, '/') . '/reset-password/' . $user->email_verification_token;

        Mail::send('emails.reset-password', [
            'user' => $user,
            'resetUrl' => $resetUrl
        ], function ($message) use ($user) {
            $message->to($user->email);
            $message->subject('Reset Your Password');
        });
    }

    public function confirmEmailChange($token)
    {
        if (!$token) {
            return response()->json([
                'message' => 'Nieprawidłowy token potwierdzający zmianę e-maila.'
            ], 404);
        }

        $user = User::where('email_verification_token', $token)
            ->whereNotNull('new_email')
            ->first();

        if (!$user) {
            return response()->json([
                'message' => 'Nieprawidłowy lub wygasły token potwierdzający zmianę e-maila.'
            ], 404);
        }

        // Check if token is expired
        if ($user->email_change_expires_at && $user->email_change_expires_at->isPast()) {
            // Clear expired change request
            $user->email_verification_token = null;
            $user->new_email = null;
            $user->email_change_expires_at = null;
            $user->save();

            return response()->json([
                'message' => 'Token potwierdzający zmianę e-maila wygasł. Zmień e-mail ponownie w ustawieniach profilu.'
            ], 400);
        }

        // Update email
        $oldEmail = $user->email;
        $user->email = $user->new_email;
        $user->new_email = null;
        $user->email_verification_token = null;
        $user->email_change_expires_at = null;
        $user->save();

        // Refresh user to get latest data
        $user->refresh();

        return response()->json([
            'message' => 'Adres e-mail został pomyślnie zmieniony.',
            'old_email' => $oldEmail,
            'new_email' => $user->email,
            'user' => $user // Return full user object for frontend context update
        ], 200);
    }

}

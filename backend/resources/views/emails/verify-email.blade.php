<!DOCTYPE html>
<html>
<head>
    <title>Weryfikacja konta</title>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .button { display: inline-block; padding: 10px 20px; background-color: #007bff; color: white; text-decoration: none; border-radius: 5px; }
        .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; }
    </style>
</head>
<body>
<div class="container">
    <h1>Cześć {{ $user->name }}!</h1>

    <p>Dziękujemy za rejestrację w naszej aplikacji. Aby aktywować swoje konto, kliknij w poniższy link:</p>

    <p style="text-align: center; margin: 30px 0;">
        <a href="{{ $verificationUrl }}" class="button">
            Aktywuj moje konto
        </a>
    </p>

    <p>Jeśli przycisk nie działa, skopiuj i wklej poniższy link w przeglądarce:</p>
    <p><small>{{ $verificationUrl }}</small></p>

    <p>Jeśli to nie Ty zakładałeś konto, zignoruj tę wiadomość.</p>

    <div class="footer">
        <p>Pozdrawiamy,<br>Zespół {{ config('app.name') }}</p>
    </div>
</div>
</body>
</html>

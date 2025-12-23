<!DOCTYPE html>
<html>
<head>
    <title>Resetowanie hasła</title>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .button { display: inline-block; padding: 10px 20px; background-color: #007bff; color: white; text-decoration: none; border-radius: 5px; }
        .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; }
        .warning { background-color: #fff3cd; padding: 10px; border-radius: 5px; margin: 15px 0; border-left: 4px solid #ffc107; }
    </style>
</head>
<body>
<div class="container">
    <h1>Cześć {{ $user->name }}!</h1>

    <p>Otrzymaliśmy prośbę o resetowanie hasła do Twojego konta.</p>

    <p style="text-align: center; margin: 30px 0;">
        <a href="{{ $resetUrl }}" class="button">
            Reset My Password
        </a>
    </p>

    <p>Jeśli przycisk nie działa, skopiuj i wklej poniższy link w przeglądarce:</p>
    <p><small>{{ $resetUrl }}</small></p>

    <div class="warning">
        <p><strong>Ważne:</strong> Link jest ważny przez 1 godzinę. Po tym czasie musisz poprosić o nowy link.</p>
    </div>

    <p>Jeśli to nie Ty prosiłeś o resetowanie hasła, zignoruj tę wiadomość. Twoje hasło pozostanie bez zmian.</p>

    <div class="footer">
        <p>Pozdrawiamy,<br>Zespół {{ config('app.name') }}</p>
    </div>
</div>
</body>
</html>


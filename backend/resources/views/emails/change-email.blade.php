<!DOCTYPE html>
<html>
<head>
    <title>Potwierdzenie zmiany adresu e-mail</title>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .button { display: inline-block; padding: 10px 20px; background-color: #007bff; color: white; text-decoration: none; border-radius: 5px; }
        .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; }
        .warning { background-color: #fff3cd; padding: 10px; border-radius: 5px; margin: 15px 0; border-left: 4px solid #ffc107; }
        .info-box { background-color: #e7f3ff; padding: 15px; border-radius: 5px; margin: 15px 0; border-left: 4px solid #007bff; }
    </style>
</head>
<body>
<div class="container">
    <h1>Cześć {{ $user->name }}!</h1>

    <p>Otrzymaliśmy prośbę o zmianę adresu e-mail Twojego konta.</p>

    <div class="info-box">
        <p><strong>Stary adres e-mail:</strong> {{ $oldEmail }}</p>
        <p><strong>Nowy adres e-mail:</strong> {{ $newEmail }}</p>
    </div>

    <p>Aby potwierdzić zmianę adresu e-mail, kliknij w poniższy link:</p>

    <p style="text-align: center; margin: 30px 0;">
        <a href="{{ $confirmationUrl }}" class="button">
            Potwierdź zmianę e-maila
        </a>
    </p>

    <p>Jeśli przycisk nie działa, skopiuj i wklej poniższy link w przeglądarce:</p>
    <p><small>{{ $confirmationUrl }}</small></p>

    <div class="warning">
        <p><strong>Ważne:</strong> Link jest ważny przez 1 godzinę. Po tym czasie musisz zmienić e-mail ponownie w ustawieniach profilu.</p>
    </div>

    <p>Jeśli to nie Ty prosiłeś o zmianę adresu e-mail, zignoruj tę wiadomość. Twój adres e-mail pozostanie bez zmian.</p>

    <div class="footer">
        <p>Pozdrawiamy,<br>Zespół {{ config('app.name') }}</p>
    </div>
</div>
</body>
</html>


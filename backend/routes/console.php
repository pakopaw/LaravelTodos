<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('mail:list', function () {
    $emails = App\Helpers\MailHelper::getSavedEmails();

    if (empty($emails)) {
        $this->info('No emails saved.');
        return;
    }

    $this->table(
        ['Filename', 'Size', 'Modified'],
        collect($emails)->map(function($email) {
            return [
                $email['name'],
                number_format($email['size'] / 1024, 2) . ' KB',
                date('Y-m-d H:i:s', $email['modified']),
            ];
        })->toArray()
    );
})->purpose('List saved emails');

Artisan::command('mail:show {filename}', function ($filename) {
    $content = App\Helpers\MailHelper::getEmailContent($filename);

    if (!$content) {
        $this->error("Email '$filename' not found.");
        return;
    }

    $this->info($content);
})->purpose('Show email content');

Artisan::command('mail:clear', function () {
    App\Helpers\MailHelper::clearEmails();
    $this->info('All emails cleared.');
})->purpose('Clear all saved emails');

Artisan::command('mail:test', function () {
    $this->info('Sending test email...');
    
    $testEmail = $this->ask('Recipient email address', 'test@example.com');
    $testSubject = $this->ask('Email subject', 'Test Email from Laravel');
    $testBody = $this->ask('Email body', 'This is a test email to verify .eml file creation.');
    
    try {
        \Illuminate\Support\Facades\Mail::send('emails.plain-text', ['body' => $testBody], function ($message) use ($testEmail, $testSubject) {
            $message->to($testEmail)
                    ->subject($testSubject);
        });
        
        $this->info('✓ Email sent successfully!');
        $this->info('Check the storage/app/mails directory for the .eml file.');
        
        // Show the latest email
        $emails = App\Helpers\MailHelper::getSavedEmails();
        if (!empty($emails)) {
            $latest = $emails[0];
            $this->info("\nLatest email file: {$latest['name']}");
            $this->info("Path: {$latest['path']}");
        }
    } catch (\Exception $e) {
        $this->error('Failed to send email: ' . $e->getMessage());
    }
})->purpose('Send a test email to verify .eml file creation');

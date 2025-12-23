<?php

namespace App\Mail;

use Symfony\Component\Mailer\SentMessage;
use Symfony\Component\Mailer\Transport\AbstractTransport;
use Symfony\Component\Mime\MessageConverter;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Config;

class FileMailTransport extends AbstractTransport
{
    /**
     * Send the email and save to file
     */
    protected function doSend(SentMessage $message): void
    {
        $email = MessageConverter::toEmail($message->getOriginalMessage());
        $to = $email->getTo()[0] ?? null;
        $toAddress = $to ? $to->getAddress() : 'unknown';

        $filename = 'email_' . date('Y-m-d_H-i-s') . '_' . uniqid() . '.eml';
        $storagePath = Config::get('mail.mailers.file.path', storage_path('app/mails'));

        if (!File::exists($storagePath)) {
            File::makeDirectory($storagePath, 0755, true);
        }

        $filePath = $storagePath . '/' . $filename;
        File::put($filePath, $message->toString());

        Log::info('Email saved to file', [
            'file' => $filePath,
            'to' => $toAddress,
            'subject' => $email->getSubject(),
        ]);

        if (app()->runningInConsole()) {
            echo "Email saved to: $filePath\n";
        }
    }

    /**
     * Get string representation of the transport
     */
    public function __toString(): string
    {
        return 'file';
    }
}

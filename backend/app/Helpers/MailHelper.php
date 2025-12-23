<?php

namespace App\Helpers;

use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\File;

class MailHelper
{
    /**
     * Get list of saved email files
     */
    public static function getSavedEmails()
    {
        $path = storage_path('app/mails');

        if (!File::exists($path)) {
            return [];
        }

        $files = File::files($path);

        return collect($files)
            ->filter(fn($file) => $file->getExtension() === 'eml')
            ->map(fn($file) => [
                'name' => $file->getFilename(),
                'path' => $file->getPathname(),
                'size' => $file->getSize(),
                'modified' => $file->getMTime(),
            ])
            ->sortByDesc('modified')
            ->values()
            ->toArray();
    }

    /**
     * Get email content
     */
    public static function getEmailContent($filename)
    {
        $path = storage_path('app/mails/' . $filename);

        if (!File::exists($path)) {
            return null;
        }

        return File::get($path);
    }

    /**
     * Clear all saved emails
     */
    public static function clearEmails()
    {
        $path = storage_path('app/mails');

        if (File::exists($path)) {
            File::cleanDirectory($path);
        }

        return true;
    }
}

<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use App\Mail\FileMailTransport;
use Illuminate\Support\Facades\Mail;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->extend('mail.manager', function ($manager) {
            $manager->extend('file', function () {
                return new FileMailTransport();
            });

            return $manager;
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Note: Mail::alwaysTo() is commented out to allow emails to go to actual recipients
        // when using the file mailer. Uncomment if you want to redirect all emails to a test address.
        // if (app()->environment('local') && config('mail.default') === 'file') {
        //     Mail::alwaysTo(config('mail.test_recipient', 'test@example.com'));
        // }
    }
}

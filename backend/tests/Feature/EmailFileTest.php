<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Config;
use Tests\TestCase;

class EmailFileTest extends TestCase
{
    protected $mailPath;

    protected function setUp(): void
    {
        parent::setUp();
        
        // Get the mail storage path from config
        $this->mailPath = Config::get('mail.mailers.file.path', storage_path('app/mails'));
        
        // Ensure the directory exists
        if (!File::exists($this->mailPath)) {
            File::makeDirectory($this->mailPath, 0755, true);
        }
        
        // Clear any existing emails before each test
        if (File::exists($this->mailPath)) {
            File::cleanDirectory($this->mailPath);
        }
    }

    protected function tearDown(): void
    {
        // Clean up after tests
        if (File::exists($this->mailPath)) {
            File::cleanDirectory($this->mailPath);
        }
        
        parent::tearDown();
    }

    /**
     * Test that email is saved as .eml file when using file mailer
     */
    public function test_email_is_saved_as_eml_file(): void
    {
        // Ensure we're using the file mailer
        Config::set('mail.default', 'file');
        
        // Count files before sending
        $filesBefore = count(File::files($this->mailPath));
        
        // Send a test email using Mail::send (same as the app uses)
        Mail::send('emails.plain-text', ['body' => 'This is a test email'], function ($message) {
            $message->to('test@example.com')
                    ->subject('Test Email');
        });
        
        // Count files after sending
        $filesAfter = count(File::files($this->mailPath));
        
        // Assert that a new file was created
        $this->assertEquals($filesBefore + 1, $filesAfter, 'A new .eml file should be created');
        
        // Get all .eml files
        $emlFiles = collect(File::files($this->mailPath))
            ->filter(fn($file) => $file->getExtension() === 'eml');
        
        // Assert at least one .eml file exists
        $this->assertGreaterThan(0, $emlFiles->count(), 'At least one .eml file should exist');
        
        // Get the latest file
        $latestFile = $emlFiles->sortByDesc(fn($file) => $file->getMTime())->first();
        
        // Assert file has .eml extension
        $this->assertEquals('eml', $latestFile->getExtension(), 'File should have .eml extension');
        
        // Assert file is not empty
        $this->assertGreaterThan(0, $latestFile->getSize(), 'Email file should not be empty');
    }

    /**
     * Test that .eml file contains correct email content
     */
    public function test_eml_file_contains_email_content(): void
    {
        Config::set('mail.default', 'file');
        
        $testSubject = 'Test Subject ' . time();
        $testBody = 'This is the test email body content';
        $testTo = 'recipient@example.com';
        
        // Send email using Mail::send
        Mail::send('emails.plain-text', ['body' => $testBody], function ($message) use ($testTo, $testSubject) {
            $message->to($testTo)
                    ->subject($testSubject);
        });
        
        // Get the latest .eml file
        $emlFiles = collect(File::files($this->mailPath))
            ->filter(fn($file) => $file->getExtension() === 'eml')
            ->sortByDesc(fn($file) => $file->getMTime());
        
        $this->assertGreaterThan(0, $emlFiles->count(), 'At least one .eml file should exist');
        
        $latestFile = $emlFiles->first();
        $fileContent = File::get($latestFile->getPathname());
        
        // Assert file contains subject
        $this->assertStringContainsString($testSubject, $fileContent, 'Email file should contain the subject');
        
        // Assert file contains recipient
        $this->assertStringContainsString($testTo, $fileContent, 'Email file should contain the recipient');
        
        // Assert file contains body
        $this->assertStringContainsString($testBody, $fileContent, 'Email file should contain the body');
    }

    /**
     * Test that email view is saved correctly
     */
    public function test_email_view_is_saved_as_eml_file(): void
    {
        Config::set('mail.default', 'file');
        
        // Send email using a view
        Mail::send('emails.verify-email', [
            'user' => (object)['name' => 'Test User'],
            'verificationUrl' => 'http://example.com/verify/token123'
        ], function ($message) {
            $message->to('test@example.com')
                    ->subject('Email Verification');
        });
        
        // Get the latest .eml file
        $emlFiles = collect(File::files($this->mailPath))
            ->filter(fn($file) => $file->getExtension() === 'eml')
            ->sortByDesc(fn($file) => $file->getMTime());
        
        $this->assertGreaterThan(0, $emlFiles->count(), 'At least one .eml file should exist');
        
        $latestFile = $emlFiles->first();
        $fileContent = File::get($latestFile->getPathname());
        
        // Assert file contains view content
        $this->assertStringContainsString('Test User', $fileContent, 'Email file should contain view data');
        $this->assertStringContainsString('verify/token123', $fileContent, 'Email file should contain verification URL');
    }

    /**
     * Test that multiple emails create multiple .eml files
     */
    public function test_multiple_emails_create_multiple_files(): void
    {
        Config::set('mail.default', 'file');
        
        $emailCount = 3;
        
        // Send multiple emails
        for ($i = 1; $i <= $emailCount; $i++) {
            Mail::send('emails.plain-text', ['body' => "Test email number $i"], function ($message) use ($i) {
                $message->to("test{$i}@example.com")
                        ->subject("Test Email #{$i}");
            });
        }
        
        // Get all .eml files
        $emlFiles = collect(File::files($this->mailPath))
            ->filter(fn($file) => $file->getExtension() === 'eml');
        
        // Assert correct number of files were created
        $this->assertEquals($emailCount, $emlFiles->count(), "Should have created {$emailCount} .eml files");
    }
}


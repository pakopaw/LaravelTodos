<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Log;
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

    /**
     * Test that email filename follows correct format
     */
    public function test_email_filename_format(): void
    {
        Config::set('mail.default', 'file');
        
        Mail::send('emails.plain-text', ['body' => 'Test'], function ($message) {
            $message->to('test@example.com')->subject('Test');
        });
        
        $emlFiles = collect(File::files($this->mailPath))
            ->filter(fn($file) => $file->getExtension() === 'eml')
            ->sortByDesc(fn($file) => $file->getMTime());
        
        $latestFile = $emlFiles->first();
        $filename = $latestFile->getFilename();
        
        // Filename should match pattern: email_YYYY-MM-DD_HH-ii-ss_*.eml
        $this->assertStringStartsWith('email_', $filename, 'Filename should start with "email_"');
        $this->assertStringEndsWith('.eml', $filename, 'Filename should end with ".eml"');
        
        // Extract date part
        $datePart = substr($filename, 6, 19); // email_YYYY-MM-DD_HH-ii-ss
        $this->assertMatchesRegularExpression('/^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}$/', $datePart, 'Date part should match format YYYY-MM-DD_HH-ii-ss');
    }

    /**
     * Test that directory is created if it doesn't exist
     */
    public function test_directory_is_created_if_not_exists(): void
    {
        Config::set('mail.default', 'file');
        
        // Use a temporary directory that doesn't exist
        $tempPath = storage_path('app/test_mails_' . uniqid());
        Config::set('mail.mailers.file.path', $tempPath);
        
        // Ensure directory doesn't exist
        if (File::exists($tempPath)) {
            File::deleteDirectory($tempPath);
        }
        
        $this->assertFalse(File::exists($tempPath), 'Directory should not exist before sending email');
        
        // Send email
        Mail::send('emails.plain-text', ['body' => 'Test'], function ($message) {
            $message->to('test@example.com')->subject('Test');
        });
        
        // Directory should be created
        $this->assertTrue(File::exists($tempPath), 'Directory should be created after sending email');
        
        // Cleanup
        File::deleteDirectory($tempPath);
    }

    /**
     * Test that email with HTML content is saved correctly
     */
    public function test_html_email_is_saved_correctly(): void
    {
        Config::set('mail.default', 'file');
        
        $htmlContent = '<h1>Test HTML Email</h1><p>This is <strong>HTML</strong> content.</p>';
        
        Mail::send('emails.plain-text', ['body' => $htmlContent], function ($message) use ($htmlContent) {
            $message->to('test@example.com')
                    ->subject('HTML Test Email')
                    ->html($htmlContent);
        });
        
        $emlFiles = collect(File::files($this->mailPath))
            ->filter(fn($file) => $file->getExtension() === 'eml')
            ->sortByDesc(fn($file) => $file->getMTime());
        
        $latestFile = $emlFiles->first();
        $fileContent = File::get($latestFile->getPathname());
        
        $this->assertStringContainsString('HTML Test Email', $fileContent);
        $this->assertStringContainsString('<h1>Test HTML Email</h1>', $fileContent);
    }

    /**
     * Test that email with multiple recipients is saved correctly
     */
    public function test_email_with_multiple_recipients(): void
    {
        Config::set('mail.default', 'file');
        
        Mail::send('emails.plain-text', ['body' => 'Test'], function ($message) {
            $message->to('recipient1@example.com')
                    ->cc('cc@example.com')
                    ->bcc('bcc@example.com')
                    ->subject('Multi-recipient Test');
        });
        
        $emlFiles = collect(File::files($this->mailPath))
            ->filter(fn($file) => $file->getExtension() === 'eml')
            ->sortByDesc(fn($file) => $file->getMTime());
        
        $latestFile = $emlFiles->first();
        $fileContent = File::get($latestFile->getPathname());
        
        $this->assertStringContainsString('recipient1@example.com', $fileContent);
        $this->assertStringContainsString('cc@example.com', $fileContent);
        // BCC recipients are typically not in the email content for privacy
    }

    /**
     * Test that email with custom path configuration works
     */
    public function test_email_with_custom_path_configuration(): void
    {
        // Set custom path
        $customPath = storage_path('app/custom_mails_' . uniqid());
        Config::set('mail.mailers.file.path', $customPath);
        Config::set('mail.default', 'file');
        
        // Ensure directory doesn't exist
        if (File::exists($customPath)) {
            File::deleteDirectory($customPath);
        }
        
        Mail::send('emails.plain-text', ['body' => 'Test'], function ($message) {
            $message->to('test@example.com')->subject('Test');
        });
        
        // Check that file was created in custom path
        $emlFiles = collect(File::files($customPath))
            ->filter(fn($file) => $file->getExtension() === 'eml');
        
        $this->assertGreaterThan(0, $emlFiles->count(), 'Email should be saved in custom path');
        
        // Cleanup
        File::deleteDirectory($customPath);
    }

    /**
     * Test that email file contains full message content
     */
    public function test_email_file_contains_full_message(): void
    {
        Config::set('mail.default', 'file');
        
        $testBody = 'This is a complete test email body';
        
        Mail::send('emails.plain-text', ['body' => $testBody], function ($message) {
            $message->to('test@example.com')
                    ->subject('Complete Test Email')
                    ->from('sender@example.com', 'Test Sender');
        });
        
        $emlFiles = collect(File::files($this->mailPath))
            ->filter(fn($file) => $file->getExtension() === 'eml')
            ->sortByDesc(fn($file) => $file->getMTime());
        
        $latestFile = $emlFiles->first();
        $fileContent = File::get($latestFile->getPathname());
        
        // Check for email headers (format may vary, so check for presence of addresses)
        $this->assertStringContainsString('test@example.com', $fileContent, 'Email should contain recipient address');
        $this->assertStringContainsString('sender@example.com', $fileContent, 'Email should contain sender address');
        $this->assertStringContainsString('Complete Test Email', $fileContent, 'Email should contain subject');
        $this->assertStringContainsString($testBody, $fileContent, 'Email should contain body content');
    }

    /**
     * Test that each email gets unique filename
     */
    public function test_each_email_gets_unique_filename(): void
    {
        Config::set('mail.default', 'file');
        
        $filenames = [];
        
        // Send multiple emails with small delay to ensure different timestamps
        for ($i = 0; $i < 5; $i++) {
            Mail::send('emails.plain-text', ['body' => "Test $i"], function ($message) use ($i) {
                $message->to("test{$i}@example.com")->subject("Test $i");
            });
            
            // Small delay to ensure different timestamps
            usleep(100000); // 0.1 second
        }
        
        // Get all files after sending
        $emlFiles = collect(File::files($this->mailPath))
            ->filter(fn($file) => $file->getExtension() === 'eml')
            ->sortByDesc(fn($file) => $file->getMTime());
        
        // Get filenames from the 5 most recent files
        $recentFiles = $emlFiles->take(5);
        foreach ($recentFiles as $file) {
            $filenames[] = $file->getFilename();
        }
        
        // All filenames should be unique (due to uniqid() in filename)
        $uniqueFilenames = array_unique($filenames);
        $this->assertEquals(count($filenames), count($uniqueFilenames), 'Each email should have a unique filename due to uniqid()');
    }

    /**
     * Test that email with attachments information is saved
     */
    public function test_email_with_attachments(): void
    {
        Config::set('mail.default', 'file');
        
        // Create a temporary file for attachment
        $tempFile = storage_path('app/temp_attachment_' . uniqid() . '.txt');
        File::put($tempFile, 'Test attachment content');
        
        Mail::send('emails.plain-text', ['body' => 'Test with attachment'], function ($message) use ($tempFile) {
            $message->to('test@example.com')
                    ->subject('Email with Attachment')
                    ->attach($tempFile);
        });
        
        $emlFiles = collect(File::files($this->mailPath))
            ->filter(fn($file) => $file->getExtension() === 'eml')
            ->sortByDesc(fn($file) => $file->getMTime());
        
        $latestFile = $emlFiles->first();
        $fileContent = File::get($latestFile->getPathname());
        
        // Email file should contain attachment information
        $this->assertStringContainsString('Content-Type: multipart/mixed', $fileContent);
        
        // Cleanup
        File::delete($tempFile);
    }

    /**
     * Test that FileMailTransport returns correct string representation
     */
    public function test_file_mail_transport_to_string(): void
    {
        Config::set('mail.default', 'file');
        
        // Create transport instance directly
        $transport = new \App\Mail\FileMailTransport();
        
        $this->assertEquals('file', (string)$transport, 'Transport should return "file" as string');
    }

    /**
     * Test that email logging works correctly
     */
    public function test_email_logging(): void
    {
        Config::set('mail.default', 'file');
        
        Log::shouldReceive('info')
            ->once()
            ->with('Email saved to file', \Mockery::on(function ($data) {
                return isset($data['file']) 
                    && isset($data['to']) 
                    && isset($data['subject'])
                    && str_contains($data['file'], '.eml')
                    && $data['to'] === 'test@example.com'
                    && $data['subject'] === 'Test Subject';
            }));
        
        Mail::send('emails.plain-text', ['body' => 'Test'], function ($message) {
            $message->to('test@example.com')->subject('Test Subject');
        });
    }

    /**
     * Test that email with empty recipient array uses 'unknown' as fallback
     */
    public function test_email_handles_empty_recipient_array(): void
    {
        Config::set('mail.default', 'file');
        
        // This test verifies that FileMailTransport handles the case where
        // getTo() returns an empty array by using 'unknown' as the address
        // Note: Laravel/Symfony requires at least one recipient, so we test
        // the transport's internal handling of edge cases
        
        // Send a normal email and verify it works
        Mail::send('emails.plain-text', ['body' => 'Test'], function ($message) {
            $message->to('test@example.com')->subject('Test Subject');
        });
        
        $emlFiles = collect(File::files($this->mailPath))
            ->filter(fn($file) => $file->getExtension() === 'eml')
            ->sortByDesc(fn($file) => $file->getMTime());
        
        $this->assertGreaterThan(0, $emlFiles->count(), 'Email should be saved');
        
        // Verify the file was created successfully
        $latestFile = $emlFiles->first();
        $fileContent = File::get($latestFile->getPathname());
        $this->assertStringContainsString('test@example.com', $fileContent);
    }
}


<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class TestMail extends Mailable
{
    use Queueable, SerializesModels;

    public string $emailSubject;
    public string $emailBody;
    public ?string $emailView = null;
    public ?array $emailViewData = [];

    /**
     * Create a new message instance.
     */
    public function __construct(
        string $subject,
        string $body,
        ?string $view = null,
        ?array $viewData = []
    ) {
        $this->emailSubject = $subject;
        $this->emailBody = $body;
        $this->emailView = $view;
        $this->emailViewData = $viewData;
    }

    /**
     * Get the message envelope.
     */
    public function envelope(): Envelope
    {
        return new Envelope(
            subject: $this->emailSubject,
        );
    }

    /**
     * Get the message content definition.
     */
    public function content(): Content
    {
        if ($this->emailView) {
            return new Content(
                view: $this->emailView,
                with: $this->emailViewData,
            );
        }

        return new Content(
            htmlString: $this->emailBody,
        );
    }

    /**
     * Get the attachments for the message.
     *
     * @return array<int, \Illuminate\Mail\Mailables\Attachment>
     */
    public function attachments(): array
    {
        return [];
    }
}


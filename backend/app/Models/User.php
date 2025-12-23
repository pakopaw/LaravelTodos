<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    public const STATUS_INACTIVE  = 9;
    public const STATUS_ACTIVE    = 10;
    public const STATUS_ADMIN     = 100;
    public const STATUS_DELETED   = 0;

    public const STATUS_NAMES = [
        self::STATUS_INACTIVE  => 'nieaktywny',
        self::STATUS_ACTIVE    => 'aktywny',
        self::STATUS_ADMIN     => 'admin',
        self::STATUS_DELETED   => 'usunięty',
    ];

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'status',
        'email_verification_token',
        'email_verified_at',
        'password_reset_expires_at',
        'new_email',
        'email_change_expires_at',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    public static function attributeLabels()
    {
        return [
            'name' => 'Nazwa użytkownika',
            'email' => 'E-mail',
            'password' => 'Hasło',
            'password_confirmation' => 'Powtórzenie hasła',
            'old_password' => 'Aktualne hasło',
        ];
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password_reset_expires_at' => 'datetime',
            'email_change_expires_at' => 'datetime',
            'password' => 'hashed',
        ];
    }
}

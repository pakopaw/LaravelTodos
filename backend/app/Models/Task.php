<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Task extends Model
{
    const STATUS_UNDONE = 0;
    const STATUS_DONE = 10;
    const STATUS_NAMES = [
        self::STATUS_UNDONE => 'Nowe',
        self::STATUS_DONE => 'Zrobione',
    ];

    protected $fillable = ['checklist_id', 'name', 'description', 'status', 'ordering', 'created_by', 'updated_by'];

    public function checklist(): BelongsTo
    {
        return $this->belongsTo(Checklist::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    protected static function booted()
    {
        static::creating(function ($model) {
            if (auth()->check()) {
                $model->created_by = auth()->id();
                $model->updated_by = auth()->id();
            }
        });

        static::updating(function ($model) {
            if (auth()->check()) {
                $model->updated_by = auth()->id();
            }
        });
    }

}

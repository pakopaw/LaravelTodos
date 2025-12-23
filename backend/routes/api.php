<?php

use App\Http\Controllers\AuthController;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Mail;
use App\Http\Controllers\UserController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\ChecklistController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\ChecklistTemplateController;
use App\Http\Controllers\TemplateTaskController;

Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);
Route::get('/verify-email/{token}', [AuthController::class, 'verifyEmail']);
Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
Route::get('/reset-password/{token}', [AuthController::class, 'validateResetToken']);
Route::post('/reset-password', [AuthController::class, 'resetPassword']);
Route::get('/confirm-email-change/{token}', [AuthController::class, 'confirmEmailChange']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::patch('/user/{id}', [UserController::class, 'update']);
    Route::delete('/user/{id}', [UserController::class, 'destroy']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/categories', [CategoryController::class, 'index']);
    Route::get('/categories/{id}', [CategoryController::class, 'show']);
    Route::post('/categories', [CategoryController::class, 'store']);
    Route::patch('/categories/{id}', [CategoryController::class, 'update']);
    Route::delete('/categories/{id}', [CategoryController::class, 'destroy']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/checklists', [ChecklistController::class, 'index']);
    Route::get('/checklists/{id}', [ChecklistController::class, 'show']);
    Route::post('/checklists', [ChecklistController::class, 'store']);
    Route::post('/checklists/{id}', [ChecklistController::class, 'clone']);
    Route::patch('/checklists/{id}', [ChecklistController::class, 'update']);
    Route::delete('/checklists/{id}', [ChecklistController::class, 'destroy']);
    Route::post('/checklists/create-from-template-checklist/{checklistTemplateId}/category/{categoryId}', [ChecklistController::class, 'createFromTemplateChecklist']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/tasks', [TaskController::class, 'index']);
    Route::get('/tasks/{id}', [TaskController::class, 'show']);
    Route::post('/tasks', [TaskController::class, 'store']);
    Route::patch('/tasks/{id}', [TaskController::class, 'update']);
    Route::delete('/tasks/{id}', [TaskController::class, 'destroy']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/checklist-templates', [ChecklistTemplateController::class, 'index']);
    Route::get('/checklist-templates/{id}', [ChecklistTemplateController::class, 'show']);
    Route::post('/checklist-templates', [ChecklistTemplateController::class, 'store']);
    Route::patch('/checklist-templates/{id}', [ChecklistTemplateController::class, 'update']);
    Route::delete('/checklist-templates/{id}', [ChecklistTemplateController::class, 'destroy']);
    Route::post('/checklist-templates/clone-from-checklist/{checklistId}', [ChecklistTemplateController::class, 'cloneFromChecklist']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/template-tasks', [TemplateTaskController::class, 'index']);
    Route::get('/template-tasks/{id}', [TemplateTaskController::class, 'show']);
    Route::post('/template-tasks', [TemplateTaskController::class, 'store']);
    Route::patch('/template-tasks/{id}', [TemplateTaskController::class, 'update']);
    Route::delete('/template-tasks/{id}', [TemplateTaskController::class, 'destroy']);
});


// Test email route (only for local development)
if (app()->environment('local')) {
    Route::post('/test-email', function () {
        $request = request();
        
        $to = $request->input('to', 'test@example.com');
        $subject = $request->input('subject', 'Test Email');
        $body = $request->input('body', 'This is a test email to verify .eml file creation.');
        
        try {
            Mail::send('emails.plain-text', ['body' => $body], function ($message) use ($to, $subject) {
                $message->to($to)->subject($subject);
            });
            
            $emails = \App\Helpers\MailHelper::getSavedEmails();
            $latest = !empty($emails) ? $emails[0] : null;
            
            return response()->json([
                'success' => true,
                'message' => 'Test email sent successfully',
                'email_file' => $latest ? [
                    'name' => $latest['name'],
                    'path' => $latest['path'],
                    'size' => $latest['size'],
                ] : null
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to send email: ' . $e->getMessage()
            ], 500);
        }
    });
}

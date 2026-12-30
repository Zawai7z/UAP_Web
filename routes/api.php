<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\MediaController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;

// ========================
// Auth Routes
// ========================
Route::prefix('auth')->group(function () {
    // Public
    Route::post('register', [AuthController::class, 'register']);
    Route::post('login', [AuthController::class, 'login']);

    // Protected (JWT)
    Route::middleware('auth:api')->group(function () {
        Route::get('me', [AuthController::class, 'me']);
        Route::post('logout', [AuthController::class, 'logout']);
    });
});

// ========================
// Public Catalog Routes
// ========================
Route::apiResource('media', MediaController::class)
    ->parameters(['media' => 'media'])
    ->only(['index', 'show']);

// ========================
// Protected Routes (JWT)
// ========================
Route::middleware('auth:api')->group(function () {
    // Accessible by all authenticated roles (user & creator): watchlist/collection
    Route::prefix('users/{user}/collection')->group(function () {
        Route::get('/', [UserController::class, 'collection']);
        Route::post('/', [UserController::class, 'addToCollection']);
        Route::delete('/{media}', [UserController::class, 'removeFromCollection']);
    });

    // Creator-only routes (RBAC)
    Route::middleware('role:creator')->group(function () {
        // Creator Studio: Full CRUD konten khusus role creator
        Route::prefix('creator-studio')->name('creator-studio.')->group(function () {
            Route::apiResource('media', MediaController::class)
                ->parameters(['media' => 'media']);
        });

        // Proteksi endpoint manajemen media & users agar tidak bisa diakses role user
        Route::apiResource('media', MediaController::class)
            ->parameters(['media' => 'media'])
            ->except(['index', 'show']);

        Route::apiResource('users', UserController::class);
    });
});

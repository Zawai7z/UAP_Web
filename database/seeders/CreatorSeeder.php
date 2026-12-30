<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class CreatorSeeder extends Seeder
{
    /**
     * Membuat akun creator melalui seeder (role tidak bisa diisi lewat register).
     */
    public function run(): void
    {
        if (! User::where('email', 'creator@flipplay.test')->exists()) {
            User::forceCreate([
                'name' => 'FlipPlay Creator',
                'email' => 'creator@flipplay.test',
                'password' => 'creator123',
                'role' => 'creator',
            ]);
        }
    }
}


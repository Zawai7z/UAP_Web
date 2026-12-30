<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreMediaRequest;
use App\Http\Resources\MediaResource;
use App\Models\Media;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Throwable;

class MediaController extends Controller
{
    /**
     * Menampilkan daftar media (mendukung filter ?search= dan ?type=).
     */
    public function index(Request $request)
    {
        $media = Media::with('users')
            ->search($request->query('search'))
            ->when($request->query('type'), fn ($query, $type) => $query->where('type', $type))
            ->paginate(10);

        return MediaResource::collection($media);
    }

    /**
     * Menampilkan detail satu media beserta pengguna yang mengoleksinya.
     */
    public function show(Media $media)
    {
        return new MediaResource($media->load('users'));
    }

    /**
     * Menambahkan media baru ke katalog FlipPlay (mendukung upload thumbnail).
     */
    public function store(StoreMediaRequest $request)
    {
        $data = $request->safe()->except('thumbnail');
        $storedPath = null;

        if ($request->hasFile('thumbnail')) {
            $storedPath = $request->file('thumbnail')->store('thumbnails', 'public');
            $data['thumbnail'] = $storedPath;
        }

        try {
            $media = Media::create($data);
        } catch (Throwable $exception) {
            if ($storedPath) {
                Storage::disk('public')->delete($storedPath);
            }

            throw $exception;
        }

        return (new MediaResource($media))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Memperbarui data media yang sudah ada (termasuk mengganti thumbnail).
     */
    public function update(StoreMediaRequest $request, Media $media)
    {
        $data = $request->safe()->except('thumbnail');
        $oldPath = $media->thumbnail;
        $newPath = null;

        if ($request->hasFile('thumbnail')) {
            $newPath = $request->file('thumbnail')->store('thumbnails', 'public');
            $data['thumbnail'] = $newPath;
        }

        try {
            $media->update($data);
        } catch (Throwable $exception) {
            if ($newPath) {
                Storage::disk('public')->delete($newPath);
            }

            throw $exception;
        }

        if ($newPath && $oldPath) {
            Storage::disk('public')->delete($oldPath);
        }

        return new MediaResource($media);
    }

    /**
     * Menghapus media dari katalog beserta file thumbnail-nya jika ada.
     */
    public function destroy(Media $media)
    {
        $thumbnailPath = $media->thumbnail;
        $media->delete();

        if ($thumbnailPath) {
            Storage::disk('public')->delete($thumbnailPath);
        }

        return response()->json([
            'message' => 'Media berhasil dihapus',
        ]);
    }
}

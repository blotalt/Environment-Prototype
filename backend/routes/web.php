<?php

use Illuminate\Support\Facades\Route;

// The built React site. During development, use the Vite address instead.
Route::get('/', function () {
    $page = public_path('site/index.html');

    return is_file($page) ? response()->file($page, ['Cache-Control' => 'no-cache'])
        : response('The React site is not built yet. Run "npm run build" in the frontend folder, or open the Vite address.', 503);
});

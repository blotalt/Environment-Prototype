<?php

use App\Http\Controllers\DataController;
use App\Http\Controllers\RecordController;
use Illuminate\Support\Facades\Route;

Route::get('data/{name}', [DataController::class, 'show']);
Route::get('files/{path}', [DataController::class, 'file'])->where('path', 'flood-impact\.json|flood-mapper/(model\.json|t\d+\.png)');

Route::middleware('throttle:240,1')->group(function () {
    Route::get('records/{kind}', [RecordController::class, 'index']);
    Route::post('records/{kind}', [RecordController::class, 'store']);
    Route::put('records/reports/{id}', [RecordController::class, 'merge'])->whereNumber('id');
    Route::delete('records/{kind}/mine', [RecordController::class, 'destroyMine']);
});

<?php

namespace App\Http\Controllers;

use App\Support\Datasets;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;

class DataController extends Controller
{
    /** A dataset from the database. The built JSON is cached until the seeder runs again. */
    public function show(Request $request, string $name): Response
    {
        abort_unless(in_array($name, Datasets::NAMES, true), 404);
        $json = Cache::get("dataset.$name");
        if ($json === null) {
            $json = Datasets::json($name);
            // An empty database is not cached, so data appears as soon as it has been seeded.
            if (strlen($json) > 200) {
                Cache::forever("dataset.$name", $json);
            }
        }
        $response = response($json, 200, ['Content-Type' => 'application/json', 'Cache-Control' => 'no-cache'])->setEtag(md5($json));
        $response->isNotModified($request);

        return $response;
    }

    /** Trained model files and radar tiles. They are not records, so they stay as files. */
    public function file(string $path)
    {
        return response()->file(base_path("../data/$path"), ['Cache-Control' => 'no-cache']);
    }
}

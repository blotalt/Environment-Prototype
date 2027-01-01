<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/** Entries people type into the tools. Everyone sees them; a browser can remove only its own. */
class RecordController extends Controller
{
    /** kind => [table, field sent by the page => [column, rules]] */
    private static function kinds(): array
    {
        $date = ['date', ['required', 'date_format:Y-m-d', 'after:1950-01-01', 'before_or_equal:tomorrow']];
        $count = ['required', 'integer', 'min:0', 'max:1000000'];
        $value = fn ($max) => ['required', 'numeric', 'min:0', "max:$max"];

        return [
            'patrol' => ['patrol_reports', [
                'date' => $date,
                'cell' => ['cell', ['required', 'regex:/^\d{1,2}\.\d{2}, \d{3}\.\d{2}$/']],
                'found' => ['found', ['required', Rule::in(['Active fire', 'Burnt, now out', 'Farm burning', 'No fire'])]],
                'note' => ['note', ['present', 'nullable', 'string', 'max:200']],
            ]],
            'bank' => ['bank_measurements', ['site' => ['site', ['required', 'string', 'max:60']], 'date' => $date, 'dist' => ['distance_m', $value(5000)]]],
            'pests' => ['pest_checks', [
                'date' => $date, 'pest' => ['pest', ['required', Rule::in(['bph', 'blast', 'worm'])]],
                'where' => ['place', ['required', 'string', 'max:80']], 'count' => ['count', $count],
            ]],
            'cases' => ['clinic_counts', ['date' => $date, 'clinic' => ['clinic', ['required', 'string', 'max:60']], 'n' => ['cases', $count]]],
            'lake' => ['lake_tests', [
                'date' => $date, 'place' => ['place', ['required', 'string', 'max:60']], 'do' => ['oxygen', $value(2000)], 'ph' => ['ph', $value(14)],
                'tu' => ['turbidity', $value(2000)], 'te' => ['temperature', $value(2000)], 'kg' => ['catch_kg', $value(100000)], 'l' => ['level', ['required', 'integer', 'between:0,3']],
            ]],
            'plastic' => ['plastic_counts', [
                'bridge' => ['bridge', ['required', 'string', 'max:60']], 'date' => $date,
                'minutes' => ['minutes', ['required', 'numeric', 'between:1,1440']], 'watched' => ['watched_m', ['required', 'numeric', 'between:0.5,5000']],
                'width' => ['river_m', ['required', 'numeric', 'between:1,5000', 'gte:watched']], 'items' => ['items', $count],
            ]],
            'reports' => ['disaster_reports', [
                'type' => ['type', ['required', Rule::in(['flood', 'storm', 'lightning', 'drought', 'fire', 'bank'])]],
                'date' => $date, 'commune' => ['commune_code', ['required', 'string', 'exists:communes,code']],
                'dead' => ['dead', $count], 'hurt' => ['hurt', $count], 'houses' => ['houses', $count], 'ha' => ['ha', $count],
            ]],
        ];
    }

    private static function kind(string $kind): array
    {
        return self::kinds()[$kind] ?? abort(404);
    }

    private static function owner(Request $request): string
    {
        $id = $request->header('X-Browser-Id', '');
        abort_unless(preg_match('/^[0-9a-f-]{36}$/', $id), 422, 'This browser did not send its id. Reload the page.');

        return hash('sha256', $id);
    }

    private static function output(object $row, array $fields, ?string $owner): array
    {
        $out = ['id' => $row->id, 'mine' => $owner !== null && $row->owner === $owner];
        foreach ($fields as $field => [$column]) {
            $out[$field] = $row->$column ?? '';
        }

        return isset($row->updates) ? $out + ['updates' => $row->updates] : $out;
    }

    public function index(Request $request, string $kind): array
    {
        [$table, $fields] = self::kind($kind);
        $owner = $request->hasHeader('X-Browser-Id') ? self::owner($request) : null;

        // The newest 1,000, returned oldest first.
        return DB::table($table)->orderByDesc('id')->limit(1000)->get()->reverse()->map(fn ($r) => self::output($r, $fields, $owner))->values()->all();
    }

    public function store(Request $request, string $kind): JsonResponse
    {
        [$table, $fields] = self::kind($kind);
        $owner = self::owner($request);
        $input = $request->validate(array_map(fn ($f) => $f[1], $fields));
        $row = ['owner' => $owner, 'created_at' => now(), 'updated_at' => now()];
        foreach ($fields as $field => [$column]) {
            $row[$column] = $input[$field] ?? '';
        }

        return DB::transaction(function () use ($request, $kind, $table, $fields, $owner, $row) {
            if ($kind === 'reports' && ! $request->boolean('separate')) {
                // Holding the commune row makes two people reporting at the same moment wait for each other.
                DB::table('communes')->where('code', $row['commune_code'])->lockForUpdate()->value('code');
                if ($match = self::match($row)) {
                    return response()->json(['message' => 'This may already be reported.', 'match' => self::output($match, $fields, $owner)], 409);
                }
            }
            $id = DB::table($table)->insertGetId($row);

            return response()->json(self::output(DB::table($table)->find($id), $fields, $owner), 201);
        });
    }

    /** Same type, same commune and close in time: probably the same event. */
    private static function match(array $row): ?object
    {
        $days = ['drought' => 60, 'flood' => 14][$row['type']] ?? 3;
        $day = fn ($n) => date('Y-m-d', strtotime("{$row['date']} $n days"));

        return DB::table('disaster_reports')->where('commune_code', $row['commune_code'])->where('type', $row['type'])
            ->whereBetween('date', [$day("-$days"), $day("+$days")])->orderBy('id')->first();
    }

    /** "Same event: use my new numbers". The old numbers are kept in disaster_report_updates. */
    public function merge(Request $request, int $id): array
    {
        [$table, $fields] = self::kind('reports');
        $owner = self::owner($request);
        $counts = $request->validate(array_map(fn ($f) => $f[1], array_intersect_key($fields, array_flip(['dead', 'hurt', 'houses', 'ha']))));

        return DB::transaction(function () use ($table, $fields, $owner, $counts, $id) {
            $old = DB::table($table)->where('id', $id)->lockForUpdate()->first() ?? abort(404);
            DB::table('disaster_report_updates')->insert(['disaster_report_id' => $id, 'owner' => $owner, 'created_at' => now(), 'updated_at' => now(),
                'dead' => $old->dead, 'hurt' => $old->hurt, 'houses' => $old->houses, 'ha' => $old->ha]);
            DB::table($table)->where('id', $id)->update($counts + ['updates' => $old->updates + 1, 'updated_at' => now()]);

            return self::output(DB::table($table)->find($id), $fields, $owner);
        });
    }

    public function destroyMine(Request $request, string $kind): array
    {
        return ['removed' => DB::table(self::kind($kind)[0])->where('owner', self::owner($request))->delete()];
    }
}

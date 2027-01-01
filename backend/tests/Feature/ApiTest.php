<?php

namespace Tests\Feature;

use App\Support\Datasets;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ApiTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    private function browser(string $n = 'a'): static
    {
        return $this->withHeader('X-Browser-Id', str_repeat($n, 8).'-0000-4000-8000-000000000000');
    }

    private function report(array $change = []): array
    {
        return $change + ['type' => 'storm', 'date' => '2026-05-12', 'commune' => '010201', 'dead' => 0, 'hurt' => 1, 'houses' => 10, 'ha' => 0];
    }

    /** Whole numbers and decimals compare equal, as they do in JavaScript. Key order does not matter. */
    private static function same(mixed $a, mixed $b, string $at = ''): ?string
    {
        if (is_array($a) && is_array($b)) {
            if (count($a) !== count($b)) {
                return "$at has ".count($b).' items, not '.count($a);
            }
            foreach ($a as $k => $v) {
                if (! array_key_exists($k, $b)) {
                    return "$at/$k is missing";
                }
                if ($e = self::same($v, $b[$k], "$at/$k")) {
                    return $e;
                }
            }

            return null;
        }
        $ok = (is_int($a) || is_float($a)) && (is_int($b) || is_float($b)) ? abs($a - $b) < 1e-9 : $a === $b;

        return $ok ? null : "$at is ".json_encode($b).', not '.json_encode($a);
    }

    public function test_every_dataset_comes_back_from_the_database_unchanged(): void
    {
        foreach (Datasets::NAMES as $name) {
            $file = json_decode(file_get_contents(base_path("../data/$name.json")), true);
            $this->assertNull(self::same($file, $this->get("/api/data/$name")->assertOk()->json()), $name);
        }
    }

    public function test_seeding_again_keeps_what_people_entered(): void
    {
        $this->browser()->postJson('/api/records/reports', $this->report())->assertCreated();
        $before = DB::table('schools')->count();
        $this->seed();
        $this->assertSame(1, DB::table('disaster_reports')->count());
        $this->assertSame($before, DB::table('schools')->count());
    }

    public function test_a_double_report_is_caught_and_merged(): void
    {
        $this->browser()->postJson('/api/records/reports', $this->report())->assertCreated();
        $id = $this->browser('b')->postJson('/api/records/reports', $this->report(['date' => '2026-05-15', 'houses' => 14]))->assertConflict()->json('match.id');
        $this->browser('b')->putJson("/api/records/reports/$id", ['dead' => 0, 'hurt' => 1, 'houses' => 14, 'ha' => 0])->assertOk()->assertJson(['houses' => 14, 'updates' => 1, 'date' => '2026-05-12']);
        $this->assertSame(1, DB::table('disaster_reports')->count());
        $this->assertSame(10, (int) DB::table('disaster_report_updates')->value('houses'));
        // Later, elsewhere, another type, or marked as separate: all new events.
        foreach ([['date' => '2026-05-16'], ['commune' => '010202'], ['type' => 'fire'], ['separate' => true]] as $change) {
            $this->browser()->postJson('/api/records/reports', $this->report($change))->assertCreated();
        }
    }

    public function test_every_kind_saves_and_returns_the_same_fields(): void
    {
        foreach ([
            'patrol' => ['date' => '2026-12-26', 'cell' => '13.65, 102.95', 'found' => 'No fire', 'note' => ''],
            'bank' => ['site' => 'ផ្ទះ A <b>', 'date' => '2026-12-26', 'dist' => 17.5],
            'pests' => ['date' => '2026-12-26', 'pest' => 'bph', 'where' => 'Bavel', 'count' => 6],
            'cases' => ['date' => '2026-12-26', 'clinic' => 'Clinic 1', 'n' => 4],
            'lake' => ['date' => '2026-12-26', 'place' => 'Chhnok Tru', 'do' => 5.5, 'ph' => 7.1, 'tu' => 40, 'te' => 29, 'kg' => 3.2, 'l' => 0],
            'plastic' => ['bridge' => 'Bridge 1', 'date' => '2026-12-26', 'minutes' => 10, 'watched' => 15, 'width' => 300.5, 'items' => 12],
        ] as $kind => $row) {
            $this->browser()->postJson("/api/records/$kind", $row)->assertCreated();
            $got = $this->browser('b')->getJson("/api/records/$kind")->assertOk()->assertJsonCount(1)->json(0);
            $this->assertFalse($got['mine']);
            $this->assertArrayNotHasKey('owner', $got);
            $this->assertNull(self::same($row, array_intersect_key($got, $row)), $kind);
        }
    }

    public function test_a_browser_can_remove_only_its_own_entries(): void
    {
        foreach (['a', 'b'] as $n) {
            $this->browser($n)->postJson('/api/records/cases', ['date' => '2026-12-26', 'clinic' => $n, 'n' => 1])->assertCreated();
        }
        $this->browser('a')->deleteJson('/api/records/cases/mine')->assertJson(['removed' => 1]);
        $this->assertSame('b', DB::table('clinic_counts')->sole()->clinic);
    }

    public function test_bad_requests_are_refused(): void
    {
        foreach ([['type' => 'war'], ['commune' => '999999'], ['dead' => -1], ['houses' => 1.5], ['date' => '2126-01-01'], ['date' => 'x']] as $bad) {
            $this->browser()->postJson('/api/records/reports', $this->report($bad))->assertUnprocessable();
        }
        foreach ([['minutes' => 0], ['watched' => 400], ['items' => -1]] as $bad) {
            $this->browser()->postJson('/api/records/plastic', $bad + ['bridge' => 'x', 'date' => '2026-12-26', 'minutes' => 10, 'watched' => 15, 'width' => 300, 'items' => 12])->assertUnprocessable();
        }
        $this->browser()->postJson('/api/records/users', [])->assertNotFound();
        $this->getJson('/api/data/users')->assertNotFound();
        foreach (['../backend/.env', '..%2Fbackend%2F.env', 'flood-mapper/../provinces.json', 'papers.json'] as $path) {
            $this->assertContains($this->get("/api/files/$path")->status(), [400, 404], $path);
        }
        $this->get('/api/files/flood-mapper/model.json')->assertOk();
        $this->flushHeaders()->postJson('/api/records/cases', ['date' => '2026-12-26', 'clinic' => 'x', 'n' => 1])->assertUnprocessable();
    }
}

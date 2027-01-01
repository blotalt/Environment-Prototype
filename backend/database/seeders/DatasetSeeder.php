<?php

namespace Database\Seeders;

use App\Support\Datasets;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Loads data/*.json into the reference tables. Safe to run again: it updates rows and never touches
 * the reports and measurements people have entered.
 */
class DatasetSeeder extends Seeder
{
    private const SCORES = ['drought', 'flood', 'wind', 'heat', 'health', 'water', 'education', 'livelihoods', 'protection', 'vulnerability', 'exposure', 'total', 'risk_rank', 'children'];

    public function run(): void
    {
        DB::transaction(function () {
            // Lists without a natural key are replaced as a whole.
            foreach (['passages', 'storm_points', 'storms', 'fires', 'river_flows', 'river_sites', 'schools', 'evacuation_sites', 'waste_makeup', 'waste_methane'] as $t) {
                DB::table($t)->delete();
            }
            $this->places();
            $this->floodAccess();
            $this->weather();
            $this->rivers();
            $this->events();
            $this->papers();
            $this->trash();
        });
        foreach (Datasets::NAMES as $name) {
            Cache::forget("dataset.$name");
        }
    }

    private function read(string $name): array
    {
        return json_decode(file_get_contents(base_path("../data/$name.json")), true, 512, JSON_THROW_ON_ERROR);
    }

    private function put(string $table, array $rows, ?array $key = null, int $size = 200): void
    {
        foreach (array_chunk($rows, $size) as $part) {
            $key ? DB::table($table)->upsert($part, $key) : DB::table($table)->insert($part);
        }
    }

    private function places(): void
    {
        $shape = fn ($f) => json_encode($f['geometry'], JSON_THROW_ON_ERROR);
        $at = array_map(fn ($p) => $p['at'], $this->read('weather')['prov']);
        $rows = [];
        foreach ($this->read('provinces')['features'] as $i => $f) {
            $code = $f['properties']['adm1_srcid'];
            $rows[] = ['code' => $code, 'position' => $i, 'name' => $f['properties']['adm1_name'], 'lon' => $at[$code][0] ?? null, 'lat' => $at[$code][1] ?? null, 'geometry' => $shape($f)];
        }
        $this->put('provinces', $rows, ['code'], 25);

        $rows = [];
        foreach ($this->read('districts')['features'] as $i => $f) {
            $p = $f['properties'];
            $rows[] = ['code' => $p['adm2_srcid'], 'position' => $i, 'name' => $p['adm2_name'], 'province_code' => $p['adm1_srcid'], 'geometry' => $shape($f)];
        }
        $this->put('districts', $rows, ['code'], 100);

        $rows = [];
        foreach ($this->read('communes')['features'] as $i => $f) {
            $p = $f['properties'];
            $rows[] = ['code' => $p['c'], 'position' => $i, 'name' => $p['n'], 'district' => $p['d'], 'province_code' => 'KH'.substr($p['c'], 0, 2), 'wfp_flood' => $p['w'], 'geometry' => $shape($f)]
                + array_combine(self::SCORES, $p['v'] ?? array_fill(0, count(self::SCORES), null));
        }
        $this->put('communes', $rows, ['code'], 100);
    }

    private function floodAccess(): void
    {
        $a = $this->read('flood-access');
        $cols = ['people', 'exposed', 'exposed_100yr', 'evacuation_minutes', 'evacuation_minutes_100yr', 'schools', 'schools_flooded', 'hospitals', 'hospitals_flooded', 'hospital_1h_percent'];
        $rows = [];
        foreach ($a['d'] as $code => $v) {
            $rows[] = ['district_code' => (string) $code] + array_combine($cols, $v);
        }
        $this->put('flood_exposure', $rows, ['district_code']);
        $this->put('schools', array_map(fn ($s) => array_combine(['lon', 'lat', 'name', 'district', 'province', 'pupils', 'site_km'], $s), $a['schools']));
        $this->put('evacuation_sites', array_map(fn ($s) => array_combine(['lon', 'lat', 'type', 'province', 'families'], $s), $a['sites']));
    }

    private function weather(): void
    {
        $w = $this->read('weather');
        $rows = [];
        foreach ($w['prov'] as $code => $p) {
            foreach ($w['days'] as $i => $day) {
                $row = ['province_code' => $code, 'day' => $day];
                foreach (Datasets::WEATHER as $c) {
                    $row[$c] = $p[$c][$i];
                }
                $rows[] = $row;
            }
        }
        $this->put('weather_days', $rows, ['province_code', 'day'], 500);

        $d = $this->read('drought');
        $rows = [];
        foreach ($d['prov'] as $code => $p) {
            foreach ($d['months'] as $i => $month) {
                $rows[] = ['province_code' => $code, 'month' => $month, 'rain_percent' => $p['r'][$i], 'rain_normal' => $p['a'][$i], 'vegetation' => $p['v'][$i]];
            }
        }
        $this->put('drought_months', $rows, ['province_code', 'month'], 1000);
    }

    private function rivers(): void
    {
        foreach ($this->read('rivers') as $name => $r) {
            $id = DB::table('river_sites')->insertGetId(['name' => $name, 'lon' => $r['at'][0], 'lat' => $r['at'][1]]);
            $rows = [];
            foreach ($r['m'] + $r['peak'] as $period => $flow) {
                $rows[] = ['river_site_id' => $id, 'period' => (string) $period, 'flow' => $flow];
            }
            $this->put('river_flows', $rows);
        }
    }

    private function events(): void
    {
        $this->put('fires', array_map(fn ($p) => array_combine(['lon', 'lat', 'day', 'confidence', 'power', 'province_code', 'satellite'], $p), $this->read('fires')['points']), null, 500);
        $points = [];
        foreach ($this->read('storms') as [$name, $season, $track]) {
            $id = DB::table('storms')->insertGetId(['name' => $name, 'season' => $season]);
            foreach ($track as $p) {
                $points[] = ['storm_id' => $id] + array_combine(['lon', 'lat', 'wind_knots', 'hour'], $p);
            }
        }
        $this->put('storm_points', $points, null, 500);
        $rows = [];
        foreach ($this->read('yield') as $year => $kg) {
            $rows[] = ['year' => $year, 'kg_per_ha' => $kg];
        }
        $this->put('yields', $rows, ['year']);
    }

    private function trash(): void
    {
        $trash = $this->read('trash');
        $cols = ['districts', 'districts_served', 'generated_t_day', 'collected_t_day', 'landfills', 'landfill_ha', 'incinerators'];
        $rows = [];
        foreach ($trash['prov'] as $code => $p) {
            $rows[] = ['province_code' => $code] + array_combine($cols, $p);
        }
        $this->put('waste_provinces', $rows, ['province_code']);
        $this->put('waste_makeup', array_map(fn ($m) => array_combine(['place', 'province_code', 'food', 'paper', 'plastic', 'metal', 'textile', 'glass', 'wood', 'other'], $m), $trash['makeup']));
        $rows = [];
        foreach (['prov' => 'province', 'city' => 'city'] as $key => $level) {
            foreach ($trash['methane'][$key] as $place => $tonnes) {
                foreach ($tonnes as $i => $t) {
                    $rows[] = ['level' => $level, 'place' => $place, 'month' => $trash['methane']['months'][$i], 'tonnes' => $t];
                }
            }
        }
        $this->put('waste_methane', $rows);
        $this->put('waste_khans', array_map(fn ($k) => array_combine(['district_code', 'name', 'people', 'km2', 'carts', 'poor_communities'], $k), $trash['khans']), ['district_code']);
    }

    private function papers(): void
    {
        $cols = ['code', 'title', 'authors', 'year', 'venue', 'link', 'licence', 'topics', 'scope'];
        $this->put('papers', array_map(fn ($p) => array_combine($cols, $p), $this->read('papers')['papers']), ['code'], 100);
        $this->put('passages', array_map(fn ($p) => array_combine(['paper_code', 'page', 'body'], $p), $this->read('passages')), null, 100);
    }
}

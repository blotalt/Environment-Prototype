<?php

namespace App\Support;

use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** Reads the reference tables and returns each dataset in the compact shape the React tools expect. */
class Datasets
{
    public const NAMES = ['provinces', 'districts', 'communes', 'flood-access', 'weather', 'drought', 'rivers', 'fires', 'storms', 'yield', 'papers', 'passages', 'trash'];

    public const WEATHER = ['tx', 'tn', 'rh', 'rain', 'gust', 'et0', 'cape', 'pm'];

    public static function json(string $name): string
    {
        $data = match ($name) {
            'provinces' => self::map(self::places('provinces'), fn ($p) => ['adm1_srcid' => $p->code, 'adm1_name' => $p->name]),
            'districts' => self::map(self::places('districts'), fn ($d) => ['adm2_srcid' => $d->code, 'adm2_name' => $d->name, 'adm1_name' => $d->province, 'adm1_srcid' => $d->province_code]),
            'communes' => self::map(self::places('communes'), fn ($c) => ['c' => $c->code, 'n' => $c->name, 'd' => $c->district, 'p' => $c->province, 'v' => self::scores($c), 'w' => $c->wfp_flood]),
            'flood-access' => self::floodAccess(),
            'weather' => self::weather(),
            'drought' => self::drought(),
            'rivers' => self::rivers(),
            'fires' => self::fires(),
            'storms' => self::storms(),
            'yield' => (object) DB::table('yields')->orderBy('year')->pluck('kg_per_ha', 'year')->all(),
            'papers' => ['papers' => self::rows('papers', ['code', 'title', 'authors', 'year', 'venue', 'link', 'licence', 'topics', 'scope'], 'code')],
            'passages' => self::rows('passages', ['paper_code', 'page', 'body']),
            'trash' => self::trash(),
        };

        return is_string($data) ? $data : self::encode($data);
    }

    private static function encode(mixed $value): string
    {
        return json_encode($value, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    private static function rows(string $table, array $columns, string $order = 'id'): array
    {
        return DB::table($table)->orderBy($order)->get($columns)->map(fn ($r) => array_values((array) $r))->all();
    }

    private static function places(string $table): Collection
    {
        $q = DB::table($table)->orderBy("$table.position");

        return $table === 'provinces' ? $q->get()
            : $q->join('provinces', 'provinces.code', '=', "$table.province_code")->get(["$table.*", 'provinces.name as province']);
    }

    /** Shapes are stored as JSON text, so they are joined in without decoding them first. */
    private static function map(Collection $places, callable $properties): string
    {
        return '{"type":"FeatureCollection","features":['.$places->map(
            fn ($p) => '{"type":"Feature","properties":'.self::encode($properties($p)).',"geometry":'.$p->geometry.'}'
        )->implode(',').']}';
    }

    private static function scores(object $c): ?array
    {
        return $c->total === null && $c->risk_rank === null ? null : [
            $c->drought, $c->flood, $c->wind, $c->heat, $c->health, $c->water, $c->education, $c->livelihoods,
            $c->protection, $c->vulnerability, $c->exposure, $c->total, $c->risk_rank, $c->children,
        ];
    }

    private static function floodAccess(): array
    {
        $d = DB::table('flood_exposure')->orderBy('district_code')->get()->mapWithKeys(fn ($r) => [$r->district_code => [
            $r->people, $r->exposed, $r->exposed_100yr, $r->evacuation_minutes, $r->evacuation_minutes_100yr,
            $r->schools, $r->schools_flooded, $r->hospitals, $r->hospitals_flooded, $r->hospital_1h_percent,
        ]]);

        return [
            'd' => (object) $d->all(),
            'schools' => self::rows('schools', ['lon', 'lat', 'name', 'district', 'province', 'pupils', 'site_km']),
            'sites' => self::rows('evacuation_sites', ['lon', 'lat', 'type', 'province', 'families']),
        ];
    }

    private static function weather(): array
    {
        $rows = DB::table('weather_days')->orderBy('province_code')->orderBy('day')->get()->groupBy('province_code');
        $prov = [];
        foreach (DB::table('provinces')->orderBy('code')->get(['code', 'name', 'lon', 'lat']) as $p) {
            $prov[$p->code] = ['n' => $p->name, 'at' => [$p->lon, $p->lat]];
            foreach (self::WEATHER as $c) {
                $prov[$p->code][$c] = ($rows[$p->code] ?? collect())->pluck($c)->all();
            }
        }

        return ['days' => $rows->first()?->pluck('day')->all() ?? [], 'prov' => (object) $prov];
    }

    private static function drought(): array
    {
        $rows = DB::table('drought_months')->orderBy('province_code')->orderBy('month')->get()->groupBy('province_code');
        $prov = [];
        foreach (DB::table('provinces')->orderBy('code')->pluck('name', 'code') as $code => $name) {
            $r = $rows[$code] ?? collect();
            $prov[$code] = ['n' => $name, 'r' => $r->pluck('rain_percent')->all(), 'a' => $r->pluck('rain_normal')->all(), 'v' => $r->pluck('vegetation')->all()];
        }

        return ['months' => $rows->first()?->pluck('month')->all() ?? [], 'prov' => (object) $prov];
    }

    private static function rivers(): object
    {
        $flows = DB::table('river_flows')->orderBy('period')->get()->groupBy('river_site_id');
        $out = [];
        foreach (DB::table('river_sites')->orderBy('id')->get() as $s) {
            $all = $flows[$s->id]->pluck('flow', 'period');
            [$years, $months] = $all->partition(fn ($v, $period) => strlen((string) $period) === 4);
            $out[$s->name] = ['at' => [$s->lon, $s->lat], 'm' => (object) $months->all(), 'peak' => (object) $years->all()];
        }

        return (object) $out;
    }

    /** @return array{prov: object, makeup: array, methane: array, khans: array} */
    private static function trash(): array
    {
        $methane = DB::table('waste_methane')->orderBy('place')->orderBy('month')->get();
        $by = fn (string $level) => (object) $methane->where('level', $level)->groupBy('place')->map(fn ($rows) => $rows->pluck('tonnes')->all())->all();

        return [
            'prov' => (object) DB::table('waste_provinces')->orderBy('province_code')->get()->mapWithKeys(fn ($p) => [$p->province_code => [
                $p->districts, $p->districts_served, $p->generated_t_day, $p->collected_t_day, $p->landfills, $p->landfill_ha, $p->incinerators,
            ]])->all(),
            'makeup' => self::rows('waste_makeup', ['place', 'province_code', 'food', 'paper', 'plastic', 'metal', 'textile', 'glass', 'wood', 'other']),
            'methane' => ['months' => $methane->pluck('month')->unique()->sort()->values()->all(), 'prov' => $by('province'), 'city' => $by('city')],
            'khans' => self::rows('waste_khans', ['district_code', 'name', 'people', 'km2', 'carts', 'poor_communities'], 'district_code'),
        ];
    }

    private static function fires(): array
    {
        return [
            'points' => self::rows('fires', ['lon', 'lat', 'day', 'confidence', 'power', 'province_code', 'satellite']),
            'days' => DB::table('fires')->distinct()->orderBy('day')->pluck('day')->all(),
        ];
    }

    private static function storms(): array
    {
        $points = DB::table('storm_points')->orderBy('id')->get()->groupBy('storm_id');

        return DB::table('storms')->orderBy('id')->get()->map(fn ($s) => [
            $s->name, $s->season, $points[$s->id]->map(fn ($p) => [$p->lon, $p->lat, $p->wind_knots, $p->hour])->all(),
        ])->all();
    }
}

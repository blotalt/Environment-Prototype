<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Open data the tools read. DatasetSeeder fills these tables from the repository's data/ folder. */
return new class extends Migration
{
    public const SCORES = ['drought', 'flood', 'wind', 'heat', 'health', 'water', 'education', 'livelihoods', 'protection', 'vulnerability', 'exposure', 'total'];

    public function up(): void
    {
        Schema::create('provinces', function (Blueprint $t) {
            $t->char('code', 4)->primary();
            $t->unsignedSmallInteger('position');
            $t->string('name', 60);
            $t->double('lon')->nullable();
            $t->double('lat')->nullable();
            $t->longText('geometry');
        });
        Schema::create('districts', function (Blueprint $t) {
            $t->char('code', 6)->primary();
            $t->unsignedSmallInteger('position');
            $t->string('name', 80);
            $t->char('province_code', 4);
            $t->longText('geometry');
            $t->foreign('province_code')->references('code')->on('provinces');
        });
        Schema::create('communes', function (Blueprint $t) {
            $t->char('code', 6)->primary();
            $t->unsignedSmallInteger('position');
            $t->string('name', 80);
            // Kept as a name: 94 communes have a code that does not follow their 2026 district.
            $t->string('district', 80);
            $t->char('province_code', 4);
            foreach (self::SCORES as $c) {
                $t->double($c)->nullable();
            }
            $t->unsignedSmallInteger('risk_rank')->nullable();
            $t->unsignedInteger('children')->nullable();
            $t->double('wfp_flood')->nullable();
            $t->longText('geometry');
            $t->foreign('province_code')->references('code')->on('provinces');
        });
        // No foreign key: 8 rows use district codes that are not in the 2026 boundaries.
        Schema::create('flood_exposure', function (Blueprint $t) {
            $t->char('district_code', 4)->primary();
            foreach (['people', 'exposed', 'exposed_100yr', 'schools', 'schools_flooded', 'hospitals', 'hospitals_flooded', 'hospital_1h_percent'] as $c) {
                $t->integer($c)->nullable();
            }
            $t->double('evacuation_minutes')->nullable();
            $t->double('evacuation_minutes_100yr')->nullable();
        });
        Schema::create('schools', function (Blueprint $t) {
            $t->id();
            $t->double('lon');
            $t->double('lat');
            $t->string('name', 120);
            $t->string('district', 80);
            $t->string('province', 60);
            $t->unsignedInteger('pupils')->nullable();
            $t->double('site_km')->nullable();
        });
        Schema::create('evacuation_sites', function (Blueprint $t) {
            $t->id();
            $t->double('lon');
            $t->double('lat');
            $t->string('type', 80);
            $t->string('province', 60);
            $t->unsignedInteger('families')->nullable();
        });
        Schema::create('weather_days', function (Blueprint $t) {
            $t->char('province_code', 4);
            $t->date('day');
            foreach (['tx', 'tn', 'rh', 'rain', 'gust', 'et0', 'cape', 'pm'] as $c) {
                $t->double($c)->nullable();
            }
            $t->primary(['province_code', 'day']);
            $t->foreign('province_code')->references('code')->on('provinces');
        });
        Schema::create('drought_months', function (Blueprint $t) {
            $t->char('province_code', 4);
            $t->char('month', 7);
            $t->integer('rain_percent')->nullable();
            $t->integer('rain_normal')->nullable();
            $t->integer('vegetation')->nullable();
            $t->primary(['province_code', 'month']);
            $t->foreign('province_code')->references('code')->on('provinces');
        });
        Schema::create('river_sites', function (Blueprint $t) {
            $t->id();
            $t->string('name', 60)->unique();
            $t->double('lon');
            $t->double('lat');
        });
        Schema::create('river_flows', function (Blueprint $t) {
            $t->foreignId('river_site_id')->constrained()->cascadeOnDelete();
            $t->string('period', 7)->comment('YYYY-MM for a monthly mean, YYYY for the highest day of that year');
            $t->unsignedInteger('flow');
            $t->primary(['river_site_id', 'period']);
        });
        Schema::create('fires', function (Blueprint $t) {
            $t->id();
            $t->double('lon');
            $t->double('lat');
            $t->date('day')->index();
            $t->char('confidence', 1);
            $t->double('power');
            $t->char('province_code', 4);
            $t->char('satellite', 1);
            $t->foreign('province_code')->references('code')->on('provinces');
        });
        Schema::create('storms', function (Blueprint $t) {
            $t->id();
            $t->string('name', 60);
            $t->unsignedSmallInteger('season');
        });
        Schema::create('storm_points', function (Blueprint $t) {
            $t->id();
            $t->foreignId('storm_id')->constrained()->cascadeOnDelete();
            $t->double('lon');
            $t->double('lat');
            $t->double('wind_knots')->nullable();
            $t->char('hour', 13);
        });
        Schema::create('yields', function (Blueprint $t) {
            $t->unsignedSmallInteger('year')->primary();
            $t->unsignedInteger('kg_per_ha');
        });
        Schema::create('papers', function (Blueprint $t) {
            $t->char('code', 5)->primary();
            $t->text('title');
            $t->string('authors', 255);
            $t->unsignedSmallInteger('year')->nullable();
            $t->string('venue', 255);
            $t->string('link', 500);
            $t->string('licence', 60);
            $t->string('topics', 255);
            $t->string('scope', 20);
        });
        Schema::create('passages', function (Blueprint $t) {
            $t->id();
            $t->char('paper_code', 5);
            $t->unsignedSmallInteger('page');
            $t->text('body');
            $t->foreign('paper_code')->references('code')->on('papers');
        });
    }

    public function down(): void
    {
        foreach (['passages', 'papers', 'yields', 'storm_points', 'storms', 'fires', 'river_flows', 'river_sites', 'drought_months', 'weather_days', 'evacuation_sites', 'schools', 'flood_exposure', 'communes', 'districts', 'provinces'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};

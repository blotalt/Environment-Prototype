<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Open data on trash, filled by DatasetSeeder, and the floating plastic counts people type in. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('waste_provinces', function (Blueprint $t) {
            $t->char('province_code', 4)->primary();
            foreach (['districts', 'districts_served', 'generated_t_day', 'collected_t_day', 'landfills', 'incinerators'] as $c) {
                $t->unsignedInteger($c)->nullable();
            }
            $t->double('landfill_ha')->nullable();
            $t->foreign('province_code')->references('code')->on('provinces');
        });
        Schema::create('waste_makeup', function (Blueprint $t) {
            $t->id();
            $t->string('place', 60);
            $t->char('province_code', 4)->nullable();
            foreach (['food', 'paper', 'plastic', 'metal', 'textile', 'glass', 'wood', 'other'] as $c) {
                $t->double($c)->nullable()->comment('% of weight');
            }
        });
        Schema::create('waste_methane', function (Blueprint $t) {
            $t->string('level', 10);
            $t->string('place', 60)->comment('Province code or city name');
            $t->char('month', 7);
            $t->double('tonnes');
            $t->primary(['level', 'place', 'month']);
        });
        Schema::create('waste_khans', function (Blueprint $t) {
            $t->char('district_code', 6)->primary();
            $t->string('name', 60);
            $t->unsignedInteger('people')->nullable();
            $t->double('km2');
            $t->unsignedInteger('carts');
            $t->unsignedInteger('poor_communities');
        });
        Schema::create('plastic_counts', function (Blueprint $t) {
            $t->id();
            $t->char('owner', 64)->index();
            $t->timestamps();
            $t->string('bridge', 60);
            $t->date('date');
            foreach (['minutes', 'watched_m', 'river_m'] as $c) {
                $t->double($c);
            }
            $t->unsignedInteger('items');
        });
    }

    public function down(): void
    {
        foreach (['plastic_counts', 'waste_khans', 'waste_methane', 'waste_makeup', 'waste_provinces'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};

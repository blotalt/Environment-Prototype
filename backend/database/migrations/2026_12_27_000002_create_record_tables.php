<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** What people type into the tools. `owner` is a hash of a random browser id, not a person. */
return new class extends Migration
{
    public function up(): void
    {
        $own = function (Blueprint $t) {
            $t->id();
            $t->char('owner', 64)->index();
            $t->timestamps();
        };
        Schema::create('disaster_reports', function (Blueprint $t) use ($own) {
            $own($t);
            $t->string('type', 20);
            $t->date('date');
            $t->char('commune_code', 6);
            foreach (['dead', 'hurt', 'houses', 'ha'] as $c) {
                $t->unsignedInteger($c)->default(0);
            }
            $t->unsignedInteger('updates')->default(0);
            $t->index(['commune_code', 'type', 'date']);
            $t->foreign('commune_code')->references('code')->on('communes');
        });
        // The numbers a report held before each update, so a wrong update can be undone.
        Schema::create('disaster_report_updates', function (Blueprint $t) use ($own) {
            $own($t);
            $t->foreignId('disaster_report_id')->constrained()->cascadeOnDelete();
            foreach (['dead', 'hurt', 'houses', 'ha'] as $c) {
                $t->unsignedInteger($c);
            }
        });
        Schema::create('patrol_reports', function (Blueprint $t) use ($own) {
            $own($t);
            $t->date('date');
            $t->string('cell', 20);
            $t->string('found', 30);
            $t->string('note', 200)->default('');
        });
        Schema::create('bank_measurements', function (Blueprint $t) use ($own) {
            $own($t);
            $t->string('site', 60);
            $t->date('date');
            $t->double('distance_m');
        });
        Schema::create('pest_checks', function (Blueprint $t) use ($own) {
            $own($t);
            $t->date('date');
            $t->string('pest', 20);
            $t->string('place', 80);
            $t->unsignedInteger('count');
        });
        Schema::create('clinic_counts', function (Blueprint $t) use ($own) {
            $own($t);
            $t->date('date');
            $t->string('clinic', 60);
            $t->unsignedInteger('cases');
        });
        Schema::create('lake_tests', function (Blueprint $t) use ($own) {
            $own($t);
            $t->date('date');
            $t->string('place', 60);
            foreach (['oxygen', 'ph', 'turbidity', 'temperature', 'catch_kg'] as $c) {
                $t->double($c);
            }
            $t->unsignedTinyInteger('level');
        });
    }

    public function down(): void
    {
        foreach (['lake_tests', 'clinic_counts', 'pest_checks', 'bank_measurements', 'patrol_reports', 'disaster_report_updates', 'disaster_reports'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};

#!/usr/bin/env bash
# Rebuild everything in data/ from the original files.
#   pipeline/run.sh <Open datasets folder> <Research papers folder> [work folder]
# Needs: python packages in pipeline/requirements.txt, node (for mapshaper), pdftotext (poppler), unzip.
set -euo pipefail
SETS=$(realpath "$1"); PAPERS=$(realpath "$2"); HERE=$(cd "$(dirname "$0")" && pwd)
WORK=${3:-$(mktemp -d)}; mkdir -p "$WORK"; cd "$WORK"
mkdir -p adm evac flow h out/flood-mapper
export OMP_NUM_THREADS=1

echo "Copying inputs to $WORK"
unzip -qoj "$SETS/08_context_layers/admin-boundaries/khm_admin_boundaries.geojson.zip" -d adm
unzip -qoj "$SETS/02_flood/flood-evacuation-sites/evacuationsites.zip" -d evac
unzip -qoj "$SETS/06_water_level_and_discharge/zenodo-7803254-mekong-synthesis/Streamflow.zip" -d flow
cp "$SETS"/07_risk_and_vulnerability/heigit-flood-exposure-risk-indicators/*.csv h/
cp "$SETS"/07_risk_and_vulnerability/cambodia-children-s-climate-risk-index-ccri-subnational-risk-assessment/ccri-cambodia-model.xlsx \
   "$SETS"/07_risk_and_vulnerability/wfp-prism-indices/khm_commune_flood_hazard_and_vulnerability_index.csv \
   "$SETS"/03_drought_and_rainfall/khm-rainfall-subnational/khm-rainfall-subnat-full.csv \
   "$SETS"/03_drought_and_rainfall/fao-giews-drought/vhi_adm1_dekad_data.csv \
   "$SETS"/01_disaster_events/disaster-loss-and-damage-data-for-cambodia/khm_disaster_records_clean.csv \
   "$SETS"/02_flood/schools-in-flood-prone-area-2013/a1f4_school_flood_prone.geojson \
   "$SETS"/02_flood/flood-map-comparison-oct-2024/reference_data_cambodia_20241001.csv \
   "$PAPERS/cambodia_disaster_papers.csv" .
ln -sfn "$SETS/02_flood/flood-map-comparison-oct-2024" products
ln -sfn "$SETS/02_flood/sen1floods11-cambodia" s1
ln -sfn "$PAPERS/full-texts" pdf

echo "Simplifying boundaries"
shape() { npx --yes mapshaper@0.8.31 "adm/khm_admin$1.geojson" -simplify "$2" keep-shapes -clean -filter-fields "$3" -o "a$1.json" format=geojson precision=0.001; }
shape 1 4% adm1_srcid,adm1_name
shape 2 4% adm2_srcid,adm2_name,adm1_name,adm1_srcid
shape 3 6% adm3_srcid,adm3_name,adm2_name,adm2_srcid,adm1_name,adm1_srcid

step() { echo "Running $1"; python3 -W ignore "$HERE/$1.py" > "$1.log" 2>&1 || { tail -20 "$1.log"; exit 1; }; }
step communes; step drought; step extract_papers; step papers; step districts
step flood_mapper_train; step flood_mapper_export; step flood_impact; step export_access_and_impact

cp a1.json out/provinces.json; cp a2.json out/districts.json
DATA="$HERE/../data"; mkdir -p "$DATA/flood-mapper"
cp out/{provinces,districts,communes,drought,papers,passages,flood-access,flood-impact}.json "$DATA/"
cp out/flood-mapper/* "$DATA/flood-mapper/"
echo "Done. Accuracy checks are in $WORK/*.log"

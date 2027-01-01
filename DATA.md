# Data sources and licences

Credit Open Development Cambodia and the sources below in anything published from this repository. Check the rows marked **check** before making the repository public.

| Used in | Source | Years | Units | Licence |
|---|---|---|---|---|
| Risk map, flood access | [UNICEF Children's Climate Risk Index, Cambodia](https://data.humdata.org/dataset/cambodia-children-s-climate-risk-index-ccri-subnational-risk-assessment) | Inputs 2010 to 2022 | Score 0 to 10 | CC BY |
| Risk map | [WFP PRISM flood hazard index](https://github.com/WFP-VAM/prism-app) | Undated | Index 0 to 100 | **Check:** not stated for the data |
| All maps | [Administrative boundaries, OCHA](https://data.humdata.org/dataset/cod-ab-khm), simplified | 2026 update | | CC BY-IGO |
| Drought | [Rainfall by province, CHIRPS via WFP](https://data.humdata.org/dataset/khm-rainfall-subnational) | 1981 to Dec 2026 | mm, % of normal | CC BY |
| Drought | [Vegetation Health Index, FAO GIEWS](https://www.fao.org/giews/earthobservation/country/index.jsp?code=KHM&lang=en) | 1984 to Dec 2026 | Index 0 to 100 | **Check:** FAO terms |
| Drought, flood impact | [Disaster records, CamDi via UNDRR](https://data.humdata.org/dataset/disaster-loss-and-damage-data-for-cambodia) | 1996 to 2016 | Reports | CC BY |
| Flood access | [Flood exposure and evacuation time, HeiGIT](https://data.humdata.org/dataset/cambodia---risk-assessment-indicators) | 2026 | People, minutes | CC BY-SA |
| Flood access | [Schools in flood-prone area, Open Development Cambodia](https://data.opendevelopmentcambodia.net/dataset/schools-in-flood-prone-area-2013) | 2012 to 2014 | Schools, pupils | CC BY-SA |
| Flood access | [Evacuation sites, HDX](https://data.humdata.org/dataset/cambodia-other) | 2013 survey | Sites, families | **Check:** HDX legacy terms |
| Flood mapper | [Sen1Floods11](https://github.com/cloudtostreet/Sen1Floods11), contains modified Copernicus Sentinel data 2018 | 5 Aug 2018 | Radar in dB, 10 m | **Check:** see repository |
| Flood mapper | [Cambodia flood map comparison](https://zenodo.org/records/21113038) | 1 Oct 2024 | Water or not | MIT |
| Flood impact | [Kratie daily flow, Mekong data synthesis](https://zenodo.org/records/7803254), from Mohammed et al. 2018 | 1924 to 2016 | m³ per second | CC BY 4.0 |
| Projects 2, 3, 5, 6, 11, 12, 15, 16, 25 | [Open-Meteo](https://open-meteo.com/) weather model data, one point per province | 1 Jan to 25 Dec 2026, or live | °C, mm, km/h | CC BY 4.0, free service for non-commercial use |
| Project 9 | [CAMS air quality via Open-Meteo](https://open-meteo.com/en/docs/air-quality-api) | Same | PM2.5 in µg/m³ | CC BY 4.0 |
| Projects 17 to 19 | [GloFAS river flow via Open-Meteo](https://open-meteo.com/en/docs/flood-api) | 1997 to 2026 | m³ per second, modelled | CC BY 4.0 |
| Projects 8, 9 | [NASA FIRMS](https://firms.modaps.eosdis.nasa.gov/active_fire/), VIIRS on NOAA-20 | 19 to 26 Dec 2026 | Fire detections | Open, credit NASA FIRMS |
| Project 4 | [NOAA IBTrACS v04r01](https://www.ncei.noaa.gov/products/international-best-track-archive) | 1980 to 2025 | Position, wind in knots | Open, credit NOAA |
| Project 14 | [Cereal yield, World Bank from FAO](https://data.worldbank.org/indicator/AG.YLD.CREL.KG?locations=KH) | 1961 to 2024 | kg per hectare | CC BY 4.0 |
| Projects 26 to 28 | [Pheakdey et al. 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9322170/), Tables 2 and 3 | 2021, make-up from various years | Tonnes per day, % of weight | CC BY 4.0 |
| Project 29 | [Climate TRACE via HDX](https://data.humdata.org/dataset/khm-climate-trace), modelled | Dec 2024 to Oct 2026 | Tonnes of methane a month | CC BY 4.0 |
| Project 30 | [Trash carts in Phnom Penh, Open Development Cambodia](https://data.opendevelopmentcambodia.net/dataset/number-of-trash-cart-in-phnom-penh), from Sahmakum Teang Tnaut | 2018 | Carts, people, km² | **Check:** not stated |
| Research assistant | 45 papers with a Creative Commons licence, quoted in passages | To 2026 | Text | Shown beside each passage |

- `data/flood-access.json` is adapted from CC BY-SA data, so share it under CC BY-SA too.
- Some papers are CC BY-NC or CC BY-NC-ND: no commercial use, and no altered copies.
- Papers without a clear licence appear by title, author and link only. None of their text is here.
- No EM-DAT data is included.
- The original evacuation site file lists people's names and phone numbers. They were removed.

## Known problems in the data

- One flood can appear in several disaster reports, so the totals double-count.
- Three crop figures for Ratanak Kiri in 2009 are impossible and were dropped.
- The rainfall file has two areas coded `KH15`. Only `adm_id` 900430 is Pursat province.
- Commune codes differ between sources, most of all in Tboung Khmum and Phnom Penh. Match on names.
- 7 communes, 6 newer districts and some other cells have no data. They are blank, not zero.

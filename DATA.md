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

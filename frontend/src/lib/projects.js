// The project prototypes: folder name, number, name, problem, what the page does.
export const GROUPS = [
  ['Lightning and storms', [
    ['lightning', 1, 'Lightning safety', 'Farmers are struck in open fields.', 'Replays a simulated storm with three sensors and an alert rule.'],
    ['storm-houses', 2, 'Storm-safe houses', 'Wind lifts light metal roofs.', 'Finds windy, poor communes and compares roof fixes.'],
    ['windstorm', 3, 'Sudden windstorm warning', 'Short storms arrive without warning.', 'Gives each province a daily storm level.'],
    ['typhoon', 4, 'Typhoon impact forecast', 'A track does not show who is hit.', 'Models wind by district along 105 real storm tracks.'],
  ]],
  ['Heat, fire and air', [
    ['city-heat', 5, 'Phnom Penh heat warning', 'One forecast hides the hottest streets.', 'Shows feels-like heat by district.'],
    ['worker-heat', 6, 'Heat safety for workers', 'People work through dangerous heat.', 'Gives work and rest minutes for each hour.'],
    ['house-fire', 7, 'House fire alarm network', 'Fires are noticed late and spread.', 'Tests linked alarms on a simulated street.'],
    ['forest-fire', 8, 'Forest fire watch', 'Patrols chase old fires.', 'Ranks fresh satellite detections to check.'],
    ['smoke', 9, 'Smoke and air quality', 'Few places have an air monitor.', 'Maps fine dust by day with health advice.'],
  ]],
  ['Drought and farming', [
    ['rice-advisor', 10, 'Rice drought advisor', 'Seedlings die when early rain stops.', 'Shows how safe each planting month has been.'],
    ['irrigation', 11, 'Smart irrigation', 'Pumps run on a fixed routine.', 'Compares a soil sensor with a routine.'],
    ['pond', 12, 'Village water shortage', 'Ponds run dry as a surprise.', 'Works out the date a pond runs out.'],
    ['crop-loss', 13, 'Crop loss estimator', 'Loss checks are slow.', 'Turns plant health into a first loss estimate.'],
    ['harvest', 14, 'Rice harvest forecast', 'Harvest size is known too late.', 'Forecasts yield and tests it against a simple guess.'],
    ['pest', 15, 'Pest outbreak warning', 'Pests are seen too late.', 'Counts days that suit each pest.'],
    ['livestock', 16, 'Livestock heat and feed', 'Heat and poor pasture hurt animals.', 'Gives a heat level, water and feed needs.'],
  ]],
  ['Rivers and lakes', [
    ['riverbank', 17, 'Riverbank collapse monitor', 'Nobody records how fast banks move.', 'Turns tape measurements into a date to move.'],
    ['tonle-sap', 18, 'Tonle Sap health tracker', 'Lake data sits in separate places.', 'Follows the yearly flood and logs water tests.'],
    ['dam-flow', 19, 'Dam and river flow tracker', 'Dams reshape the river’s year.', 'Compares years and tries dam and climate changes.'],
  ]],
  ['People and planning', [
    ['reporting', 20, 'Disaster reporting app', 'Events are counted twice.', 'Catches double reports, in Khmer and English.'],
    ['schools', 21, 'Climate-safe schools', 'Money covers only a few schools.', 'Fits upgrades to a budget for 1,761 schools.'],
    ['displacement', 22, 'Displacement tracker', 'Nobody sees who moved where.', 'Fills the nearest safe sites and lists needs.'],
    ['assistant', 23, 'Khmer disaster assistant', 'People need short advice in Khmer.', 'Answers from eight safety cards, by text or voice.'],
    ['planner', 24, 'Commune climate planner', 'Small budgets, long wish lists.', 'Builds a costed list of fixes for a commune.'],
    ['disease', 25, 'Disease and weather warning', 'Clinics see outbreaks late.', 'Flags weather that suits disease.'],
  ]],
  ['Trash and plastic', [
    ['trash-collection', 26, 'Trash collection planner', 'A collection rate hides the size of the gap.', 'Ranks provinces by trash left behind and sizes the trucks.'],
    ['trash-flood', 27, 'Trash and flood overlap', 'Trash and flood plans are made apart.', 'Maps where uncollected trash and floods meet.'],
    ['trash-compost', 28, 'Food waste to compost', 'Over half of all trash is food.', 'Works out the compost, and the price that covers its cost.'],
    ['trash-methane', 29, 'Waste methane tracker', 'Few places track gas from dumps.', 'Follows modelled methane by month and tries a cut.'],
    ['trash-bins', 30, 'Phnom Penh cart planner', 'Outer districts have almost no carts.', 'Gives new carts to the most crowded khans first.'],
    ['river-plastic', 31, 'River plastic counter', 'Nobody knows how much a city adds.', 'Scales up bridge counts and compares two bridges.'],
  ]],
];
export const PROJECTS = GROUPS.flatMap(([, list]) => list);

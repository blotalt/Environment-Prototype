import { useEffect, useRef, useState } from 'react';
import { TOOLS } from '../lib/catalog.js';
import { PROJECTS } from '../lib/projects.js';
import { drawMap, esc, hideTip, load, ramp } from '../lib/kit.js';
import { CHECK } from '../lib/records.js';
import ToolList from './ToolList.jsx';

function RiskMap() {
  const host = useRef(null);
  const [note, setNote] = useState('Loading the map…');
  useEffect(() => {
    let gone = false;
    Promise.all([load('data/communes.json'), load('data/provinces.json')])
      .then(([communes, provinces]) => {
        if (gone) return;
        const colour = ramp(['#22356f', '#7a4a86', '#d8553f', '#ffd166']);
        drawMap(host.current, communes.features, {
          label: 'Map of Cambodian communes coloured by combined risk',
          lines: provinces.features,
          pick: () => (location.hash = 'risk-map'),
          tip: (f) => `<b>${esc(f.properties.n)}</b><br>${esc(f.properties.d)}, ${esc(f.properties.p)}`,
        }).paint(({ properties: { v } }) => v && colour(Math.sqrt(((v[0] + v[1] + v[2]) / 3) * v[9]) / 10));
        setNote('');
      })
      .catch(() => !gone && setNote(`The map did not load. ${CHECK}`));
    return () => {
      gone = true;
      hideTip();
    };
  }, []);
  return (
    <>
      {note && <p className="text-dim">{note}</p>}
      <div id="home-map" ref={host} />
    </>
  );
}

export default function Home() {
  return (
    <>
      <div className="band grid grid-cols-1 items-center gap-x-12 gap-y-6 wide:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div>
          <h1>Six tools for Cambodia's floods, droughts and storms</h1>
          <p className="mt-4">
            Open data on disasters in Cambodia is scattered across dozens of files. Each tool here takes one real problem and answers it with that
            data, and shows how far to trust the answer.
          </p>
          <p className="text-dim mt-4">
            Prototypes for learning and planning. Do not use them for safety decisions.
          </p>
        </div>
        <div>
          <RiskMap />
          <p className="text-dim small mt-1.5">
            Combined flood, drought and storm risk by commune. Brighter is higher. Select a commune to open the risk map.
          </p>
        </div>
      </div>
      <div className="band alt" id="list">
        <h2>Pick a problem</h2>
        <ToolList rows={TOOLS} />
      </div>
      <div className="band">
        <h2>{PROJECTS.length} project prototypes</h2>
        <p className="mt-2.5">
          First working pages for {PROJECTS.length} project ideas, from lightning alerts to trash collection. <a href="#projects">See all {PROJECTS.length}</a>
        </p>
      </div>
      <div className="band alt">
        <h2>Data and credit</h2>
        <p className="mt-2.5">
          Data comes from Open Development Cambodia, UNICEF, WFP, FAO, UNDRR, HeiGIT, OCHA, Sen1Floods11 and others. Each tool lists its sources, years
          and licences at the bottom.
        </p>
      </div>
    </>
  );
}

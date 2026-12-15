import { connect, emptyProject, place, validateDevice } from "./model.mjs";

export const library = [
  {
    schemaVersion: 1,
    id: "demo.ember",
    revision: 1,
    brand: "Demo Works",
    model: "Ember",
    kind: "effect",
    tags: ["overdrive"],
    color: "#f5a45e",
    source: "Fictional example",
    footprintMm: {"width":60,"depth":110,"height":38},
    ports: [
      {"id":"in","label":"IN","family":"audio","role":"input","connector":"TS","jackMm":[60,35],"exit":"right"},
      {"id":"out","label":"OUT","family":"audio","role":"output","connector":"TS","jackMm":[0,35],"exit":"left"},
      {"id":"dc","label":"DC IN","family":"dc","role":"input","connector":"Barrel","jackMm":[30,0],"exit":"top","specs":{"voltage":9,"currentMa":100}}
    ],
    symbolPins: [
      {"portId":"in","side":"left","offset":10},
      {"portId":"out","side":"right","offset":10},
      {"portId":"dc","side":"top","offset":0}
    ],
  },
  {
    schemaVersion: 1,
    id: "demo.drift",
    revision: 1,
    brand: "Demo Works",
    model: "Drift",
    kind: "effect",
    tags: ["delay"],
    color: "#7ac4eb",
    source: "Fictional example",
    footprintMm: {"width":60,"depth":110,"height":38},
    ports: [
      {"id":"in","label":"IN","family":"audio","role":"input","connector":"TS","jackMm":[60,35],"exit":"right"},
      {"id":"out","label":"OUT","family":"audio","role":"output","connector":"TS","jackMm":[0,35],"exit":"left"},
      {"id":"dc","label":"DC IN","family":"dc","role":"input","connector":"Barrel","jackMm":[30,0],"exit":"top","specs":{"voltage":9,"currentMa":100}},
      {"id":"midi","label":"MIDI IN","family":"midi","role":"input","connector":"DIN","jackMm":[15,110],"exit":"bottom"},
      {"id":"exp","label":"EXP","family":"expression","role":"input","connector":"TRS","jackMm":[45,110],"exit":"bottom"}
    ],
    symbolPins: [
      {"portId":"in","side":"left","offset":10},
      {"portId":"out","side":"right","offset":10},
      {"portId":"dc","side":"top","offset":0},
      {"portId":"midi","side":"bottom","offset":-48},
      {"portId":"exp","side":"bottom","offset":48}
    ],
  },
  {
    schemaVersion: 1,
    id: "demo.bloom",
    revision: 1,
    brand: "Demo Works",
    model: "Bloom",
    kind: "effect",
    tags: ["reverb"],
    color: "#bc9de9",
    source: "Fictional example",
    footprintMm: {"width":60,"depth":110,"height":38},
    ports: [
      {"id":"in","label":"IN","family":"audio","role":"input","connector":"TS","jackMm":[60,35],"exit":"right"},
      {"id":"out","label":"OUT","family":"audio","role":"output","connector":"TS","jackMm":[0,35],"exit":"left"},
      {"id":"dc","label":"DC IN","family":"dc","role":"input","connector":"Barrel","jackMm":[30,0],"exit":"top","specs":{"voltage":9,"currentMa":100}}
    ],
    symbolPins: [
      {"portId":"in","side":"left","offset":10},
      {"portId":"out","side":"right","offset":10},
      {"portId":"dc","side":"top","offset":0}
    ],
  },
  {
    schemaVersion: 1,
    id: "northline.rail-4",
    revision: 1,
    brand: "Northline",
    model: "Rail 4",
    kind: "power supply",
    tags: ["dc supply"],
    color: "#ffd078",
    source: "Fictional example",
    footprintMm: {"width":120,"depth":50,"height":32},
    ports: [
      {"id":"dc1","label":"DC 1","family":"dc","role":"output","connector":"Barrel","jackMm":[105,50],"exit":"bottom","specs":{"voltage":9,"currentMa":250}},
      {"id":"dc2","label":"DC 2","family":"dc","role":"output","connector":"Barrel","jackMm":[75,50],"exit":"bottom","specs":{"voltage":9,"currentMa":500}},
      {"id":"dc3","label":"DC 3","family":"dc","role":"output","connector":"Barrel","jackMm":[45,50],"exit":"bottom","specs":{"voltage":9,"currentMa":250}},
      {"id":"dc4","label":"DC 4","family":"dc","role":"output","connector":"Barrel","jackMm":[15,50],"exit":"bottom","specs":{"voltage":12,"currentMa":300}}
    ],
    symbolPins: [
      {"portId":"dc1","side":"bottom","offset":-90},
      {"portId":"dc2","side":"bottom","offset":-30},
      {"portId":"dc3","side":"bottom","offset":30},
      {"portId":"dc4","side":"bottom","offset":90}
    ],
  },
  {
    schemaVersion: 1,
    id: "keyframe.cue",
    revision: 1,
    brand: "Keyframe",
    model: "Cue",
    kind: "controller",
    tags: ["midi controller"],
    color: "#b6a4ff",
    source: "Fictional example",
    footprintMm: {"width":100,"depth":55,"height":35},
    ports: [
      {"id":"in","label":"MIDI IN","family":"midi","role":"input","connector":"DIN","jackMm":[25,0],"exit":"top"},
      {"id":"out","label":"MIDI OUT","family":"midi","role":"output","connector":"DIN","jackMm":[75,0],"exit":"top"}
    ],
    symbolPins: [
      {"portId":"in","side":"top","offset":-50},
      {"portId":"out","side":"top","offset":50}
    ],
  },
  {
    schemaVersion: 1,
    id: "pivot.glide",
    revision: 1,
    brand: "Pivot",
    model: "Glide",
    kind: "expression pedal",
    tags: ["expression"],
    color: "#ffa2c5",
    source: "Fictional example",
    footprintMm: {"width":60,"depth":100,"height":45},
    ports: [
      {"id":"exp","label":"EXP LEAD","family":"expression","role":"output","connector":"TRS","jackMm":[30,0],"exit":"top","fixedMm":300}
    ],
    symbolPins: [
      {"portId":"exp","side":"top","offset":0}
    ],
  },
  {
    schemaVersion: 1,
    id: "loopline.link-2",
    revision: 1,
    brand: "Loopline",
    model: "Link 2",
    kind: "junction box",
    tags: ["junction box"],
    color: "#85dfce",
    source: "Fictional example",
    footprintMm: {"width":80,"depth":50,"height":32},
    ports: [
      {"id":"input","label":"IN","family":"audio","role":"input","connector":"TS","jackMm":[60,50],"exit":"bottom"},
      {"id":"send","label":"SEND","family":"audio","role":"output","connector":"TS","jackMm":[80,25],"exit":"right"},
      {"id":"return","label":"RTN","family":"audio","role":"input","connector":"TS","jackMm":[0,25],"exit":"left"},
      {"id":"output","label":"OUT","family":"audio","role":"output","connector":"TS","jackMm":[20,50],"exit":"bottom"}
    ],
    symbolPins: [
      {"portId":"input","side":"bottom","offset":-48},
      {"portId":"send","side":"left","offset":18},
      {"portId":"return","side":"right","offset":18},
      {"portId":"output","side":"bottom","offset":48}
    ],
    internalLinks: [["input","send"],["return","output"]],
  },
  {
    schemaVersion: 1,
    id: "bright-bay.duo",
    revision: 1,
    brand: "Bright Bay",
    model: "Duo",
    kind: "power supply",
    tags: ["dc supply"],
    color: "#ef9c68",
    source: "Fictional example",
    footprintMm: {"width":60,"depth":50,"height":32},
    ports: [
      {"id":"dc1","label":"DC 1","family":"dc","role":"output","connector":"Barrel","jackMm":[45,50],"exit":"bottom","specs":{"voltage":9,"currentMa":200}},
      {"id":"dc2","label":"DC 2","family":"dc","role":"output","connector":"Barrel","jackMm":[15,50],"exit":"bottom","specs":{"voltage":9,"currentMa":400}}
    ],
    symbolPins: [
      {"portId":"dc1","side":"bottom","offset":-30},
      {"portId":"dc2","side":"bottom","offset":30}
    ],
  },
  {
    schemaVersion: 1,
    id: "demo.pulse",
    revision: 1,
    brand: "Demo Works",
    model: "Pulse",
    kind: "effect",
    tags: ["tremolo"],
    color: "#f08c9a",
    source: "Fictional example",
    footprintMm: {"width":60,"depth":110,"height":38},
    ports: [
      {"id":"in","label":"IN","family":"audio","role":"input","connector":"TS","jackMm":[60,35],"exit":"right"},
      {"id":"out","label":"OUT","family":"audio","role":"output","connector":"TS","jackMm":[0,35],"exit":"left"},
      {"id":"dc","label":"DC IN","family":"dc","role":"input","connector":"Barrel","jackMm":[30,0],"exit":"top","specs":{"voltage":9,"currentMa":100}}
    ],
    symbolPins: [
      {"portId":"in","side":"left","offset":10},
      {"portId":"out","side":"right","offset":10},
      {"portId":"dc","side":"top","offset":0}
    ],
  },
  {
    schemaVersion: 1,
    id: "demo.lift",
    revision: 1,
    brand: "Demo Works",
    model: "Lift",
    kind: "effect",
    tags: ["boost"],
    color: "#c2d47c",
    source: "Fictional example",
    footprintMm: {"width":60,"depth":110,"height":38},
    ports: [
      {"id":"in","label":"IN","family":"audio","role":"input","connector":"TS","jackMm":[60,35],"exit":"right"},
      {"id":"out","label":"OUT","family":"audio","role":"output","connector":"TS","jackMm":[0,35],"exit":"left"},
      {"id":"dc","label":"DC IN","family":"dc","role":"input","connector":"Barrel","jackMm":[30,0],"exit":"top","specs":{"voltage":9,"currentMa":100}}
    ],
    symbolPins: [
      {"portId":"in","side":"left","offset":10},
      {"portId":"out","side":"right","offset":10},
      {"portId":"dc","side":"top","offset":0}
    ],
  },
  {
    schemaVersion: 1,
    id: "demo.tide",
    revision: 1,
    brand: "Demo Works",
    model: "Tide",
    kind: "effect",
    tags: ["chorus"],
    color: "#67cfba",
    source: "Fictional example",
    footprintMm: {"width":60,"depth":110,"height":38},
    ports: [
      {"id":"in","label":"IN","family":"audio","role":"input","connector":"TS","jackMm":[60,35],"exit":"right"},
      {"id":"out","label":"OUT","family":"audio","role":"output","connector":"TS","jackMm":[0,35],"exit":"left"},
      {"id":"dc","label":"DC IN","family":"dc","role":"input","connector":"Barrel","jackMm":[30,0],"exit":"top","specs":{"voltage":9,"currentMa":100}}
    ],
    symbolPins: [
      {"portId":"in","side":"left","offset":10},
      {"portId":"out","side":"right","offset":10},
      {"portId":"dc","side":"top","offset":0}
    ],
  },
].map(validateDevice);

function endpoint(ref) {
  const [instanceId, portId] = ref.split(".");
  return { instanceId, portId };
}

export function sundaySet() {
  let project = emptyProject();
  const placements = [
    ["P01", "demo.ember", [140,290]],
    ["P02", "demo.drift", [410,290]],
    ["P03", "demo.bloom", [680,290]],
    ["PS1", "northline.rail-4", [410,80]],
    ["M01", "keyframe.cue", [140,520]],
    ["X01", "pivot.glide", [680,520]],
    ["JB1", "loopline.link-2", [410,520]],
  ];
  for (const [id, definitionId, position] of placements) {
    project = place(project, library.find(item => item.id === definitionId), id, position);
  }
  const wires = [
    ["P01.out", "P02.in"],
    ["P02.out", "P03.in"],
    ["PS1.dc1", "P01.dc"],
    ["PS1.dc2", "P02.dc"],
    ["PS1.dc3", "P03.dc"],
    ["M01.out", "P02.midi"],
    ["X01.exp", "P02.exp"],
    ["JB1.send", "P01.in"],
    ["P03.out", "JB1.return"],
  ];
  for (const [index, [from, to]] of wires.entries()) {
    project = connect(project, "C" + (index + 1), endpoint(from), endpoint(to));
  }
  return project;
}

// Hand-placed reference layout for the example, in millimetres. The route
// waypoints follow the same source-to-destination order as sundaySet().
export function wiredExample() {
  const p = sundaySet();
  const centers = {P01:[330,145], P02:[200,145], P03:[70,145], PS1:[200,35],
    M01:[90,272.5], X01:[305,285], JB1:[200,280]};
  /** @type {[number, number][][]} */
  const paths = [
    [[285,125],[285,215],[245,215],[245,125]],
    [[155,125],[155,215],[115,215],[115,125]],
    [[245,75],[330,75]], [[215,75],[200,75]], [[185,75],[70,75]],
    [[115,225],[185,225]], [[305,225],[215,225]],
    [[255,280],[255,345],[360,345],[360,125]],
    [[20,125],[20,320],[150,320],[150,280]]
  ];
  return {...p, name:"Sunday Set", board:{
    width:400, depth:360, dimensions:[],
    placements:p.instances.map(({id}) => ({id, center:centers[id], rotation:0, locked:false})),
    routes:p.connections.map(({id},i) => ({id, bends:paths[i], slack:20, locked:false, stale:false}))
  }};
}

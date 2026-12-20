// Definitions and schematic documents are plain data, independent of the desktop host.
export const families = ["audio", "dc", "midi", "expression"];
export const kinds = ["effect", "power supply", "controller", "expression pedal",
  "junction box", "utility", "external endpoint"];

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

function text(value, field) {
  requireValue(typeof value === "string" && value.trim(), field + " is required");
}

function positive(value, field) {
  requireValue(Number.isFinite(value) && value > 0, field + " must be positive");
}

function uniqueIds(items, field) {
  requireValue(Array.isArray(items), "Expected a list of " + field);
  const ids = new Set();
  for (const item of items) {
    text(item?.id, field + " ID");
    requireValue(!ids.has(item.id), "Duplicate " + field + " ID " + item.id);
    ids.add(item.id);
  }
}

export function validateDevice(device) {
  requireValue(device?.schemaVersion === 1, "Unsupported device format");
  for (const field of ["id", "brand", "model"]) text(device[field], field);
  if (device.color !== undefined) {
    requireValue(typeof device.color === "string" && /^#[0-9a-f]{6}$/i.test(device.color), "Invalid color");
  }
  requireValue(Number.isSafeInteger(device.revision) && device.revision > 0, "Invalid revision");
  requireValue(kinds.includes(device.kind), "Unknown device kind");
  if (device.tags !== undefined) {
    requireValue(Array.isArray(device.tags), "Invalid tags");
    for (const tag of device.tags) text(tag, "Tag");
  }
  const size = device.footprintMm;
  if (size !== undefined) {
    positive(size?.width, "Width");
    positive(size.depth, "Depth");
    if (size.height !== undefined) positive(size.height, "Height");
  }

  uniqueIds(device.ports, "port");
  const ports = new Map();
  for (const port of device.ports) {
    const { id, family, role, jackMm } = port;
    text(port.label, "Port label");
    requireValue(families.includes(family), "Invalid family on " + id);
    requireValue(role === "input" || role === "output" || (family === "midi" && role === "thru"),
      "Invalid role on " + id);
    if (port.connector !== undefined) text(port.connector, "Connector");
    if (port.specs !== undefined) {
      requireValue(port.specs && typeof port.specs === "object" && !Array.isArray(port.specs), "Invalid specifications");
      if (port.specs.voltage !== undefined) positive(port.specs.voltage, "Voltage");
      if (port.specs.currentMa !== undefined) positive(port.specs.currentMa, "Current");
      if (port.specs.polarity !== undefined) text(port.specs.polarity, "Polarity");
    }
    if (port.fixedMm !== undefined) positive(port.fixedMm, "Lead length");
    if (port.exit !== undefined) text(port.exit, "Jack direction");
    if (jackMm !== undefined) {
      requireValue(size && Array.isArray(jackMm) && jackMm.length === 2 &&
        jackMm.every(v => Number.isFinite(v) && v >= 0) &&
        jackMm[0] <= size.width && jackMm[1] <= size.depth, "Invalid jack position on " + id);
    }
    ports.set(id, port);
  }

  if (device.symbolPins !== undefined) {
    requireValue(Array.isArray(device.symbolPins) && device.symbolPins.length === ports.size,
      "Expected one pin per port");
    const seen = new Set();
    for (const pin of device.symbolPins) {
      requireValue(ports.has(pin?.portId) && !seen.has(pin.portId) &&
        ["top", "bottom", "left", "right"].includes(pin.side) && Number.isFinite(pin.offset),
        "Invalid symbol pin");
      seen.add(pin.portId);
    }
  }

  const links = device.internalLinks ?? [];
  requireValue(Array.isArray(links), "Invalid internal links");
  const paired = new Set();
  for (const pair of links) {
    requireValue(Array.isArray(pair) && pair.length === 2, "Invalid internal pair");
    const [a, b] = pair.map(id => ports.get(id));
    requireValue(a && b && a.family === b.family && a.role === "input" && b.role !== "input",
      "Internal links must pair an input with a matching output");
    for (const id of pair) {
      requireValue(!paired.has(id), "Port belongs to two internal paths");
      paired.add(id);
    }
  }
  // A switcher's Send/Return identifies a loop, never an internal connection.
  if (device.loopPairs !== undefined) {
    requireValue(Array.isArray(device.loopPairs), "Invalid loop pairs");
    for (const pair of device.loopPairs) {
      requireValue(Array.isArray(pair) && pair.length === 2, "Invalid loop pair");
      const [send, ret] = pair.map(id => ports.get(id));
      requireValue(send?.family === "audio" && send.role === "output" &&
        ret?.family === "audio" && ret.role === "input", "Invalid loop ports");
      for (const id of pair) {
        requireValue(!paired.has(id), "Port already paired");
        paired.add(id);
      }
    }
  }
  return device;
}

export function searchLibrary(devices, query) {
  const term = query.trim().toLowerCase();
  return devices.filter(d =>
    [d.brand, d.model, d.kind, ...(d.tags ?? [])].join(" ").toLowerCase().includes(term));
}

export function emptyProject() {
  return { schemaVersion: 1, definitions: [], instances: [], connections: [] };
}

function checkPosition(position) {
  requireValue(Array.isArray(position) && position.length === 2 &&
    position.every(Number.isFinite), "Invalid schematic position");
}

export function definitionFor(project, instance) {
  const definition = project.definitions.find(d => d.id === instance.definitionId);
  requireValue(definition && definition.revision === instance.revision, "Missing device revision");
  return definition;
}

// JSON object key order may change when a library entry is exported.
function definitionKey(device) {
  return JSON.stringify(device, (_, value) => {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
  });
}

export function place(project, device, id, position) {
  validateDevice(device);
  text(id, "Instance ID");
  requireValue(!project.instances.some(item => item.id === id), "Duplicate instance ID");
  checkPosition(position);
  const existing = project.definitions.find(d => d.id === device.id);
  requireValue(!existing || definitionKey(existing) === definitionKey(device),
    "This project already uses a different definition with that ID");
  const instance = { id, definitionId: device.id, revision: device.revision,
    label: device.model, position: [...position] };
  return {
    ...project,
    definitions: existing ? project.definitions :
      [...project.definitions, JSON.parse(JSON.stringify(device))],
    instances: [...project.instances, instance]
  };
}

export function move(project, id, position) {
  checkPosition(position);
  requireValue(project.instances.some(item => item.id === id), "Unknown instance");
  return { ...project, instances: project.instances.map(item =>
    item.id === id ? { ...item, position: [...position] } : item) };
}

function pruneBoard(project) {
  if (!project.board) return project;
  const board = project.board;
  return { ...project, board: { ...board,
    placements: board.placements.filter(p => project.instances.some(i => i.id === p.id)),
    routes: board.routes.filter(r => project.connections.some(c => c.id === r.id)) } };
}

export function disconnect(project, id) {
  return pruneBoard({ ...project, connections: project.connections.filter(c => c.id !== id) });
}

export function remove(project, id) {
  const instances = project.instances.filter(item => item.id !== id);
  return pruneBoard({
    ...project, instances,
      ...(project.groups && {groups:project.groups.map(g => ({
        ...g, members:g.members.filter(m => m !== id),
        loop:g.loop?.controller === id || g.members.includes(id) ? undefined : g.loop
      })).filter(g => g.members.length)}),
      ...(project.labels && {labels:project.labels.filter(l => l.pin.instanceId !== id)}),
    definitions: project.definitions.filter(d => instances.some(item => item.definitionId === d.id)),
    connections: project.connections.filter(c => c.from.instanceId !== id && c.to.instanceId !== id)
  });
}

export function samePin(a, b) {
  return a.instanceId === b.instanceId && a.portId === b.portId;
}

function resolve(project, endpoint) {
  const instance = project.instances.find(item => item.id === endpoint?.instanceId);
  requireValue(instance, "Unknown instance");
  const definition = definitionFor(project, instance);
  const port = definition.ports.find(p => p.id === endpoint.portId);
  requireValue(port, "Unknown port");
  return { definition, port };
}

export function cableAt(project, endpoint) {
  return project.connections.find(c => samePin(c.from, endpoint) || samePin(c.to, endpoint));
}

export function labelAt(project, endpoint) {
  return project.labels?.find(l => samePin(l.pin, endpoint));
}

export function connect(project, id, first, second) {
  text(id, "Connection ID");
  requireValue(!project.connections.some(c => c.id === id), "Duplicate connection ID");
  const a = resolve(project, first).port;
  const b = resolve(project, second).port;
  requireValue(a.family === b.family, "Choose ports from the same signal family");
  requireValue((a.role === "input") !== (b.role === "input"), "Choose an output and an input");
  requireValue(!cableAt(project, first) && !cableAt(project, second), "Port already connected");
  requireValue(!labelAt(project, first) && !labelAt(project, second), "Port already labeled");
  const [from, to] = a.role === "input" ? [second, first] : [first, second];
  const cable = { id, family: a.family, from: { ...from }, to: { ...to } };
  return { ...project, connections: [...project.connections, cable] };
}

// Follow physical cables and declared pass-through pairs only. Internal paths
// do not use up the socket and never become extra cables.
export function trace(project, start) {
  const pending = [start], visited = new Set();
  const pins = [], cables = new Set();
  while (pending.length) {
    const pin = pending.pop();
    const key = JSON.stringify([pin.instanceId, pin.portId]);
    if (visited.has(key)) continue;
    visited.add(key);
    pins.push(pin);
    const { definition } = resolve(project, pin);
    const pair = definition.internalLinks?.find(ids => ids.includes(pin.portId));
    if (pair) pending.push({ instanceId: pin.instanceId, portId: pair.find(id => id !== pin.portId) });
    const cable = cableAt(project, pin);
    if (cable) {
      cables.add(cable.id);
      pending.push(samePin(cable.from, pin) ? cable.to : cable.from);
    }
  }
  return { pins, cables: [...cables] };
}

function validateBoard({board, instances, connections}) {
  const mm = n => Number.isFinite(n) && Math.abs(n) <= 100000 && Number.isInteger(n * 10);
  const point = p => Array.isArray(p) && p.length === 2 && p.every(mm);
  requireValue(board && [board.width, board.depth].every(n => mm(n) && n > 12), "Invalid board size");
  uniqueIds(board.placements, "placement");
  uniqueIds(board.routes, "route");
  const placed = new Set();
  for (const part of board.placements) {
    requireValue(instances.some(i => i.id === part.id) && point(part.center) &&
      [0,90,180,270].includes(part.rotation) && typeof part.locked === "boolean", "Invalid placement");
    placed.add(part.id);
  }
  for (const r of board.routes) {
    const c = connections.find(c => c.id === r.id);
    requireValue(c && typeof r.locked === "boolean" && typeof r.stale === "boolean" &&
      mm(r.slack) && r.slack >= 0 && (r.bends === null ? !r.locked && !r.stale :
        Array.isArray(r.bends) && r.bends.every(point) && placed.has(c.from.instanceId) &&
        placed.has(c.to.instanceId)), "Invalid board route");
  }
  requireValue(Array.isArray(board.dimensions) && board.dimensions.every(pair =>
    Array.isArray(pair) && pair.length === 2 && pair.every(point)), "Invalid dimensions");
}

export function readProject(json) {
  const project = JSON.parse(json);
  requireValue(project?.schemaVersion === 1, "Unsupported project format");
  uniqueIds(project.definitions, "definition");
  uniqueIds(project.instances, "instance");
  uniqueIds(project.connections, "connection");
  project.definitions.forEach(validateDevice);
  for (const item of project.instances) {
    definitionFor(project, item);
    text(item.label, "Label");
    checkPosition(item.position);
  }
  if (project.groups !== undefined) {
    uniqueIds(project.groups, "group");
    const available = new Set(project.instances.map(item => item.id));
    for (const g of project.groups) {
      text(g.name, "Group name");
      requireValue(Array.isArray(g.members) && g.members.length, "Empty group");
      for (const id of g.members) requireValue(available.delete(id), "Unknown or repeated group member");
      if (g.loop !== undefined) {
        const {controller:instanceId, send, ret} = g.loop;
        const a = resolve(project, {instanceId, portId:send}).port;
        const b = resolve(project, {instanceId, portId:ret}).port;
        requireValue(a.family === "audio" && a.role === "output" && b.family === "audio" &&
          b.role === "input" && !g.members.includes(instanceId), "Invalid group loop");
      }
    }
  }
  // Unpaired labels reserve a single free pin. Paired labels are ordinary
  // connections and never need a second source of connectivity.
  if (project.labels !== undefined) {
    requireValue(Array.isArray(project.labels), "Invalid labels");
    const pins = new Set(), names = new Set(project.connections.map(c => c.name));
    for (const label of project.labels) {
      text(label?.name, "Label");
      resolve(project, label.pin);
      const key = JSON.stringify([label.pin.instanceId, label.pin.portId]);
      requireValue(!pins.has(key) && !names.has(label.name) && label.name === label.name.trim() &&
        label.name.length <= 72, "Invalid or duplicate label");
      names.add(label.name);
      pins.add(key);
    }
  }
  let checked = { ...project, connections: [] };
  for (const cable of project.connections) {
    requireValue(cable.display === undefined || cable.display === "wire" || cable.display === "label",
      "Invalid connection display");
    checked = connect(checked, cable.id, cable.from, cable.to);
    const validated = checked.connections.at(-1);
    requireValue(validated.family === cable.family && samePin(validated.from, cable.from),
      "Connection family or direction does not match the ports");
  }
  if (project.board !== undefined) validateBoard(project);
  return project;
}

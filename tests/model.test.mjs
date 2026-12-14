import assert from "node:assert/strict";
import {
  cableAt, connect, emptyProject, move, place, readProject,
  remove, searchLibrary, trace, validateDevice
} from "../src/model.mjs";
import { library, sundaySet } from "../src/demo.mjs";

const pin = (instanceId, portId) => ({ instanceId, portId });
const copy = obj => JSON.parse(JSON.stringify(obj));

const supplies = searchLibrary(library, "SUPPLY");
assert.deepEqual(supplies.map(d => d.ports.length), [4, 2]);
assert.equal(searchLibrary(library, " Bright Bay ")[0].model, "Duo");
const [delay] = searchLibrary(library, "delay");
assert.equal(delay.model, "Drift");
assert.throws(() => validateDevice({ ...delay, revision: 0 }), /revision/);
assert.throws(() => validateDevice({ ...delay, ports: [...delay.ports, delay.ports[0]] }), /Duplicate port/);
assert.throws(() => validateDevice({ ...delay, symbolPins: [] }), /one pin/);
assert.throws(() => validateDevice({ ...delay, footprintMm: {width: -1, depth: 30} }), /Width/);
assert.throws(() => validateDevice({ ...delay, internalLinks: [["midi","out"]] }), /matching output/);

// The project keeps one definition snapshot for two independently movable copies.
const custom = copy(delay);
const first = place(emptyProject(), custom, "A", [0, 0]);
const reordered = Object.fromEntries(Object.entries(custom).reverse());
const pair = place(first, reordered, "B", [1, 2]);
custom.ports[0].label = "Changed";
assert.equal(pair.definitions.length, 1);
assert.equal(pair.definitions[0].ports[0].label, "IN");
assert.throws(() => place(pair, custom, "C", [0, 0]), /different definition/);
const wired = connect(pair, "C1", pin("B","in"), pin("A","out"));
assert.deepEqual(wired.connections[0].from, pin("A","out"));
const moved = move(wired, "A", [25, 30]);
assert.deepEqual(moved.instances.map(i => i.position), [[25, 30], [1, 2]]);
assert.deepEqual(wired.instances[0].position, [0, 0]);
assert.deepEqual(moved.connections, wired.connections);
assert.equal(remove(moved, "A").connections.length, 0);
assert.equal(moved.connections.length, 1);

assert.throws(() => connect(wired, "C2", pin("A","out"), pin("B","in")), /already connected/);
assert.throws(() => connect(pair, "C2", pin("A","out"), pin("B","exp")), /family/);
assert.throws(() => connect(pair, "C2", pin("A","in"), pin("B","in")), /output and an input/);
assert.throws(() => connect(pair, "C2", pin("A","missing"), pin("B","in")), /Unknown port/);
assert.equal(pair.connections.length, 0);

const demo = sundaySet();
assert.equal(demo.instances.length, 7);
assert.equal(demo.connections.length, 9);
assert.deepEqual(new Set(demo.connections.map(c => c.family)), new Set(["audio","dc","midi","expression"]));
assert.equal(cableAt(demo, pin("PS1","dc4")), undefined);
assert.equal(cableAt(demo, pin("PS1","dc2")).to.instanceId, "P02");
assert.equal(cableAt(demo, pin("M01","out")).to.portId, "midi");
assert.equal(cableAt(demo, pin("X01","exp")).to.portId, "exp");
assert.equal(demo.definitions.find(d => d.kind === "expression pedal").ports[0].fixedMm, 300);
assert.deepEqual(trace(demo, pin("JB1","input")).cables, ["C8"]);
assert.deepEqual(trace(demo, pin("JB1","output")).cables, ["C9"]);
assert.equal(remove(demo, "JB1").connections.length, 7);

// A closed chain of pass-through pairs must terminate without counting a cable twice.
const box = demo.definitions.find(d => d.kind === "junction box");
const boxes = place(place(emptyProject(), box, "X", [0, 0]), box, "Y", [100, 0]);
const chain = connect(boxes, "x", pin("X","send"), pin("Y","input"));
const loop = connect(chain, "y", pin("Y","send"), pin("X","input"));
const path = trace(loop, pin("X","input"));
assert.equal(path.pins.length, 4);
assert.equal(path.cables.length, 2);

const document = copy(demo);
document.instances[0].label = "ブースト";
assert.deepEqual(readProject(JSON.stringify(document)), document);
function invalidDocument(change, message) {
  const invalid = copy(document);
  change(invalid);
  assert.throws(() => readProject(JSON.stringify(invalid)), message);
}
invalidDocument(d => d.schemaVersion++, /Unsupported project/);
invalidDocument(d => d.connections[0].to.portId = "bad", /Unknown port/);
invalidDocument(d => d.connections[0].family = "midi", /family or direction/);
invalidDocument(d => d.instances[0].revision++, /Missing device revision/);
invalidDocument(d => d.instances[0].position = [1, null], /position/);
invalidDocument(d => d.definitions.push(d.definitions[0]), /Duplicate definition/);

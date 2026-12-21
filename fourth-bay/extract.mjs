// Pin the pure builders used by the game. Re-run after an archive geometry change.
// Loading the archive entry directly would load its visit, archive and export subsystems.
import {readFileSync,writeFileSync} from "node:fs";
const file = path => new URL(path,import.meta.url);
const s=readFileSync(file('../hall-model.js'),'utf8');
function part(a,b){
  const i=s.indexOf(a),j=s.indexOf(b,i+1);
  if(i<0||j<0)throw Error('Review the hall geometry extraction points: '+a);
  return s.slice(i,j);
}
const source=[
'// Geometry from ../hall-model.js. Rebuild with node fourth-bay/extract.mjs.',
'import * as THREE from "three";',
'import { addRoofTileStudy } from "../model-fidelity.js";',
'import { createHipGableStudy } from "../reconstruction/hip-gable-topology.mjs";',
'import { addEaveTerminations } from "../reconstruction/eave-details.js";',
part('const POST_X =','export function createHallScene'),
part('function meshBox(', 'function buildColumnsAndFrame('),
part('function buildFrontPanels(', 'function buildSidePanels('),
part('function finishEaves(', 'function buildQingExtension(').replace('const compact = window','const compact = options.compact || window'),
'export {POST_X,POST_Z,meshBox,meshCylinder,beamBetween,buildStoneBase,buildTaperedColumn,buildFrontPanels,buildRoof};'
].join('\n');
writeFileSync(file('hall-parts.js'),source);

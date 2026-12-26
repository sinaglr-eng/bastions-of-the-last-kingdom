// The projection is sufficient for result settlement. Full combat state remains in IndexedDB.
export function resultProjection(snapshot) {
  const {graph, ...identity} = snapshot;
  const value = ref => graph.nodes[ref.r].value;
  const root = value(graph.root), game = value(root.game), progress = value(root.progress);
  const fields = (object, keys) => Object.fromEntries(keys.filter(key => Object.hasOwn(object, key)).map(key => [key, object[key]]));
  const nodes = [];
  const node = (type, value) => ({r: nodes.push({type, value}) - 1});
  function bossRecords(source) {
    const records = {};
    for (const [id, ref] of Object.entries(source ? value(source) : {})) {
      records[id] = node('object', fields(value(ref), ['spawnId','wave','bossId']));
    }
    return node('object',records);
  }
  const gameRef = node('object', {...fields(game,['runId','accountId','progressionEpoch','developerMode','phase','round','completedWaves','scoreExact','confirmationProtocol']),
    ...(game.endlessBossDefeats ? {endlessBossDefeats:bossRecords(game.endlessBossDefeats)} : {}),
    artifactState: node('object',{loot:bossRecords(value(game.artifactState).loot)})});
  const progressRef = node('object', {...fields(progress,['highestWave','kills','bossKills','streak','streakBest','campaign','mythic','waveDamaged']),
    champions: node('set',value(progress.champions))});
  return {...identity, graph: {root: node('object',{game:gameRef,progress:progressRef}), nodes}};
}

export async function checkpointSnapshot(snapshot, finished) {
  const report = resultProjection(snapshot);
  if (finished) return report;
  // A separate compressed copy lets another device resume the most recent milestone.
  // The result verifier reads only the projection.
  const stream = new Blob([JSON.stringify(snapshot)]).stream().pipeThrough(new CompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let binary = '';
  for (let i=0;i<bytes.length;i+=8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192));
  const encoded = btoa(binary);
  if (encoded.length + JSON.stringify(report).length < 485000) report.resumeGzip = encoded;
  else report.localContinuationOnly = true;
  return report;
}
export async function playableSnapshot(snapshot) {
  if (snapshot.localContinuationOnly) throw Error('This large defense can be continued on its original device.');
  if (!snapshot.resumeGzip) return snapshot;
  const packed = Uint8Array.from(atob(snapshot.resumeGzip), char => char.charCodeAt(0));
  return new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
}

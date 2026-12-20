// Run only after the sanitized cache and the new Pages deployment succeed.
export async function cleanupActions(github,context){
 const repo=context.repo,currentKey=`school-data-${context.runId}-${process.env.GITHUB_RUN_ATTEMPT||'1'}`;
 let caches;
 for(let attempt=0;attempt<3;attempt++){
  caches=await github.paginate(github.rest.actions.getActionsCacheList,{...repo,per_page:100});
  if(caches.some(cache=>cache.key===currentKey))break;
  if(attempt<2)await new Promise(resolve=>setTimeout(resolve,4000));
 }
 if(!caches.some(cache=>cache.key===currentKey))throw Error('Sanitized recovery cache missing; refusing to remove previous caches');
 for(const cache of caches)if(cache.key.startsWith('school-data-')&&cache.key!==currentKey)
  await github.rest.actions.deleteActionsCacheById({...repo,cache_id:cache.id});
 const artifacts=await github.paginate(github.rest.actions.listArtifactsForRepo,{...repo,per_page:100});
 for(const artifact of artifacts)if(artifact.name==='github-pages'&&artifact.workflow_run?.head_branch==='main')
  await github.rest.actions.deleteArtifact({...repo,artifact_id:artifact.id});
}

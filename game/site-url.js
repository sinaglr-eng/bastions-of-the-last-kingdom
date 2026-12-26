// Runtime URLs must keep Vite's deployment directory on GitHub project Pages.
export function siteUrl(path='',base=import.meta.env?.BASE_URL||'/') {
  const runtimePath=path.replace(/^(\/?assets\/ui\/faction-reference-portraits-v061\/(?:crown|forge|grove)\/[\w-]+)\.png(?=[?#]|$)/,'$1.webp');
  return `${base.endsWith('/')?base:base+'/'}${runtimePath.replace(/^\/+/, '')}`;
}

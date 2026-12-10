import { spawnSync } from 'node:child_process';

function where(url) {
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', `import ${JSON.stringify(url)};`], { encoding: 'utf8', windowsHide: true });
  const first = (r.stderr ?? '').split(/\r?\n/).find((line) => line.trim() !== '');
  return first && !/^\s*at /.test(first) ? first.trim() : url;
}

export async function loadHook(url) {
  try {
    return { module: await import(url) };
  } catch (err) {
    return {
      refusal: `This hook could not load its rules (${where(url)}: ${err.name}: ${err.message}), so every call it checks is refused until they load. `
        + 'Its scripts are read from the working tree the installed skills link to, so a change being written there is the likely cause; '
        + 'tell the person, since nothing this session runs gets past this hook until the file is fixed.',
    };
  }
}

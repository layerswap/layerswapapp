import { readFileSync } from 'node:fs';
import ts from 'typescript';

function load(path, imports = {}) {
    const { outputText } = ts.transpileModule(readFileSync(new URL(`../../../../packages/${path}.ts`, import.meta.url), 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    const module = { exports: {} };
    new Function('require', 'module', 'exports', outputText)(name => imports[name], module, module.exports);
    return module.exports;
}
const units = load('utils/src/units');

// Real package sources, so these tests do not depend on a dist build.
export const utils = Object.assign({}, units,
    ...['common', 'truncateDecimals', 'environment', 'explorerUrl'].map(file => load(`utils/src/${file}`, { './units.js': units })));
export const widgetTypes = load('widget/types/src/network');

import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'
import { resolveDepositExecution } from '../../dist/esm/components/utils/resolveSwapFlow.js'
const require = createRequire(import.meta.url)

// Reuse compiled code, but evaluate it with fresh exports and mocks for each test.
const compiledModules = new Map()

export function loadSource(path, imports = {}) {
    let evaluate = compiledModules.get(path)
    if (!evaluate) {
        const source = readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8')
        const { outputText } = ts.transpileModule(source, {
            compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
        })
        evaluate = new Function('require', 'module', 'exports', outputText)
        compiledModules.set(path, evaluate)
    }
    const module = { exports: {} }
    evaluate(name => {
        if (name in imports) return imports[name]
        if (name === '@/lib/extendedRoutes/registry') return { getExtendedProviderForNetwork: () => undefined }
        if (name === '@/lib/lifecycleObservationScope') return loadSource('lib/lifecycleObservationScope.ts')
        if (name === 'react/jsx-runtime') return require(name)
        throw new Error(`Unexpected ${path} dependency: ${name}`)
    }, module, module.exports)
    return module.exports
}
export const rounding = loadSource('../../../utils/src/truncateDecimals.ts')
export const maxHelpers = loadSource('components/Input/Amount/helpers.ts', { '@layerswap/utils': rounding, '@/lib/gases/resolveGasBalanceBudget': loadSource('lib/gases/resolveGasBalanceBudget.ts') })
export const amountPresets = loadSource('lib/amountPresets.ts', {
    '@/lib/gases/resolveGasBalanceBudget': loadSource('lib/gases/resolveGasBalanceBudget.ts'),
    '@/components/Input/Amount/helpers': maxHelpers,
    '@layerswap/utils': { ...rounding, ...loadSource('../../../utils/src/environment.ts') },
    '@layerswap/widget-types': require('@layerswap/widget-types'),
})
export const amountMessages = loadSource('lib/amountMessages.ts', {
    '@layerswap/utils': rounding,
    '@/components/utils/formatUsdAmount': require('@layerswap/utils/common'),
})
export const formValidation = loadSource('hooks/useFormValidation.ts', {
    '@/lib/amountPresets': amountPresets,
    '@/lib/amountMessages': amountMessages,
    '@/components/utils/formatUsdAmount': require('@layerswap/utils/common'),
    '@/helpers/swapFlow': loadSource('helpers/swapFlow.ts'),
    '@/lib/address/Address': { Address: { isValid: () => true } },
})
export const swapProgress = loadSource('helpers/swapProgress.ts', {
    './gasless': loadSource('helpers/gasless.ts', {
        '../components/utils/resolveSwapFlow.js': { resolveDepositExecution },
    }),
    '@layerswap/widget-types': require('@layerswap/widget-types'),
    '@/lib/apiClients/layerSwapApiClient': { BackendTransactionStatus: { Failed: 'failed' }, TransactionType: { Input: 'input' } },
})

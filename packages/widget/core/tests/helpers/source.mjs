import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'
import { resolveDepositExecution } from '../../dist/esm/components/utils/resolveSwapFlow.js'
const require = createRequire(import.meta.url)
export function loadSource(path, imports = {}) {
    const { outputText } = ts.transpileModule(readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    })
    const module = { exports: {} }
    new Function('require', 'module', 'exports', outputText)(name => {
        if (name in imports) return imports[name]
        if (name === '@/lib/extendedRoutes/registry') return { getExtendedProviderForNetwork: () => undefined }
        if (name.endsWith('/resolveGasBalanceBudget')) return loadSource('lib/gases/resolveGasBalanceBudget.ts')
        if (name.endsWith('/balanceHelper')) return loadSource('helpers/balanceHelper.ts')
        if (name === '@/lib/lifecycleObservationScope') return loadSource('lib/lifecycleObservationScope.ts')
        if (name === '@layerswap/utils' || name === '@layerswap/utils/common') return utils
        if (name === 'react/jsx-runtime' || name === '@layerswap/widget-types') return require(name)
        throw new Error(`Unexpected ${path} dependency: ${name}`)
    }, module, module.exports)
    return module.exports
}
const utilsSource = (file, imports) => loadSource(`../../../utils/src/${file}.ts`, imports)
const unitsModule = utilsSource('units')
export const utils = Object.assign({}, unitsModule, ...['common', 'truncateDecimals', 'environment'].map(file => utilsSource(file, { './units.js': unitsModule })))
// Fixtures stay readable in display amounts; these convert them where production code receives base units.
export const units = (value, decimals = 18, rounding) => utils.tryParseUnits(value, decimals, rounding)
export const gasUnits = gas => gas && Object.fromEntries(Object.entries(gas).map(([key, value]) => [key, key === 'token' ? value : units(value, gas.token.decimals)]))
export const balanceUnits = (balances, decimalsOf = () => 18) => balances?.map(balance => ({
    ...balance, decimals: decimalsOf(balance.token), amount: units(balance.amount, decimalsOf(balance.token)),
}))
/** The real preset solver, fed display amounts. */
export const calculatePreset = ({ balance, limit, minimum, estimateGas, ...rest }) => {
    const decimals = rest.token.decimals
    return amountPresets.calculatePresetAmount({
        ...rest, balance: { ...balance, amount: units(balance.amount, decimals) }, limit: units(limit, decimals), minimum: units(minimum, decimals, 'up'),
        estimateGas: async amount => gasUnits(await estimateGas(Number(utils.formatUnits(amount, decimals)))),
    })
}
export const maxHelpers = loadSource('components/Input/Amount/helpers.ts', {})
export const amountPresets = loadSource('lib/amountPresets.ts', {
    '@/components/Input/Amount/helpers': maxHelpers,
    '@layerswap/widget-types': require('@layerswap/widget-types'),
})
export const amountMessages = loadSource('lib/amountMessages.ts', {
    '@/components/utils/formatUsdAmount': require('@layerswap/utils/common'),
})
export const routeTransforms = loadSource('lib/extendedRoutes/transforms.ts', {
    '@/components/utils/formatTime': loadSource('components/utils/formatTime.ts'),
    './amounts': loadSource('lib/extendedRoutes/amounts.ts'),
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

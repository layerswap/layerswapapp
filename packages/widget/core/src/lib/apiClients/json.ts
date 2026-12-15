import type { AxiosRequestConfig } from 'axios'

export type JsonReviver = NonNullable<AxiosRequestConfig['parseReviver']>

const hasJsonSource = JSON.parse('0', (_key, _value, context?: { source: string }) => context?.source === '0')

/** Give the reviver the original text of JSON numbers on every browser. */
export async function jsonResponseConfig(reviver: JsonReviver): Promise<AxiosRequestConfig> {
    if (hasJsonSource) return { parseReviver: reviver }

    const { parse, LosslessNumber } = await import('lossless-json')
    return {
        transformResponse(body) {
            if (typeof body !== 'string') return body
            try {
                return parse(body, function (key, value) {
                    if (value instanceof LosslessNumber) {
                        return reviver.call(this, key, Number(value.value), { source: value.value })
                    }
                    return reviver.call(this, key, value)
                })
            } catch (error) {
                // Match Axios's default handling of non-JSON responses.
                if (error instanceof SyntaxError) return body
                throw error
            }
        },
    }
}

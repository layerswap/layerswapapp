const { existsSync, readFileSync, unlinkSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')

const keyPattern = /^[a-zA-Z0-9-]{8,128}$/

function writeIndexNowKey(appDir) {
    const key = process.env.VERCEL_ENV === 'production' ? process.env.INDEXNOW_KEY?.trim() : undefined
    if (key && !keyPattern.test(key)) {
        throw new Error('INDEXNOW_KEY must contain 8 to 128 letters, digits or hyphens')
    }

    // Remember only our own generated file when a build directory is reused.
    const marker = join(appDir, '.indexnow-key')
    if (existsSync(marker)) {
        const previous = readFileSync(marker, 'utf8')
        if (keyPattern.test(previous)) {
            const file = join(appDir, 'public', `${previous}.txt`)
            if (existsSync(file) && readFileSync(file, 'utf8') === previous) {
                if (previous === key) {
                    return
                }
                unlinkSync(file)
            }
        }
        unlinkSync(marker)
    }

    if (key) {
        writeFileSync(join(appDir, 'public', `${key}.txt`), key, { flag: 'wx' })
        writeFileSync(marker, key)
    }
}

module.exports = { writeIndexNowKey }

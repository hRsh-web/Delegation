import { describe, expect, it, beforeAll, afterAll } from "vitest"
import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import sharp from "sharp"
import { uprightInPlace } from "./imageOrientation.js"

// EXIF orientations 5-8 swap width and height; 1-4 keep the landscape/portrait shape.
const SWAPS = new Set([5, 6, 7, 8])

describe("uprightInPlace", () => {
    let dir: string
    beforeAll(async () => { dir = await fs.mkdtemp(path.join(os.tmpdir(), "orient-")) })
    afterAll(async () => { await fs.rm(dir, { recursive: true, force: true }) })

    it.each([1, 2, 3, 4, 5, 6, 7, 8])("leaves a landscape 4:3 photo with EXIF orientation %i upright", async (orientation) => {
        const file = path.join(dir, `land-${orientation}.jpg`)
        await sharp({ create: { width: 400, height: 300, channels: 3, background: "#ff0000" } })
            .withMetadata({ orientation }).jpeg().toFile(file)

        await uprightInPlace(file)

        const out = await sharp(file).metadata()
        expect(out.orientation ?? 1).toBe(1)
        const [w, h] = SWAPS.has(orientation) ? [300, 400] : [400, 300]
        expect([out.width, out.height]).toEqual([w, h])
    })

    it("does not touch an upright photo", async () => {
        const file = path.join(dir, "plain.jpg")
        await sharp({ create: { width: 400, height: 300, channels: 3, background: "#00ff00" } }).jpeg().toFile(file)
        const before = await fs.readFile(file)
        expect(await uprightInPlace(file)).toBe(false)
        expect((await fs.readFile(file)).equals(before)).toBe(true)
    })
})

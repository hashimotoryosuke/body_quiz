import { mkdir } from "node:fs/promises"
import path from "node:path"
import puppeteer from "puppeteer-core"

const base = process.argv[2] ?? "http://127.0.0.1:4173/"
const outDir = process.argv[3] ?? "/opt/cursor/artifacts"
await mkdir(outDir, { recursive: true })

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: true,
  args: [
    "--headless=new",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
    "--disable-gpu-sandbox",
    "--no-sandbox",
    "--disable-dev-shm-usage",
  ],
})

const problems = []
const page = await browser.newPage()
page.on("pageerror", (error) => problems.push(`pageerror ${error.message}`))
page.on("console", (message) => {
  if (message.type() === "error") problems.push(`console ${message.text()}`)
})
page.on("response", (response) => {
  const status = response.status()
  if (status >= 400) problems.push(`http ${status} ${response.url()}`)
})
page.on("requestfailed", (request) => {
  problems.push(`failed ${request.url()} ${request.failure()?.errorText ?? ""}`)
})

async function shot(name) {
  await page.screenshot({ path: path.join(outDir, name), fullPage: false })
}

async function ready() {
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('[data-ready="true"]')].some((item) => item.closest("[hidden]") === null),
    { timeout: 30000 },
  )
  await new Promise((resolve) => setTimeout(resolve, 400))
}

async function clickButton(name) {
  const clicked = await page.evaluate((label) => {
    const buttons = [...document.querySelectorAll("button")].filter((item) => item.closest("[hidden]") === null)
    const button =
      buttons.find((item) => item.textContent?.replace(/\s+/g, "") === label) ??
      buttons.find((item) => item.textContent?.replace(/\s+/g, "").includes(label))
    if (button === undefined) return false
    button.scrollIntoView({ block: "center" })
    button.click()
    return true
  }, name)
  if (!clicked) throw new Error(`missing button ${name}`)
}

function noteLayout(label, report) {
  if (report.overflow > 0) problems.push(`${label} page overflow ${report.overflow}px`)
  for (const item of report.offenders) {
    problems.push(`${label} clipped ${item.className || item.tag} right=${item.right} clip=${item.clip}`)
  }
}

async function audit(label) {
  const report = await page.evaluate(() => {
    const inner = window.innerWidth
    const offenders = []
    const seen = new Set()
    for (const el of document.querySelectorAll("body *")) {
      if (!(el instanceof HTMLElement)) continue
      if (el.closest("[hidden]")) continue
      const style = getComputedStyle(el)
      if (style.display === "none" || style.visibility === "hidden") continue
      const rect = el.getBoundingClientRect()
      if (rect.width < 1 || rect.height < 1) continue
      let clipRight = inner
      let clipLeft = 0
      let node = el.parentElement
      let inScroller = false
      while (node !== null && node !== document.documentElement) {
        const overflow = getComputedStyle(node).overflowX
        if (overflow === "auto" || overflow === "scroll") {
          const host = node.getBoundingClientRect()
          if (host.right > inner + 1 || host.left < -1) {
            const key = `scroller:${node.className}`
            if (!seen.has(key)) {
              seen.add(key)
              offenders.push({
                tag: node.tagName.toLowerCase(),
                className: String(node.className).slice(0, 60),
                right: Math.round(host.right),
                clip: inner,
              })
            }
          }
          inScroller = true
          break
        }
        if (overflow === "hidden") {
          const host = node.getBoundingClientRect()
          clipRight = Math.min(clipRight, host.right)
          clipLeft = Math.max(clipLeft, host.left)
        }
        node = node.parentElement
      }
      if (inScroller) continue
      if (rect.right <= clipRight + 1 && rect.left >= clipLeft - 1) continue
      const key = `${el.className}|${Math.round(rect.right)}|${el.tagName}`
      if (seen.has(key)) continue
      seen.add(key)
      offenders.push({
        tag: el.tagName.toLowerCase(),
        className: String(el.className).slice(0, 60),
        right: Math.round(rect.right),
        clip: Math.round(clipRight),
      })
      if (offenders.length >= 6) break
    }
    return {
      overflow: document.documentElement.scrollWidth - inner,
      scrollWidth: document.documentElement.scrollWidth,
      inner,
      offenders,
    }
  })
  noteLayout(label, report)
  console.log(label, JSON.stringify({ overflow: report.overflow, scrollWidth: report.scrollWidth, offenders: report.offenders }))
}

async function learnModes(width) {
  await audit(`learn-exercise ${width}`)
  await clickButton("部位")
  await new Promise((resolve) => setTimeout(resolve, 150))
  await audit(`learn-region ${width}`)
  await clickButton("テーマ")
  await new Promise((resolve) => setTimeout(resolve, 150))
  await audit(`learn-topic ${width}`)
  await clickButton("種目")
  await new Promise((resolve) => setTimeout(resolve, 150))
}

await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 1 })
await page.goto(base, { waitUntil: "networkidle0" })
await ready()
const learnText = await page.evaluate(() => document.body.innerText)
if (learnText.includes("答えを見る")) problems.push("learn still has 答えを見る")
if (!learnText.includes("スクワット")) problems.push("learn missing squat")
if (!learnText.includes("部位")) problems.push("learn missing full detail label")
await shot("learn-3d-desktop.png")
await shot("desktop-learn-1280.png")
await learnModes(1280)

await clickButton("3D図鑑")
await ready()
await audit("atlas 1280")
await clickButton("大胸筋")
await new Promise((resolve) => setTimeout(resolve, 900))
await audit("atlas-selected 1280")
await shot("atlas-3d-muscle-desktop.png")

await clickButton("腹横筋")
await new Promise((resolve) => setTimeout(resolve, 1100))
await page.evaluate(() => {
  const input = [...document.querySelectorAll('input[type="range"]')].find(
    (item) => item.closest("[hidden]") === null,
  )
  if (!(input instanceof HTMLInputElement)) return
  const prototype = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")
  prototype?.set?.call(input, "88")
  input.dispatchEvent(new Event("input", { bubbles: true }))
})
const canvas = await page.$(".stage-gl")
const box = await canvas?.boundingBox()
if (box === null || box === undefined) throw new Error("missing canvas")
await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.45)
await page.mouse.down()
await page.mouse.move(box.x + box.width * 0.86, box.y + box.height * 0.28, { steps: 20 })
await page.mouse.up()
await new Promise((resolve) => setTimeout(resolve, 700))
await shot("atlas-3d-rotated-transparent-desktop.png")

await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 1 })
await clickButton("クイズ")
await page.waitForSelector("h2")
await new Promise((resolve) => setTimeout(resolve, 200))
await shot("quiz-desktop.png")
const quizText = await page.evaluate(() => document.body.innerText)
if (!quizText.includes("復習モード")) problems.push("quiz missing review mode")
await audit("quiz-setup 1280")

for (const width of [375, 390]) {
  const height = width === 375 ? 812 : 844
  await page.setViewport({ width, height, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
  await clickButton("学習")
  await ready()
  if (width === 390) await shot("mobile-learn-390.png")
  await learnModes(width)
  await clickButton("3D図鑑")
  await ready()
  if (width === 390) await shot("mobile-atlas-390.png")
  await audit(`atlas ${width}`)
  await clickButton("大胸筋")
  await new Promise((resolve) => setTimeout(resolve, 400))
  await audit(`atlas-selected ${width}`)
  await clickButton("クイズ")
  await page.waitForSelector("h2")
  if (width === 390) await shot("mobile-quiz-390.png")
  await audit(`quiz-setup ${width}`)
}

await clickButton("クイズをはじめる")
await page.waitForSelector(".prompt")
await page.waitForFunction(
  () => {
    const stage = [...document.querySelectorAll(".stage-host")].find((item) => item.closest("[hidden]") === null)
    return stage === undefined || stage.getAttribute("data-ready") === "true"
  },
  { timeout: 30000 },
)
await audit("quiz-question 390")
await page.setViewport({ width: 375, height: 812, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
await audit("quiz-question 375")
await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 1 })
await audit("quiz-question 1280")

await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
await clickButton("学習")
await ready()
const touchStart = await page.evaluate(() => {
  document.querySelector(".stage-host")?.scrollIntoView({ block: "center" })
  return window.scrollY
})
const touchHandle = await page.evaluateHandle(() => {
  const canvas = [...document.querySelectorAll(".stage-gl")].find((item) => item.closest("[hidden]") === null)
  return canvas ?? null
})
const touchCanvas = touchHandle.asElement()
const touchBox = await touchCanvas?.boundingBox()
if (touchCanvas === null || touchBox === null || touchBox === undefined) throw new Error("missing touch canvas")
const centerX = touchBox.x + touchBox.width * 0.5
const centerY = touchBox.y + touchBox.height * 0.55
const beforeShot = await touchCanvas.screenshot()
await page.touchscreen.touchStart(centerX, centerY)
for (let step = 1; step <= 6; step += 1) await page.touchscreen.touchMove(centerX, centerY - step * 28)
await page.touchscreen.touchEnd()
await new Promise((resolve) => setTimeout(resolve, 250))
const scrolled = await page.evaluate((start) => window.scrollY - start, touchStart)
if (scrolled < 30) problems.push(`vertical touch scrolled ${scrolled}px`)
const spunBox = await touchCanvas.boundingBox()
if (spunBox === null) throw new Error("missing canvas after scroll")
const spinX = spunBox.x + spunBox.width * 0.45
const spinY = spunBox.y + spunBox.height * 0.5
await page.touchscreen.touchStart(spinX, spinY)
for (let step = 1; step <= 6; step += 1) await page.touchscreen.touchMove(spinX + step * 24, spinY)
await page.touchscreen.touchEnd()
await new Promise((resolve) => setTimeout(resolve, 400))
const afterShot = await touchCanvas.screenshot()
if (Buffer.compare(beforeShot, afterShot) === 0) problems.push("horizontal touch did not rotate the model")

await browser.close()
const report = { problems, outDir }
console.log(JSON.stringify(report, null, 2))
if (problems.length > 0) process.exitCode = 1

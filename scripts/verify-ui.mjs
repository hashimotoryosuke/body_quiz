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
  await page.waitForSelector('[data-ready="true"]', { timeout: 30000 })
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

await page.setViewport({ width: 1280, height: 1000, deviceScaleFactor: 1 })
await page.goto(base, { waitUntil: "networkidle0" })
await ready()
const learnText = await page.evaluate(() => document.body.innerText)
if (learnText.includes("答えを見る")) problems.push("learn still has 答えを見る")
if (!learnText.includes("スクワット")) problems.push("learn missing squat")
if (!learnText.includes("部位")) problems.push("learn missing full detail label")
await shot("learn-3d-desktop.png")

await clickButton("3D図鑑")
await ready()
await clickButton("大胸筋")
await new Promise((resolve) => setTimeout(resolve, 900))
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

await clickButton("クイズ")
await page.waitForSelector("h2")
await new Promise((resolve) => setTimeout(resolve, 200))
await shot("quiz-desktop.png")
const quizText = await page.evaluate(() => document.body.innerText)
if (!quizText.includes("復習モード")) problems.push("quiz missing review mode")

await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 })
await clickButton("学習")
await ready()
await shot("learn-3d-mobile.png")
await clickButton("3D図鑑")
await ready()
await shot("atlas-3d-mobile.png")

await browser.close()
const report = { problems, outDir }
console.log(JSON.stringify(report, null, 2))
if (problems.length > 0) process.exitCode = 1

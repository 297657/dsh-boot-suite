#!/usr/bin/env node
/** 坐标规范：所有内置模板的图层 pos 必须是「画布中心」，位移只能写进关键帧 offsetX/offsetY。
 *  这条测试存在的意义：曾经有模板把"绝对坐标"写进 pos，编辑器里 Y 显示 0 但画面不在中心，
 *  用户排错时完全对不上。以后任何人（包括脚本生成）写模板都必须遵守。
 *
 *  画布中心随模板自带 stage 变化（见 lib/splash.js 的 applyStageSize）：
 *  没有 stage 的老模板仍是 1280×720 → [640,360]；竖屏模板写 stage={w:720,h:1683}
 *  → 中心是 [360,841]。pos 是画布内绝对坐标，横向居中靠 transform 的 -50% 叠加，
 *  所以竖屏模板用 [360,841] 是合法的，不能一概按 [640,360] 卡。 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const tplRoot = path.join(here, '..', 'templates')
let failures = 0
let checked = 0
let portrait = 0

for (const name of fs.readdirSync(tplRoot)) {
  const file = path.join(tplRoot, name, 'template.json')
  if (!fs.existsSync(file)) continue
  let tpl
  try { tpl = JSON.parse(fs.readFileSync(file, 'utf8')) } catch (e) { console.log('  FAIL ' + name + ' 解析失败'); failures++; continue }
  const st = tpl.stage || {}
  const hasStage = Number(st.w) > 0 && Number(st.h) > 0
  /* 画布边长是奇数时（竖屏 1683），真实中心落在 .5 上，不能四舍五入成整数。 */
  const cx = hasStage ? Number(st.w) / 2 : 640
  const cy = hasStage ? Number(st.h) / 2 : 360
  const want = '[' + cx + ',' + cy + ']'
  if (hasStage) portrait++
  for (const L of tpl.layers || []) {
    checked++
    const pos = Array.isArray(L.pos) ? L.pos : [cx, cy]
    if (pos[0] !== cx || pos[1] !== cy) {
      failures++
      console.log('  FAIL ' + name + ' 图层 ' + (L.id || '?') + ' pos=' + JSON.stringify(pos) + '（应为 ' + want + '，位移写 offsetX/offsetY）')
    }
  }
}

if (failures) { console.log('坐标规范：' + failures + ' 处违规（共检查 ' + checked + ' 层）'); process.exit(1) }
console.log('坐标规范：全部通过（' + checked + ' 层，pos 均为各自画布中心；其中 ' + portrait + ' 个模板自带 stage）')